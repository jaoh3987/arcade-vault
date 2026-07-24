# SPEC 06 — Asteroids jugable (ASTEROIDES)

> **Estado:** IMPLEMENTADO
> **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md) (usa `lib/supabase/client.ts` y `lib/supabase/server.ts` ya existentes)
> **Fecha:** 2026-07-23
> **Objetivo:** Portar el juego Asteroids de `references/started-games/02-asteroids/` (canvas vanilla JS) a un componente React/Next.js jugable en `/juegos/asteroides/jugar`, integrado con el HUD existente, y persistir sus puntuaciones en una tabla real de Supabase que alimenta los leaderboards de detalle y Salón de la Fama para ese juego.

## Alcance

**Incluye:**

- **Motor del juego portado**, sin cambios de balance/físicas respecto al original (`references/started-games/02-asteroids/game.js`): nave, asteroides (grande/mediano/pequeño con split), balas, partículas de explosión, power-up de disparo triple, wraparound toroidal, 3 vidas con invencibilidad al reaparecer, niveles progresivos.
  - El motor se encapsula como clase(s) sin `document.getElementById`/listeners globales del `window` fuera de su propio ciclo de vida, para poder montarse/desmontarse limpiamente dentro de React.
  - El motor **no dibuja HUD ni overlays propios** (nada de score/vidas/nivel/"GAME OVER" pintado en el canvas): solo dibuja la escena (nave, asteroides, balas, partículas, power-up).
  - El motor notifica a React vía callbacks/estado: cambios de score, vidas, nivel, power-up activo y fin de partida.
  - El motor expone métodos controlables desde React: pausar/reanudar, forzar fin de partida, reiniciar.
- **Canvas responsive con aspecto fijo 4:3**: el tamaño en píxeles se adapta al contenedor `.crt-screen`, pero la relación de aspecto (equivalente a 800×600) se mantiene siempre; las constantes de física se recalculan proporcionalmente al nuevo tamaño, no al 800×600 fijo.
- **Integración en `GamePlayer`** (`components/game-player.tsx`): cuando `game.id === "asteroides"`, se reemplaza el arena mock (divs `.enemy`/`.player-ship`) por el canvas real; el HUD existente (Jugador/Puntuación/Vidas/Nivel) y los botones Pausa/Fin/Salir pasan a reflejar y controlar el motor real. "FIN" fuerza game over inmediato, igual que en el mock. Los demás juegos (`bloque-buster`, `caida`, etc.) siguen usando el arena mock simulada sin cambios.
- **Persistencia real en Supabase**: tabla genérica `scores` (reutilizable por futuros juegos) con `game_id`, `name`, `score`, `created_at`; guardado anónimo (sin auth real), RLS con insert y select públicos, con validación básica vía `CHECK` constraints (score no negativo y con tope razonable, nombre con longitud máxima). El modal de fin de partida, para ASTEROIDES, inserta en esta tabla en vez de `localStorage`/`av_scores`.
- **Leaderboards reales para ASTEROIDES**: `/juegos/asteroides` (detalle) y la pestaña "ASTEROIDES" de `/salon-de-la-fama` consultan la tabla `scores` real (top 10 y top 12 respectivamente, orden por puntaje descendente) en vez de `seededScores`. En la pestaña ASTEROIDES de Salón de la Fama se oculta la fila "TU MEJOR MARCA" (no hay identidad real que mostrar).
- Controles: solo teclado (flechas + espacio), igual que el original.

**Fuera de alcance (para futuros specs):**

- Cualquier otro juego real jugable (Bloque Buster, Caída, Serpentina, etc.) — siguen siendo mock.
- Controles táctiles/móviles para Asteroids.
- Autenticación real / vinculación de puntuaciones a un usuario autenticado — el guardado sigue siendo anónimo.
- El stat "Mejor global" de la tarjeta/detalle (`game.best` en `lib/data.ts`) — sigue siendo el número mock fijo, no se conecta a Supabase.
- Anti-cheat real, rate limiting, o cualquier protección contra envíos automatizados/abusivos más allá de los `CHECK` constraints básicos.
- Migrar `av_scores`/`localStorage` de los demás juegos a Supabase.

## Modelo de datos

### Tabla Supabase `scores`

