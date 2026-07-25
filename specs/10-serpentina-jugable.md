# SPEC 10 — Serpentina jugable (SNAKE)

> **Estado:** Implementado
> **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md), [06-asteroids-jugable](./06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](./07-leaderboard-global-tabla-juegos.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes)
> **Fecha:** 2026-07-25
> **Objetivo:** Construir un motor de Snake jugable en `/juegos/serpentina/jugar`, integrado con el HUD y leaderboard existentes, reutilizando el `id` `"serpentina"` ya presente en `GAMES` y el spritesheet de frutas de `references/started-games/05-snakes-assets/`.

## Nota sobre la fuente

A diferencia de las specs 06, 08 y 09, `references/started-games/05-snakes-assets/` **no contiene un juego**: solo trae `fruits.png` (spritesheet de 22 frutas, fondo transparente) y `sprites.js` (atlas de coordenadas `window.SPRITE_ATLAS`). No hay motor vanilla JS ni constantes de balance que portar. Esta spec, por decisión confirmada del usuario, **diseña el motor de Snake desde cero**, siguiendo el mismo patrón de tres capas ya establecido en el repo, y usa el spritesheet aportado como la comida del juego.

## Alcance

**Incluye:**

- **Motor de Snake diseñado desde cero**, encapsulado como factory `createSnakeEngine(canvas, callbacks)` sin variables globales de módulo — todo el estado (`snake`, `dir`, `dirQueue`, `food`, `score`, `level`, `paused`, `gameOver`) vive en el closure. Mecánicas:
  - Grilla fija **21×21**; base de dibujo 630×630 px (celda 30 px).
  - Serpiente inicial de **3 segmentos** en el centro, dirección inicial derecha.
  - Movimiento **por tick** (no por frame): en cada tick avanza una celda. Intervalo inicial **140 ms**, reducido por nivel: `interval = max(60, 140 - (level - 1) * 9)`.
  - **Nivel** = `1 + floor(frutasComidas / 5)`, tope 10. Cada cambio dispara `onLevelChange`.
  - **Puntuación**: `+10 × nivel` por fruta (todas las frutas valen igual entre sí; el multiplicador premia sobrevivir, no elegir fruta).
  - Comer una fruta añade **1 segmento** y respawnea la comida en una celda libre aleatoria, con una **fruta elegida al azar** entre las 22 del atlas.
  - **Colisión con pared → fin de partida inmediato**; **colisión con el propio cuerpo → fin de partida inmediato**. Una sola vida (confirmado por el usuario).
  - **Cola de entrada de dirección** (`dirQueue`, máx. 2): las teclas encolan direcciones que se consumen de a una por tick, rechazando el giro de 180° respecto a la **dirección efectiva anterior**, no respecto a la última tecla. Esto evita el bug clásico de suicidio al pulsar dos teclas dentro del mismo tick.
- **Input: solo teclado** — flechas `←↑→↓` y `WASD`; `P`/`Escape` alternan pausa (sincronizado con el botón de React vía `onPauseChange`, igual que Caída y Bloque Buster). Sin mouse ni controles táctiles.
- **El motor no dibuja HUD ni overlays** (nada de score/nivel/"GAME OVER"/"PAUSA" pintado en el canvas): solo la escena — fondo de grilla, serpiente y fruta. HUD y modales son de React.
- **Assets del spritesheet**: `fruits.png` se mueve a `public/games/serpentina/fruits.png`, y el atlas de `sprites.js` se porta a `components/games/serpentina/sprites.ts` como una constante tipada exportada (sin `window.SPRITE_ATLAS`, sin el bloque `sources`). El arranque del loop espera a que la imagen cargue (gated), igual que Bloque Buster.
  - Las frutas no son cuadradas (ej. `banana` 110×160, `orange` 150×160). Se dibujan **ajustadas por su lado mayor dentro de la celda y centradas**, preservando su aspecto original — nunca estiradas a un cuadrado.
