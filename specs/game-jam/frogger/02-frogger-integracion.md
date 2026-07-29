# SPEC — Frogger jugable (integración)

> **Estado:** Borrador
> **Depende de:** [05-supabase-conexion-base](../../05-supabase-conexion-base.md), [06-asteroids-jugable](../../06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](../../07-leaderboard-global-tabla-juegos.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes), [01-frogger-motor](./01-frogger-motor.md) (hermano — motor `createAnfibioEngine`)
> **Fecha:** 2026-07-27
> **Tema de origen:** Frogger-like — cruce de carriles de tráfico y troncos flotantes en un río, contra reloj, hasta llegar a refugios.
> **Objetivo:** Adaptar `createAnfibioEngine` a un componente React responsive, integrarlo en `GamePlayer`, y registrar `anfibio` (título "FROGGER") en el catálogo de Arcade Vault (`GAMES`, tabla `games`, `.cover-*`) para que `/juegos/anfibio` y `/juegos/anfibio/jugar` funcionen igual que los 4 juegos ya implementados.

## Alcance

**Incluye:**

- **Adapter de canvas** `components/games/anfibio/anfibio-canvas.tsx`: Client Component que crea el `<canvas>`, calcula su tamaño en píxeles a partir del contenedor `.crt-screen` con un `ResizeObserver`, manteniendo el aspecto fijo **9:13** decidido en el spec 01 mediante el mismo patrón `fitBoard(availW, availH)` que `caida-canvas.tsx`/`serpentina-canvas.tsx` (limita por ancho _y_ por alto, nunca estira). Instancia `createAnfibioEngine` en un efecto de montaje único y lo destruye (`handle.destroy()`) al desmontar. Usa el patrón `callbacksRef` (una `ref` mutable actualizada en cada render que envuelve los callbacks del padre) para que el efecto de montaje no dependa de la identidad del objeto `callbacks` y así no se recree el engine en cada render de `GamePlayer`. Expone vía `useImperativeHandle` solo el subconjunto `AnfibioCanvasHandle` (`setPaused`, `forceGameOver`, `restart`) — `resize`/`destroy` quedan internos del adapter, llamados únicamente por el `ResizeObserver` y el cleanup del efecto.
- **Integración en `GamePlayer`** (`components/game-player.tsx`): se añade `const isAnfibio = game.id === "anfibio"` junto a los flags `isAsteroides`/`isCaida`/`isBloqueBuster`/`isSerpentina` existentes. Se añade estado React propio (`anfibioLevel` para el campo "Nivel" ya genérico del HUD, y `anfibioTimeMs` para un nuevo `hud-stat` "Tiempo" visible solo cuando `isAnfibio`, siguiendo el mismo patrón condicional que el `hud-stat` "Líneas" de Caída). Se añade `anfibioCallbacks: AnfibioCallbacks` cableando `onScoreChange`/`onLivesChange` a los estados genéricos `score`/`lives`, `onLevelChange` a `anfibioLevel`, `onTimeChange` a `anfibioTimeMs`, `onPauseChange` a `paused`, y `onGameOver` al mismo patrón `setScore(finalScore); setOver(true)` que los otros 4 juegos. Se añade `anfibioCanvasRef` y su rama en `togglePause`/`endGame`/`restart` (idéntica a la rama `isSerpentina`, ya que ambos motores manejan la pausa por teclado vía `onPauseChange`). Se reemplaza el arena mock por `<AnfibioCanvas ref={anfibioCanvasRef} callbacks={anfibioCallbacks} />` cuando `isAnfibio`. Los demás juegos (mock o reales) no se tocan.
- **Registro del catálogo — los 3 pasos obligatorios** (ver sección Architecture de `CLAUDE.md`):
  1. Entrada nueva en `GAMES` (`lib/data.ts`): `id: "anfibio"`, `title: "FROGGER"`, `cat: "ARCADE"`, `color: "cyan"`, `cover: "cover-anfibio"`, `short`/`long` describiendo la mecánica de cruce de tráfico y río contrarreloj, y un `best`/`plays` mock inicial consistente con el resto del catálogo (números fijos, no reales — igual que los otros 4 juegos hasta que haya partidas guardadas).
  2. Fila correspondiente en la tabla `games` de Supabase, añadida vía migración (mismo patrón que la migración de spec 11), con el mismo `id`/`title` para que `scores.game_id` pueda referenciar `"anfibio"` sin violar la foreign key.
  3. Clase `.cover-anfibio` nueva en `app/globals.css`, siguiendo el mismo patrón visual (gradiente/color de fondo por juego) que `.cover-bricks`/`.cover-tetro`/`.cover-snake`/`.cover-asteroides` ya existentes, usando el color `cyan` del juego como acento.
  4. Verificación final con `npm run check:games` confirmando que `GAMES` y la tabla `games` están sincronizados.