Nueva tabla, creada vía migración (`mcp__supabase__apply_migration`):

```sql
create table scores (
  id bigint generated always as identity primary key,
  game_id text not null,
  name text not null check (char_length(name) between 1 and 10),
  score integer not null check (score >= 0 and score <= 999999999),
  created_at timestamptz not null default now()
);

create index scores_game_id_score_idx on scores (game_id, score desc);

alter table scores enable row level security;

create policy "scores_public_select" on scores
  for select to anon, authenticated using (true);

create policy "scores_public_insert" on scores
  for insert to anon, authenticated with check (true);
```

- `game_id` guarda el `id` del juego (`"asteroides"`), sin foreign key a `GAMES` (que vive en código, no en la base).
- Sin `update`/`delete` públicos: una puntuación insertada es inmutable.

### `lib/scores.ts` (helper compartido, nuevo)

```ts
export interface ScoreEntry {
  name: string;
  score: number;
  createdAt: string; // ISO
}

/** Inserta una puntuación anónima para un juego. Usa el cliente de browser. */
export async function saveScore(
  gameId: string,
  name: string,
  score: number,
): Promise<void>;

/** Trae el top N de puntuaciones de un juego, ordenadas por score descendente. */
export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreEntry[]>;
```

`saveScore` se usa desde `components/game-player.tsx` (Client Component, cliente de browser `lib/supabase/client.ts`). `getTopScores` se usa desde `app/juegos/[id]/page.tsx` (Server Component, cliente de servidor `lib/supabase/server.ts`) y desde `app/salon-de-la-fama/page.tsx` (Client Component, cliente de browser, solo cuando la pestaña activa es `"asteroides"`).

### Motor del juego (nuevo, `components/games/asteroids/`)

```ts
// engine.ts — sin DOM globals, sin dibujar HUD
export interface AsteroidsCallbacks {
  onScoreChange(score: number): void;
  onLivesChange(lives: number): void;
  onLevelChange(level: number): void;
  onTripleShotChange(secondsLeft: number): void; // 0 = inactivo
  onGameOver(finalScore: number): void;
}

export interface AsteroidsHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  destroy(): void; // limpia listeners/rAF al desmontar
}

export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsHandle;
```

```tsx
// asteroids-canvas.tsx — wrapper React, canvas responsive 4:3
export interface AsteroidsCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
}

export default function AsteroidsCanvas(props: {
  ref: React.Ref<AsteroidsCanvasHandle>;
  callbacks: AsteroidsCallbacks;
}): React.JSX.Element;
```

`GamePlayer` usa `AsteroidsCanvasHandle` (vía `ref`) para conectar sus botones Pausa/Fin/Salir, y `AsteroidsCallbacks` para mantener su HUD (`score`, `lives`, `level`, power-up) y disparar el modal de fin de partida.

## Plan de implementación

1. **Migración de Supabase.** Crear la tabla `scores` con sus `CHECK` constraints, índice y políticas RLS (insert/select públicos para `anon`/`authenticated`) descritas en el modelo de datos, vía `mcp__supabase__apply_migration`. Verificar con `list_tables`/`get_advisors` que la tabla y RLS quedan como se espera. El sistema sigue funcionando igual (tabla nueva sin uso todavía).

2. **Helper `lib/scores.ts`.** Crear `saveScore(gameId, name, score)` y `getTopScores(gameId, limit)` usando `lib/supabase/client.ts` y `lib/supabase/server.ts` respectivamente. Módulo aislado, aún no usado en ninguna página.