- **Canvas responsive con aspecto fijo 1:1**: se usa el patrón `fitBoard(availW, availH)` de `caida-canvas.tsx`, que limita por ancho _y_ por alto. Al ser un juego por celda de grilla, `resize()` solo recalcula el tamaño de celda y redibuja — **no recalcula lógica ni colisiones**, exactamente como en Caída.
- **Integración en `GamePlayer`** (`components/game-player.tsx`): se añade `const isSerpentina = game.id === "serpentina"` junto a los flags existentes; se reemplaza el arena mock por `<SerpentinaCanvas>`; se conectan HUD (Puntuación/Vidas/Nivel) y botones PAUSA/FIN/JUGAR DE NUEVO al motor real; se excluye `serpentina` del `useEffect` de puntaje autoincremental mock (línea 49-56). Los demás juegos mock no se tocan.
- Entrada en `GAMES`: **no se agrega nada** — `"serpentina"` ya existe y se reutiliza tal cual.

**Fuera de alcance (para futuros specs):**

- Cualquier otro juego mock restante (Glotón, Invasores, Ranaria, Duelo Pixel).
- Controles táctiles/móviles o por gestos.
- Modo "wrap around" (atravesar paredes), obstáculos, power-ups o frutas con valores distintos.
- Sonido (la carpeta de referencia no aporta audio).
- Autenticación real — el guardado sigue siendo anónimo vía `saveScore`.
- **Cualquier cambio a persistencia/leaderboard** (tabla `scores`, `lib/scores.ts`, sus consumidores) — ya genérico desde spec 07, esta spec no lo toca.
- `game.best` de SERPENTINA en `lib/data.ts` — sigue siendo el número mock fijo.
- Anti-cheat o rate limiting sobre `scores`.

## Modelo de datos

Esta spec **no introduce estructuras de persistencia nuevas**. Reutiliza `ScoreEntry`/`saveScore`/`getTopScores` de `lib/scores.ts` sin cambios, guardando con `gameId = "serpentina"`.

```ts
// components/games/serpentina/sprites.ts — atlas portado de references/.../sprites.js
export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const FRUIT_SHEET_SRC = "/games/serpentina/fruits.png";
export const FRUITS: Record<string, SpriteRect>; // las 22 frutas, coordenadas sin cambios
export const FRUIT_KEYS: readonly string[]; // Object.keys(FRUITS), para elegir al azar
```

```ts
// components/games/serpentina/engine.ts — sin DOM globals, sin HUD propio
export interface SnakeCallbacks {
  onScoreChange(score: number): void;
  onLivesChange(lives: number): void; // 1 al iniciar/reiniciar, 0 al morir
  onLevelChange(level: number): void;
  onPauseChange(paused: boolean): void; // disparado también con P/Escape
  onGameOver(finalScore: number): void;
}

export interface SnakeHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  resize(width: number, height: number): void; // solo recalcula tamaño de celda y redibuja
  destroy(): void; // cancela rAF/tick y remueve listeners de teclado
}

export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeHandle;
```

- `onLivesChange` existe aunque Serpentina tenga una sola vida: reportar `1` al iniciar y `0` al morir permite que el HUD `♥` existente funcione sin ningún caso especial en `GamePlayer`.
- `onPauseChange` existe por la misma razón que en Caída y Bloque Buster: la pausa tiene una segunda fuente (teclas `P`/`Escape`) además del botón de React.

```tsx
// serpentina-canvas.tsx — wrapper React, canvas responsive 1:1
export interface SnakeCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
}

export default function SerpentinaCanvas(props: {
  ref: React.Ref<SnakeCanvasHandle>;
  callbacks: SnakeCallbacks;
}): React.JSX.Element;
```

**Assets:** `public/games/serpentina/fruits.png` (copiado desde `references/started-games/05-snakes-assets/fruits.png`).

## Plan de implementación

1. **Mover el asset y portar el atlas.** Copiar `fruits.png` a `public/games/serpentina/fruits.png`. Crear `components/games/serpentina/sprites.ts` con las 22 entradas de `sprites.js` (coordenadas idénticas), tipadas, más `FRUIT_SHEET_SRC` y `FRUIT_KEYS`. Sin uso todavía; el sistema sigue funcionando igual.

2. **Motor (`components/games/serpentina/engine.ts`).** Implementar `createSnakeEngine` con las constantes de grilla (`COLS = 21`, `ROWS = 21`, base 630×630), el bucle por tick acumulado sobre `requestAnimationFrame`, la cola de dirección anti-180°, la detección de colisión con pared y con cuerpo, el spawn de comida en celda libre (eligiendo entre las celdas libres, no por reintentos aleatorios), la progresión de nivel/velocidad, y el dibujo de escena (grilla, serpiente, fruta ajustada por aspecto). Carga de `fruits.png` gated antes de arrancar el loop, tolerando `resize()`/`destroy()` llamados antes de que termine la carga. Listener de teclado añadido y removido en el mismo scope. Archivo aislado, sin usar todavía.