**Fuera de alcance (para futuros specs):**

- Cualquier otro juego mock o real del catálogo — no se toca ningún flag `isX` existente.
- Controles táctiles/móviles para Anfibio.
- Autenticación real / vinculación de puntuaciones a un usuario autenticado — el guardado sigue siendo anónimo vía `saveScore` (ya genérico desde spec 07).
- **Cualquier cambio a persistencia/leaderboard** (tabla `scores`, `lib/scores.ts`, consumidores de leaderboard) — ya genérico desde spec 07, esta spec no lo toca.
- `game.best` real (calculado desde `scores`) — sigue siendo el número mock fijo definido en el paso 1 del registro, igual que los otros 4 juegos.
- Anti-cheat, rate limiting o protección adicional sobre `scores`.
- Un HUD de tiempo genérico reutilizable por otros juegos — el `hud-stat` "Tiempo" se añade condicionado a `isAnfibio`, igual que "Líneas" está condicionado a `isCaida`.

## Modelo de datos

```tsx
// components/games/anfibio/anfibio-canvas.tsx
import type { AnfibioCallbacks } from "./engine";

export interface AnfibioCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
}

export default function AnfibioCanvas(props: {
  ref: React.Ref<AnfibioCanvasHandle>;
  callbacks: AnfibioCallbacks;
}): React.JSX.Element;
```

`GamePlayer` usa `AnfibioCanvasHandle` (vía `ref`) para conectar sus botones PAUSA/FIN/JUGAR DE NUEVO, y `AnfibioCallbacks` (definido en el spec 01) para alimentar el HUD (`score`, `lives`, `level`/ronda, tiempo restante, `paused`) y disparar el modal de fin de partida — mismo contrato que `SnakeCallbacks`/`SnakeCanvasHandle` de Serpentina.

### Entrada de catálogo (`lib/data.ts`)

```ts
{
  id: "anfibio",
  title: "FROGGER",
  short: "Cruza tráfico y río antes de que se acabe el reloj.",
  long: "Guía a tu anfibio de neón carril por carril: esquiva el tráfico letal, salta de tronco en tronco sobre el río digital y alcanza los cinco refugios antes de que el cronómetro llegue a cero.",
  cat: "ARCADE",
  cover: "cover-anfibio",
  color: "cyan",
  best: 0, // mock inicial, igual que los otros 4 juegos hasta que existan partidas reales
  plays: "0",
}
```

## Plan de implementación