3. **Motor del juego (`components/games/asteroids/engine.ts`).** Portar las clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle` y la lógica de `update`/colisiones/niveles de `references/started-games/02-asteroids/game.js`, sin cambios de balance. Encapsular todo en `createAsteroidsEngine(canvas, callbacks)`: sin variables globales de módulo para el estado de partida (todo dentro de la función/clase), sin `document.getElementById`, con su propio `requestAnimationFrame` y listeners de teclado añadidos/removidos en el mismo scope. Quitar el dibujado de HUD/overlays (`drawHUD`, `drawOverlay`, textos "GAME OVER") y en su lugar invocar los callbacks (`onScoreChange`, `onLivesChange`, `onLevelChange`, `onTripleShotChange`, `onGameOver`) en los puntos donde el original mutaba `score`/`lives`/`level`/`tripleShot`/`state = 'gameover'`. Archivo aislado, sin usar todavía; se puede probar de forma temporal en una página aparte si hace falta validar visualmente antes del paso 4.

4. **Wrapper React responsive (`components/games/asteroids/asteroids-canvas.tsx`).** Client Component que crea el `<canvas>`, calcula su tamaño en píxeles a partir del contenedor (`ResizeObserver` o equivalente) manteniendo proporción 4:3, instancia el motor (`createAsteroidsEngine`) en un `useEffect` al montar y lo destruye (`handle.destroy()`) al desmontar, y expone `AsteroidsCanvasHandle` (`setPaused`, `forceGameOver`, `restart`) vía `useImperativeHandle`. Componente aislado, sin usar todavía.

5. **Integrar en `GamePlayer`.** En `components/game-player.tsx`, cuando `game.id === "asteroides"`: renderizar `AsteroidsCanvas` en vez del arena mock (`.enemy`/`.player-ship`); mantener `score`/`lives`/`level`/power-up en estado React alimentado por los callbacks del canvas; conectar "PAUSA" y "FIN" a `setPaused`/`forceGameOver` del `ref`; `onGameOver` dispara el mismo modal de fin ya existente; "JUGAR DE NUEVO" llama a `restart()` del `ref` en vez de solo resetear estado local. Para los demás juegos (`game.id !== "asteroides"`), el comportamiento mock actual (score autoincremental, arena de divs) queda intacto.

6. **Guardado real de puntuación.** En el modal de fin de partida dentro de `GamePlayer`, cuando `game.id === "asteroides"`, el botón "GUARDAR PUNTUACIÓN" llama a `saveScore("asteroides", name, score)` en vez de escribir en `localStorage`/`av_scores`. Para los demás juegos, se mantiene el guardado actual en `av_scores` sin cambios.

7. **Leaderboard real en detalle (`app/juegos/[id]/page.tsx`).** Cuando `id === "asteroides"`, reemplazar `seededScores(...)` por `getTopScores("asteroides", 10)` (Server Component, ya es `async`). Para los demás `id`, se mantiene `seededScores` sin cambios.

8. **Leaderboard real en Salón de la Fama (`app/salon-de-la-fama/page.tsx`).** Cuando la pestaña activa (`tab`) es `"asteroides"`, obtener las filas con `getTopScores("asteroides", 12)` (fetch desde el cliente, en un `useEffect`/estado, ya que el componente es `"use client"`) en vez de `seededScores`; ocultar el bloque "TU MEJOR MARCA" cuando `tab === "asteroides"`. Para las demás pestañas, se mantiene `seededScores` y la fila "tu mejor marca" igual que hoy.

9. **Verificación final.** `npm run lint` y `npm run build` sin errores. Jugar manualmente Asteroids en `/juegos/asteroides/jugar` en el navegador: controles de teclado, colisiones, split de asteroides, power-up de disparo triple, subida de nivel, 3 vidas con invencibilidad, pausa/reanudar, "FIN" fuerza game over, guardar puntuación inserta en Supabase y aparece reflejada al recargar `/juegos/asteroides` y la pestaña ASTEROIDES de `/salon-de-la-fama`; probar también en un viewport angosto y uno ancho para confirmar que el canvas se redimensiona manteniendo 4:3 sin romper la jugabilidad.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] La tabla `scores` existe en Supabase con las columnas y `CHECK` constraints descritos (`game_id`, `name` máx. 10 caracteres, `score` entre 0 y 999999999, `created_at`), RLS habilitado con políticas de `select`/`insert` públicas y sin `update`/`delete` públicos.
- [ ] `/juegos/asteroides/jugar` renderiza el canvas real de Asteroids (no el arena mock de divs) cuando se navega a ese juego; los demás juegos (`bloque-buster`, `caida`, etc.) siguen mostrando el arena mock simulada sin cambios.
- [ ] La nave rota con `←`/`→`, propulsa con `↑` y dispara con `Espacio`; los asteroides grandes se dividen en medianos y estos en pequeños al ser destruidos por una bala.
- [ ] El power-up de disparo triple aparece, puede recogerse, y activa temporalmente el disparo triple.
- [ ] El HUD de React (Jugador/Puntuación/Vidas/Nivel) se actualiza en tiempo real reflejando el estado del motor, sin ningún HUD ni overlay adicional dibujado dentro del canvas.
- [ ] La nave tiene 3 vidas, reaparece con invencibilidad temporal (parpadeo) tras perder una, y el nivel avanza al destruir todos los asteroides del nivel actual.
- [ ] El botón "PAUSA" detiene la partida (el motor deja de actualizarse) y cambia a "REANUDAR", que la reanuda exactamente donde quedó.
- [ ] El botón "FIN" termina la partida inmediatamente (como si se hubieran perdido las 3 vidas) y abre el modal de fin de partida con el puntaje alcanzado.
- [ ] Perder las 3 vidas también abre el modal de fin de partida automáticamente, sin pulsar "FIN".
- [ ] En el modal de fin, para ASTEROIDES, "GUARDAR PUNTUACIÓN" inserta una fila nueva en la tabla `scores` de Supabase (verificable con `list_tables`/`execute_sql` o recargando el leaderboard) y NO escribe en `localStorage` (`av_scores`) para esta partida.
- [ ] "JUGAR DE NUEVO" reinicia completamente el motor (score, vidas, nivel, asteroides) sin recargar la página.
- [ ] `/juegos/asteroides` (detalle) muestra un leaderboard de hasta 10 filas obtenidas de la tabla `scores` real (orden descendente por puntaje), no de `seededScores`; el detalle de cualquier otro juego sigue usando `seededScores` sin cambios.
- [ ] La pestaña "ASTEROIDES" de `/salon-de-la-fama` muestra podio y tabla (hasta 12 filas) con datos reales de la tabla `scores`, sin la fila "TU MEJOR MARCA"; las demás pestañas siguen mostrando `seededScores` con la fila "tu mejor marca" igual que hoy (cuando hay sesión).
- [ ] El canvas de Asteroids se redimensiona al cambiar el tamaño de la ventana/viewport manteniendo proporción 4:3, sin romper la jugabilidad (colisiones y posiciones coherentes con el tamaño renderizado) en un viewport angosto y uno ancho.
- [ ] Al navegar fuera de `/juegos/asteroides/jugar` (botón "SALIR" o cambio de ruta), el motor se destruye correctamente: no quedan `requestAnimationFrame` corriendo en segundo plano ni listeners de teclado activos fuera de esa pantalla.

## Decisiones tomadas y descartadas

- **Motor propio (`createAsteroidsEngine`) en vez de reusar `game.js` casi tal cual con un `useEffect` que lo cargue como script.** Se descartó porque el original depende de `document.getElementById('canvas')`, listeners globales de `window` y estado a nivel de módulo (`let ship, bullets, ...`) que no se limpian ni se aíslan — problemático en un entorno con montaje/desmontaje de componentes (React) y navegación SPA (App Router). Encapsularlo en una función que recibe el canvas y expone `destroy()` permite un ciclo de vida limpio.

- **El motor no dibuja HUD ni overlays propios; el HUD y el modal de fin son 100% del `GamePlayer` de React.** Evita UI duplicada/inconsistente (dos "GAME OVER", dos contadores de vidas) y reutiliza el HUD/modal ya construidos y consistentes con el resto de la app. El motor solo notifica cambios vía callbacks.

- **Canvas responsive con aspecto fijo 4:3 (no tamaño fijo 800×600, no aspecto libre).** Tamaño fijo se vería diminuto o recortado en pantallas grandes/pequeñas dentro de `.crt-screen` (que ya es responsive para los demás juegos mock). Aspecto libre arriesgaba descompensar el juego (más campo visual horizontal u vertical cambia la dificultad real). Manteniendo 4:3 y escalando proporcionalmente, el balance del juego original se conserva.

- **Tabla `scores` genérica con `game_id` en vez de una tabla `asteroids_scores` dedicada.** Deja la base lista para que futuros juegos reales reutilicen la misma tabla sin una migración nueva por cada uno, siguiendo el mismo espíritu que llevó a spec 05 a dejar la conexión de Supabase lista de antemano.

- **Guardado anónimo (sin auth real) en vez de posponer la persistencia real hasta tener autenticación.** La app hoy solo tiene login simulado (`localStorage`/`av_user`); exigir auth real primero habría bloqueado este spec indefinidamente. Se acepta que cualquiera pueda insertar un nombre/puntaje falso por ahora; queda documentado como riesgo y como algo a revisar cuando exista auth real.

- **RLS con `insert`/`select` públicos más `CHECK` constraints básicos, en vez de solo RLS pública sin validación, o en vez de bloquear el insert público del todo.** Bloquear el insert público habría requerido un endpoint de servidor con lógica adicional (fuera de alcance); los `CHECK` constraints (rango de score, longitud de nombre) reducen basura obvia sin necesitar anti-cheat real.

- **"TU MEJOR MARCA" oculta en la pestaña ASTEROIDES de Salón de la Fama, en vez de mantener el cálculo mock ficticio.** Mostrar un "tu mejor marca" inventado junto a un leaderboard de datos reales sería inconsistente y confuso; se prefiere no mostrar el bloque a mostrar un dato falso mezclado con reales.

- **`game.best` (stat "Mejor global") se mantiene mock, sin conectar al MAX real de Supabase.** Mantiene el alcance de este spec centrado en el juego y el leaderboard de partidas; conectar ese stat puntual es un cambio menor que puede hacerse después sin bloquear esta entrega.

- **Controles solo de teclado, sin soporte táctil.** El original tampoco lo tiene; agregar controles táctiles es un trabajo de diseño de UI aparte (botones en pantalla, zonas de toque) que no es necesario para tener el juego jugable en desktop.

## Riesgos identificados

- **Reescribir el motor desde cero para desacoplarlo del DOM/globals puede introducir bugs sutiles de física/colisiones** respecto al original (p. ej. orden de actualización, timing de `dt`, fudge factor de colisión nave-asteroide `radius * 0.82`). Mitigación: portar la lógica constante por constante sin "mejorarla", y verificar manualmente contra el original (`references/started-games/02-asteroids/`, corriendo `npx serve .` en esa carpeta) que se siente igual.

- **Canvas responsive con recálculo de constantes puede descompensar el juego** si el recálculo no es proporcional en ambos ejes (por ejemplo, velocidades o radios que no escalan igual que las posiciones). Mitigación: definir un único factor de escala derivado del tamaño renderizado vs. 800×600 y aplicarlo consistentemente a posiciones, radios y velocidades, no solo al tamaño del canvas.

- **`ResizeObserver` + `requestAnimationFrame` sin limpieza correcta al desmontar** podría dejar el loop del juego corriendo en segundo plano tras salir de `/juegos/asteroides/jugar`, consumiendo CPU o generando errores si intenta dibujar en un canvas ya desmontado. Mitigación: `destroy()` del motor debe cancelar el `requestAnimationFrame` pendiente, remover el `ResizeObserver` y los listeners de teclado; probar explícitamente (criterio de aceptación) que no queda nada corriendo tras salir.

- **RLS pública de `insert` sin autenticación permite spam/abuso del leaderboard** (cualquiera con la clave publicable puede insertar puntajes arbitrarios, incluso automatizado). Mitigación parcial: `CHECK` constraints limitan el rango de valores absurdos; el riesgo de spam "creíble" (puntajes altos pero no imposibles) queda abierto y documentado para revisarse si se implementa auth real o rate limiting en un spec futuro.

- **Fetch client-side del leaderboard en Salón de la Fama (`getTopScores` desde un Client Component)** expone la consulta directamente al navegador y depende de que `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` estén disponibles en build (ya lo están desde spec 05). Mitigación: manejar el estado de carga/error de ese `fetch` (mostrar el bloque vacío o un estado de carga breve) en vez de asumir que la respuesta siempre llega antes del primer render.

- **Cambios en el patrón de Server Components async / `cookies()` en Next 16.2.10** (versión más nueva que el conocimiento de base del asistente). Mitigación: igual que en spec 05, revisar `node_modules/next/dist/docs/01-app/` antes de escribir `getTopScores` en un contexto de Server Component si surge alguna duda sobre el patrón vigente.