3. **Wrapper React (`components/games/serpentina/serpentina-canvas.tsx`).** Client Component con el patrón `fitBoard` de `caida-canvas.tsx` adaptado a 1:1, `ResizeObserver`, truco de `callbacksRef`, `useImperativeHandle` exponiendo `SnakeCanvasHandle`, y `engine.destroy()` en el cleanup. Componente aislado, sin usar todavía.

4. **Integrar en `GamePlayer`.** Añadir `isSerpentina`, su `ref`, su objeto de callbacks, su estado de nivel, la rama en `togglePause`/`endGame`/`restart`, el swap del arena mock por `<SerpentinaCanvas>`, y la exclusión del `useEffect` de puntaje mock. El guardado de puntuación y los demás juegos quedan intactos.

5. **Verificación final.** `npm run lint` y `npm run build` sin errores, más la prueba manual descrita en Criterios de aceptación.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `/juegos/serpentina/jugar` renderiza el canvas real en vez del arena mock; los demás juegos mock (`gloton`, `invasores`, `ranaria`, `duelo-pixel`) siguen sin cambios.
- [x] La serpiente arranca con 3 segmentos en el centro moviéndose a la derecha y avanza sola por ticks; flechas y `WASD` cambian de dirección.
- [x] **No es posible suicidarse con un giro de 180°**, ni siquiera pulsando dos teclas perpendiculares dentro del mismo tick (ej. `↑` seguida inmediata de `←` yendo a la derecha).
- [x] Comer una fruta suma `10 × nivel` puntos, alarga la serpiente en 1 segmento y respawnea la comida en una celda libre, con una fruta aleatoria distinta del spritesheet.
- [x] Cada 5 frutas sube el nivel (tope 10) y el tick se acelera de forma perceptible.
- [x] Chocar contra una pared o contra el propio cuerpo termina la partida al instante y abre el modal de fin; el HUD de vidas pasa de `♥` a `—`.
- [x] El HUD de React (Puntuación/Vidas/Nivel) refleja el motor en tiempo real, sin ningún HUD ni overlay dibujado dentro del canvas.
- [x] "PAUSA"/"REANUDAR" pausa y reanuda exactamente donde quedó; `P` y `Escape` también, y el botón de React refleja ese cambio.
- [x] "FIN" termina la partida inmediatamente y abre el modal con el puntaje alcanzado.
- [x] En el modal, "GUARDAR PUNTUACIÓN" inserta una fila en `scores` con `game_id = "serpentina"` (reutilizando `saveScore` sin cambios).
- [x] "JUGAR DE NUEVO" reinicia todo (score 0, nivel 1, serpiente de 3, vidas 1) sin recargar.
- [x] `/juegos/serpentina` y la pestaña "SERPENTINA" de `/salon-de-la-fama` muestran datos reales de `scores` para este `id`, sin cambios de código adicionales en esos consumidores.
- [x] Las frutas se cargan desde `public/games/serpentina/` y se ven **sin deformar** (aspecto original preservado, centradas en su celda).
- [x] El canvas se mantiene cuadrado (1:1) tanto en un viewport angosto como en uno ancho y bajo, sin desalinear la grilla respecto a la serpiente ni a la fruta.
- [x] Al salir de `/juegos/serpentina/jugar` no quedan `requestAnimationFrame` corriendo ni listeners de teclado activos.

## Decisiones tomadas y descartadas