1. **Adapter React (`components/games/anfibio/anfibio-canvas.tsx`).** Client Component con el patrón `fitBoard` adaptado a 9:13, `ResizeObserver`, truco de `callbacksRef`, `useImperativeHandle` exponiendo `AnfibioCanvasHandle`, y `engine.destroy()` en el cleanup del efecto de montaje. Componente aislado, sin usar todavía (depende de que `components/games/anfibio/engine.ts` del spec 01 ya exista).
2. **Integrar en `GamePlayer`.** Añadir `isAnfibio`, `anfibioCanvasRef`, `anfibioLevel`/`anfibioTimeMs` en estado, `anfibioCallbacks`, las ramas en `togglePause`/`endGame`/`restart` (mismo patrón que `isSerpentina`), el swap del arena mock por `<AnfibioCanvas>`, y el nuevo `hud-stat` "Tiempo" condicionado a `isAnfibio` (formateado `mm:ss` a partir de `anfibioTimeMs`). El guardado de puntuación y los demás juegos quedan intactos.
3. **Registrar en `GAMES`.** Añadir la entrada de `lib/data.ts` de la sección Modelo de datos, al final del array (después de `asteroides`), sin modificar las 4 entradas existentes.
4. **Supabase y estilos.** Migración que inserta la fila `anfibio` en la tabla `games` (mismo `id`/`title` que en `GAMES`). Nueva clase `.cover-anfibio` en `app/globals.css`, con un gradiente/acento en tono `cyan` distinto del resto (aunque comparta color de acento con Bloque Buster, la clase de cover es visualmente propia, igual que `cover-bricks` y `cover-tetro` ya conviven con paletas parecidas).
5. **Verificación final.** `npm run lint` y `npm run build` sin errores; `npm run check:games` confirmando que `GAMES` y la tabla `games` coinciden; prueba manual en `/juegos/anfibio/jugar`: saltos de celda con flechas/`WASD` sin doble-salto por tecla mantenida, atropello en tráfico, ahogo y arrastre correcto en río, ocupación de refugios y avance de ronda, cuenta regresiva del temporizador visible en el HUD, pérdida de vidas y game over, pausa por botón y por `P`/`Escape`, "FIN", guardado de puntuación con `game_id = "anfibio"`, "JUGAR DE NUEVO", y comportamiento en viewport angosto y en uno ancho y bajo confirmando que el canvas mantiene 9:13 sin romper colisiones.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npm run check:games` pasan sin errores.
- [ ] `/juegos/anfibio` (detalle) muestra la ficha del juego con los datos de la entrada nueva en `GAMES` y su leaderboard (inicialmente vacío o con partidas reales guardadas), sin cambios de código adicionales en la página de detalle.
- [ ] `/juegos/anfibio/jugar` renderiza el canvas real de Anfibio en vez del arena mock de divs; los demás juegos (`asteroides`, `caida`, `bloque-buster`, `serpentina`) siguen funcionando sin cambios.
- [ ] Flechas/`WASD` mueven al jugador celda por celda; mantener una tecla presionada no produce saltos a velocidad sobrehumana.
- [ ] El HUD de React (Puntuación/Vidas/Nivel/Tiempo) se actualiza en tiempo real reflejando el motor, incluido el nuevo `hud-stat` "Tiempo" visible solo para Anfibio.
- [ ] El botón "PAUSA"/"REANUDAR" pausa y reanuda el motor exactamente donde quedó (incluido el temporizador y el movimiento de vehículos/troncos); `P`/`Escape` también, y el botón de React refleja ese cambio.
- [ ] El botón "FIN" termina la partida inmediatamente y abre el modal de fin con el puntaje alcanzado.
- [ ] En el modal de fin, "GUARDAR PUNTUACIÓN" inserta una fila en la tabla `scores` con `game_id = "anfibio"` (reutilizando `saveScore` sin cambios).
- [ ] "JUGAR DE NUEVO" reinicia completamente el motor (score, vidas, ronda 1, refugios vacíos, temporizador de ronda 1) sin recargar la página.
- [ ] `/juegos/anfibio` (detalle) y la pestaña "FROGGER" de `/salon-de-la-fama` muestran datos reales de `scores` para `game_id = "anfibio"` (ya genérico desde spec 07), sin cambios de código adicionales en esos consumidores.
- [ ] El canvas se redimensiona manteniendo proporción 9:13 al cambiar el tamaño de la ventana/viewport, sin romper colisiones ni desalinear la grilla, en un viewport angosto y uno ancho y bajo.
- [ ] Al salir de `/juegos/anfibio/jugar`, el motor se destruye correctamente: no quedan `requestAnimationFrame` corriendo ni listeners de teclado activos fuera de esa pantalla.
- [ ] `npm run check:games` confirma que la entrada `anfibio` de `GAMES` y la fila correspondiente de la tabla `games` de Supabase están sincronizadas.

## Decisiones tomadas y descartadas

- **Adapter con patrón `callbacksRef` + `fitBoard`, idéntico al de Caída/Serpentina, no al de Asteroids/Bloque Buster.** Aunque Anfibio tiene física continua (arrastre sobre troncos) como Asteroids/Bloque Buster, su `resize()` no reescala física (spec 01: espacio lógico fijo + `scaleFactor` único), así que el patrón de dimensionamiento por aspecto fijo con doble límite (`fitBoard`) es más apropiado que el patrón puramente proporcional de Asteroids.
- **Nuevo `hud-stat` "Tiempo" condicionado a `isAnfibio`, en vez de un campo genérico de tiempo para todos los juegos.** Sigue el precedente exacto de "Líneas" (Caída) y "Disparo triple" (Asteroids): un `hud-stat` extra visible solo para el juego que lo necesita, sin tocar el HUD base de Puntuación/Vidas/Nivel que ya comparten los 4 juegos existentes.
- **`anfibioLevel` reutiliza el campo genérico "Nivel" del HUD para representar la ronda**, en vez de introducir un campo "Ronda" separado. Es semánticamente equivalente (progresión de dificultad numerada) y evita expandir el HUD genérico de `GamePlayer` más de lo necesario.
- **`best: 0` / `plays: "0"` como mock inicial**, a diferencia de los valores altos ya curados de los 4 juegos existentes (que llevan tiempo con `best`/`plays` mock elegidos a mano). Al ser un juego nuevo sin historial, un mock en cero es más honesto que inventar una cifra alta sin partidas reales detrás; se puede ajustar a mano en `lib/data.ts` antes de publicar si se prefiere un valor más "poblado" visualmente.
- **La rama de `togglePause`/`endGame`/`restart` para Anfibio replica la de Serpentina** (no la de Asteroids), porque ambos motores exponen `onPauseChange` como fuente de verdad de pausa (activable también por teclado), a diferencia de Asteroids que solo se pausa desde el botón de React.
- **Sin persistencia/leaderboard nuevos — se reutiliza `lib/scores.ts` sin cambios.** Ya generalizado desde spec 07 para cualquier `game.id`; esta spec solo necesita que `"anfibio"` exista como fila válida en la tabla `games` para que la foreign key de `scores.game_id` no rechace el guardado.

## Riesgos identificados

- **Olvidar alguno de los 3 pasos de registro** (entrada en `GAMES`, fila en `games` de Supabase, clase `.cover-anfibio`) dejaría `/juegos/anfibio` roto (portada sin estilo) o el guardado de puntuación fallando por violación de foreign key. Mitigación: `npm run check:games` como último paso obligatorio del plan, con criterio de aceptación explícito.
- **Aspecto 9:13 (portrait) es el primero del catálogo** — todos los demás juegos son 4:3 o 1:1; el layout de `.crt-screen`/`.crt` en `app/globals.css` fue pensado originalmente para esas proporciones y podría no dejar suficiente alto disponible en viewports anchos y bajos (laptops en horizontal), recortando el canvas más de lo esperado. Mitigación: `fitBoard` ya limita por alto _y_ por ancho, así que en el peor caso el canvas se ve más pequeño pero nunca se corta ni se deforma; verificar visualmente en la prueba manual del paso 5.
- **Nuevo `hud-stat` "Tiempo" cambiando de valor muy rápido** (cada frame vía `onTimeChange`) podría generar renders de React más frecuentes que los otros juegos (que actualizan Nivel/Líneas con mucha menor frecuencia). Mitigación: el motor puede throttlear `onTimeChange` a una resolución de décimas de segundo en vez de invocarlo en cada frame de `requestAnimationFrame`, sin que esto sea perceptible para el jugador (detalle de implementación del spec 01, no bloqueante para esta spec).
- **Reasignar `cyan` de Bloque Buster a Anfibio en la narrativa de catálogo** no cambia el `color` real de Bloque Buster (que sigue siendo `cyan` en `lib/data.ts`) — dos juegos comparten el nombre de color `"cyan"` como valor de la propiedad `color`, lo cual ya ocurre implícitamente hoy en el sentido de que el tipo `Game["color"]` no garantiza unicidad. Mitigación: no es un bug funcional (cada juego tiene su propia clase `.cover-*`), solo una decisión estética documentada explícitamente en el spec 01; si en el futuro se prefiere unicidad estricta de color por juego, requeriría una spec aparte que audite y reasigne los 5 colores.
- **Limpieza de ciclo de vida del adapter** (`ResizeObserver` + `requestAnimationFrame` interno del engine + listener de teclado) sin desconexión correcta al desmontar `AnfibioCanvas` dejaría el loop corriendo tras navegar fuera de `/juegos/anfibio/jugar`. Mitigación: `engine.destroy()` en el cleanup del efecto de montaje, con criterio de aceptación explícito que lo verifica (mismo patrón ya probado en los 4 adapters existentes).
- **Next 16.2.10 es más nuevo que el conocimiento base del asistente**: ante cualquier duda sobre el patrón vigente de Client Components, `ResizeObserver` en Client Components, o `useImperativeHandle`, consultar `node_modules/next/dist/docs/01-app/` antes de escribir el adapter.