- **Motor diseñado desde cero, no portado.** La carpeta `05-snakes-assets/` solo contiene `fruits.png` y un atlas de coordenadas — no hay juego. Confirmado con el usuario que se diseñe el motor, manteniendo el patrón de tres capas de specs 06/08/09 para que Serpentina sea indistinguible del resto de juegos reales desde `GamePlayer`.
- **Grilla 21×21 con aspecto 1:1 (no 4:3 como Asteroides/Bloque Buster).** Elegido por el usuario: es el formato clásico de Snake y evita que el movimiento se sienta asimétrico entre ejes. El lado impar (21) garantiza una celda central exacta para el inicio.
- **Una sola vida, en vez de las 3 de Asteroides/Bloque Buster.** Elegido por el usuario: cualquier choque termina la partida, como el Snake clásico. `onLivesChange(1→0)` mantiene el HUD `♥` existente funcionando sin casos especiales.
- **Todas las frutas valen igual; la variedad es puramente visual.** Elegido por el usuario. El nivel actúa como multiplicador (`10 × nivel`), de modo que la progresión de dificultad —y no la elección de fruta— es lo que aumenta el puntaje. Se descartó asignar valores por fruta (mecánica inventada extra que habría que balancear sin referencia) y usar solo la manzana (desperdicia 21 de los 22 sprites aportados).
- **Cola de dirección (`dirQueue`) en vez de asignación directa de dirección en el `keydown`.** Con asignación directa, pulsar `↑` y luego `←` yendo hacia la derecha dentro de un mismo tick invierte la serpiente sobre sí misma. Encolar y validar contra la dirección _efectiva_ del tick anterior elimina el bug sin añadir latencia perceptible.
- **`resize()` no recalcula lógica ni colisiones**, a diferencia de Asteroides y Bloque Buster. Como en Caída (`components/games/caida/engine.ts:11-14`), el juego es enteramente por celda de grilla: el tamaño renderizado solo afecta al dibujo. Esto elimina de raíz la clase de bugs de reescalado no proporcional que sí acechan a los motores de física continua.
- **Solo teclado (flechas + `WASD`), sin mouse ni táctil**, consistente con specs 06, 08 y 09.
- **Sin sonido.** La carpeta de referencia no aporta audio, y esta spec no inventa assets.
- **Se reutiliza la entrada `"serpentina"` de `GAMES` sin modificarla** (título, categoría ARCADE, color green, cover `cover-snake` ya encajan con el juego).
- **Sin persistencia/leaderboard nuevos** — `lib/scores.ts` ya es genérico desde spec 07.

## Riesgos identificados

- **Diseñar en vez de portar deja el balance sin referencia**: los valores de tick inicial (140 ms), escalón de nivel (5 frutas) y aceleración (−9 ms/nivel) son una propuesta, no una constante heredada de un original. Mitigación: agruparlos como constantes nombradas al tope de `engine.ts` para poder ajustarlos tras la prueba manual sin tocar la lógica.
- **Giro de 180° dentro de un mismo tick** — el bug más común de las implementaciones de Snake. Mitigación: la cola de dirección descrita arriba, con un criterio de aceptación explícito que lo prueba.
- **Spawn de comida por reintentos aleatorios** se degrada a bucle casi infinito cuando la serpiente ocupa casi toda la grilla (441 celdas). Mitigación: construir la lista de celdas libres y elegir un índice al azar; si no queda ninguna libre, tratarlo como fin de partida (victoria) disparando `onGameOver`.
- **Frutas deformadas al dibujarlas**: los recortes del atlas no son cuadrados (110×160, 150×160, 170×160), y dibujarlos en una celda cuadrada sin corregir el aspecto los estira. Mitigación: ajustar por el lado mayor y centrar; criterio de aceptación explícito.
- **Carga asíncrona de `fruits.png` gated antes de arrancar el loop** — si `resize()` o `destroy()` llegan antes de que la imagen cargue (montaje/desmontaje rápido), puede quedar el canvas en blanco o el loop arrancar tras el desmontaje. Mitigación (igual que spec 09): guardar el tamaño pendiente y aplicarlo al terminar la carga; `destroy()` debe poder cancelar el arranque.
- **`ResizeObserver` + `requestAnimationFrame` + listener de teclado sin limpieza** dejaría el loop o las teclas activas tras salir de la pantalla. Mitigación: `destroy()` cancela todo, con criterio de aceptación que lo verifica.
- **Olvidar excluir `serpentina` del `useEffect` de puntaje mock** (`game-player.tsx:49-56`) haría que el score suba solo además de por las frutas. Mitigación: está explícito en el paso 4 del plan.
- **Next 16.2.10 es más nuevo que el conocimiento base del asistente**: ante cualquier duda sobre el patrón vigente de Client Components, consultar `node_modules/next/dist/docs/01-app/` antes de escribir el wrapper.
