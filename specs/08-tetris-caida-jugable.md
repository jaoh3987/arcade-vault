# SPEC 08 — Tetris jugable (CAÍDA)

> **Estado:** Implementado
> **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md), [06-asteroids-jugable](./06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](./07-leaderboard-global-tabla-juegos.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes)
> **Fecha:** 2026-07-25
> **Objetivo:** Portar Tetris de `references/started-games/03-tetris/` a un componente jugable real en `/juegos/caida/jugar`, integrado con el HUD y leaderboard existentes, reutilizando el `id` `"caida"` ya presente en `GAMES`.

## Alcance

**Incluye:**

- **Motor del juego portado**, sin cambios de balance/físicas respecto al original (`references/started-games/03-tetris/game.js`): tablero 10×20, las 8 piezas (I, O, T, S, Z, J, L y N/"tuerca"), rotación con wall-kick (`[0,-1,1,-2,2]`), pieza fantasma (ghost), caída suave (soft drop, +1 pt/fila) y caída dura (hard drop, +2 pt/celda), limpieza de líneas con `LINE_SCORES = [0,100,300,500,800]` multiplicado por nivel, nivel = `floor(lines/10)+1`, `dropInterval = max(100, 1000-(level-1)*90)`.
  - El motor se encapsula como factory `createTetrisEngine(canvas, callbacks)` sin variables globales de módulo (todo el estado de partida — `board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropAccum`, `dropInterval`, `animId` — vive en el closure), sin `document.getElementById` ni listeners fuera de su propio ciclo de vida.
  - El motor **no dibuja HUD ni overlays propios** (nada de score/líneas/nivel/"GAME OVER"/"PAUSA" pintado en el canvas ni en DOM aparte): solo dibuja el tablero, la pieza actual y su ghost.
  - **Excepción acordada al patrón de una sola escena:** el motor sí expone un método para dibujar la pieza **NEXT** en un segundo `<canvas>` que el adapter le pasa (ver Modelo de datos), replicando el `drawNext`/`next-canvas` del original — es la única pieza de "preview" del juego y no es HUD numérico.
  - El motor notifica a React vía callbacks: cambios de score, líneas, nivel, pausa (incluida la activada por la tecla `P`) y fin de partida.
  - El motor expone controles imperativos: `setPaused(paused)`, `forceGameOver()`, `restart()`, `resize(width, height)`, `destroy()`.
- **Canvas responsive con aspecto fijo 1:2** (equivalente a 300×600, 10×20 bloques de 30px): el tamaño en píxeles se adapta al contenedor `.crt-screen`, pero la proporción vertical 1:2 se mantiene siempre; el tamaño de bloque (`BLOCK`) se deriva del tamaño renderizado, no de 30px fijo.
- **Input de teclado**, igual que el original: `←`/`→` mover, `↓` soft drop, `↑` o `X` rotar (con wall-kick), `Espacio` hard drop, `P` alterna pausa (sincronizado con el botón "PAUSA"/"REANUDAR" de React vía `onPauseToggle`).
- **Integración en `GamePlayer`** (`components/game-player.tsx`): cuando `game.id === "caida"`, se reemplaza el arena mock por el canvas real (tablero + preview NEXT); el HUD existente (Puntuación/Nivel, y un campo nuevo "LÍNEAS") y los botones Pausa/Fin/Salir pasan a reflejar y controlar el motor real. "FIN" fuerza game over inmediato. Los demás juegos mock no se tocan.
- **Tratamiento de piezas hostiles identificadas:**
  - `getComputedStyle(document.body).getPropertyValue('--grid-line')` → se reemplaza por un color de línea de grilla fijo, consistente con el theme retro-arcade ya existente en `globals.css` (sin depender de CSS variables externas al canvas ni de `document.body`).
  - El theme-toggle propio del original (botón claro/oscuro + `localStorage['tetris-theme']`) **no se porta**: es un artefacto standalone del juego de referencia, ajeno al diseño de Arcade Vault, que hoy no tiene theme-toggle global.
- Entrada en `GAMES` (`lib/data.ts`): **no se agrega nada nuevo** — `"caida"` ya existe (título CAÍDA, categoría PUZZLE, color magenta, cover `cover-tetro`) y se reutiliza tal cual.

**Fuera de alcance (para futuros specs):**

- Cualquier otro juego mock restante (Bloque Buster, Serpentina, Glotón, Invasores, Duelo Pixel).
- Controles táctiles/móviles para Tetris.
- Autenticación real / vinculación de puntuaciones a un usuario autenticado — el guardado sigue siendo anónimo vía `saveScore` (ya genérico desde spec 07).
- **Cualquier cambio a persistencia/leaderboard** (tabla `scores`, `lib/scores.ts`, consumidores de leaderboard) — ya genérico desde spec 07, esta spec no lo toca.
- `game.best` de CAÍDA en `lib/data.ts` — sigue siendo el número mock fijo.
- Anti-cheat, rate limiting o protección adicional sobre `scores`.
- Sistema de holds/hold-piece, 7-bag randomizer, o cualquier mecánica que el original no tenga (no se "mejora" el juego al portarlo).

## Modelo de datos

Este spec **no introduce estructuras de persistencia nuevas**. Reutiliza `ScoreEntry`/`saveScore`/`getTopScores` de `lib/scores.ts` sin cambios, guardando con `gameId = "caida"`.

### Motor del juego (nuevo, `components/games/caida/`)

```ts
// engine.ts — sin DOM globals, sin dibujar HUD (excepto el preview NEXT, ver abajo)
export interface TetrisCallbacks {
  onScoreChange(score: number): void;
  onLinesChange(lines: number): void;
  onLevelChange(level: number): void;
  onPauseChange(paused: boolean): void; // disparado también al pausar con la tecla P
  onGameOver(finalScore: number): void;
}

export interface TetrisHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  resize(width: number, height: number): void; // reescala BLOCK y el tablero ya en curso
  destroy(): void; // cancela rAF, remueve listeners de teclado
}

export function createTetrisEngine(
  boardCanvas: HTMLCanvasElement,
  nextCanvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisHandle;
```

- `boardCanvas` es el tablero 10×20 (aspecto 1:2); `nextCanvas` es el preview de la siguiente pieza (cuadrado), tal como en el original (`#board` + `#next-canvas`). Ambos se instancian dentro del mismo `createTetrisEngine`, no como dos engines separados.
- `onPauseChange` existe porque, a diferencia de Asteroids, este motor tiene una segunda fuente de activación de pausa (tecla `P`) además del botón de React — el callback mantiene sincronizado el estado `paused` del HUD sin que React necesite adivinarlo.

```tsx
// caida-canvas.tsx — wrapper React, canvas responsive aspecto 1:2
export interface TetrisCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
}

export default function CaidaCanvas(props: {
  ref: React.Ref<TetrisCanvasHandle>;
  callbacks: TetrisCallbacks;
}): React.JSX.Element;
```

`CaidaCanvas` renderiza internamente los dos `<canvas>` (tablero + NEXT) dentro de un layout que imita el `.game-container`/`.panel` del original (tablero a la izquierda, preview NEXT dentro del HUD/panel lateral existente de `GamePlayer` o adyacente al canvas, ajustado al lenguaje visual ya usado por Asteroids). `GamePlayer` usa `TetrisCanvasHandle` para sus botones y `TetrisCallbacks` para alimentar el HUD (`score`, `lines`, `level`, `paused`) y el modal de fin de partida.

## Plan de implementación

1. **Motor del juego (`components/games/caida/engine.ts`).** Portar `createBoard`, `randomPiece`, `collide`, `rotateCW`/`tryRotate` (con wall-kicks `[0,-1,1,-2,2]`), `merge`, `clearLines`, `ghostY`, `hardDrop`, `softDrop`, `lockPiece`, `spawn`, `drawBlock`/`drawGrid`/`draw`/`drawNext` y el loop (`loop`/`dropAccum`/`dropInterval`) de `references/started-games/03-tetris/game.js`, constante por constante (`COLS=10`, `ROWS=20`, `BLOCK` derivado del tamaño renderizado, `COLORS`, `PIECES`, `LINE_SCORES`), sin re-balancear. Encapsular en `createTetrisEngine(boardCanvas, nextCanvas, callbacks)`: sin variables de módulo (todo el estado en el closure), sin `document.getElementById` ni `getComputedStyle(document.body)` (color de grilla fijo, ver Alcance), con su propio `requestAnimationFrame` y listener de teclado (`←`/`→`/`↓`/`↑`/`X`/`Espacio`/`P`) añadido/removido en el mismo scope. Reemplazar `updateHUD()`/`overlay`/`endGame()` por invocaciones a `onScoreChange`, `onLinesChange`, `onLevelChange`, `onPauseChange`, `onGameOver` en los puntos donde el original mutaba `score`/`lines`/`level`/`paused`/`gameOver`. Archivo aislado, sin usar todavía.

2. **Wrapper React responsive (`components/games/caida/caida-canvas.tsx`).** Client Component que crea los dos `<canvas>` (tablero + NEXT), calcula el tamaño del tablero a partir del contenedor con `ResizeObserver` manteniendo aspecto fijo 1:2, dimensiona el canvas NEXT como cuadrado fijo relativo al panel (igual proporción que el 120×120 original), instancia `createTetrisEngine` en un efecto de montaje único y lo destruye (`handle.destroy()`) al desmontar, y expone `TetrisCanvasHandle` (`setPaused`, `forceGameOver`, `restart`) vía `useImperativeHandle` con el truco de `callbacksRef` para no reiniciar el engine en cada render del padre. Componente aislado, sin usar todavía.

3. **Integrar en `GamePlayer`.** En `components/game-player.tsx`, añadir `const isCaida = game.id === "caida"` junto al flag `isAsteroides` existente. Cuando `isCaida`: renderizar `CaidaCanvas` en vez del arena mock; añadir al HUD el campo "LÍNEAS" (nuevo, alimentado por `onLinesChange`) junto a Puntuación/Nivel ya existentes; conectar "PAUSA"/"REANUDAR" y "FIN" a `setPaused`/`forceGameOver` del `ref`, y también reflejar en el botón el estado que llega por `onPauseChange` (para que pausar con la tecla `P` actualice el botón sin que el usuario lo haya pulsado); "JUGAR DE NUEVO" llama a `restart()`. El guardado de puntuación (`saveScore(game.id, name, score)`) y el resto de juegos mock quedan intactos sin cambios (ya genéricos desde spec 07).

4. **Verificación final.** `npm run lint` y `npm run build` sin errores. Jugar manualmente en `/juegos/caida/jugar`: mover/rotar (incluida `X`)/soft drop/hard drop, wall-kick al rotar cerca de los bordes, ghost piece visible, limpieza de líneas y aumento de nivel/velocidad cada 10 líneas, preview NEXT actualizándose en su propio canvas, pausa con botón y con tecla `P` (sincronizadas), "FIN" fuerza game over, guardar puntuación inserta en `scores` y aparece en `/juegos/caida` y la pestaña CAÍDA de `/salon-de-la-fama`; probar en viewport angosto y ancho confirmando que ambos canvases (tablero 1:2 y NEXT) escalan sin romper el layout ni las colisiones.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `/juegos/caida/jugar` renderiza el canvas real de Tetris (tablero + preview NEXT) en vez del arena mock de divs; los demás juegos mock (`bloque-buster`, `serpentina`, etc.) siguen sin cambios.
- [x] `←`/`→` mueven la pieza, `↓` hace soft drop (+1 pt/fila), `↑` y `X` rotan con wall-kick, `Espacio` hace hard drop (+2 pt/celda); la pieza fantasma (ghost) se ve semitransparente en su posición de caída.
- [x] Limpiar líneas suma puntos según `LINE_SCORES = [0,100,300,500,800]` multiplicado por el nivel actual, y el nivel sube cada 10 líneas acelerando la caída (`dropInterval = max(100, 1000-(nivel-1)*90)`).
- [x] El HUD de React (Puntuación/Líneas/Nivel) se actualiza en tiempo real reflejando el motor, sin ningún HUD numérico dibujado dentro del canvas (el único dibujo adicional es el preview NEXT en su propio canvas).
- [x] El botón "PAUSA"/"REANUDAR" pausa y reanuda el motor exactamente donde quedó; presionar `P` en el teclado también pausa/reanuda y el botón de React refleja ese cambio.
- [x] El botón "FIN" termina la partida inmediatamente y abre el modal de fin de partida con el puntaje alcanzado; que una pieza nueva no quepa al hacer `spawn` también dispara el mismo modal automáticamente.
- [x] En el modal de fin, "GUARDAR PUNTUACIÓN" inserta una fila en la tabla `scores` con `game_id = "caida"` (reutilizando `saveScore` sin cambios).
- [x] "JUGAR DE NUEVO" reinicia completamente el motor (tablero, score, líneas, nivel, next) sin recargar la página.
- [x] `/juegos/caida` (detalle) y la pestaña "CAÍDA" de `/salon-de-la-fama` muestran datos reales de `scores` para este `id` (ya genérico desde spec 07), sin cambios de código adicionales en esos consumidores.
- [x] El canvas del tablero se redimensiona manteniendo proporción 1:2 (y el de NEXT como cuadrado) al cambiar el tamaño de la ventana, sin romper colisiones ni el layout, en un viewport angosto y uno ancho.
- [x] Al salir de `/juegos/caida/jugar`, el motor se destruye correctamente: no quedan `requestAnimationFrame` corriendo ni listeners de teclado (`P`/`X`/flechas/espacio) activos fuera de esa pantalla.

## Decisiones tomadas y descartadas

- **Motor propio (`createTetrisEngine`) en vez de reusar `game.js` casi tal cual.** Igual razón que spec 06: el original depende de `document.getElementById`, un listener global de `keydown` y estado a nivel de módulo (`let board, current, next, ...`) que no se aíslan entre montajes de React ni se limpian en navegación SPA. Encapsularlo en una factory con `destroy()` permite un ciclo de vida limpio.

- **Excepción puntual al patrón "el motor no dibuja HUD": el preview NEXT sí se dibuja dentro del motor, en un segundo canvas dedicado.** A diferencia de un contador numérico (score/líneas/nivel, que sí salen 100% por callback), el NEXT es una miniatura de la forma real de la pieza — reimplementar esa lógica de dibujo en React/JSX habría duplicado `drawBlock`/`COLORS`/`PIECES` fuera del motor sin necesidad. Se acepta esta única excepción porque el usuario la confirmó explícitamente al elegir "segundo `<canvas>` en el adapter" sobre la alternativa de callback + JSX/CSS.

- **Se mantiene la tecla `P` para pausa y `X` como alias de rotar, con `onPauseChange` sincronizando el botón de React.** El usuario confirmó preservar el input del original en vez de recortarlo a solo el botón; `onPauseChange` evita que el botón de React quede desincronizado cuando la pausa se activa por teclado.

- **El theme-toggle propio del original (con `localStorage['tetris-theme']`) no se porta.** Confirmado por el usuario: es un artefacto standalone del juego de referencia, no una pieza del diseño de Arcade Vault, que hoy no tiene un theme-toggle global equivalente. Portarlo habría introducido una feature de UI ajena al alcance de "portar el motor".

- **`getComputedStyle(document.body).getPropertyValue('--grid-line')` se reemplaza por un color fijo en vez de leer una variable CSS del documento.** Evita un acceso a `document.body` fuera del ciclo de vida del canvas (no SSR-safe, y frágil si `globals.css` cambia sus variables); un color fijo consistente con el theme retro-arcade ya usado por Asteroids es suficiente y más simple.

- **Canvas responsive con aspecto fijo 1:2 (no 4:3 como Asteroids, no aspecto libre).** El original es un tablero vertical 300×600; forzar 4:3 o aspecto libre distorsionaría la grilla 10×20 y cambiaría el campo visual (más columnas visibles = más tiempo de reacción). Aspecto fijo 1:2, escalado proporcional, preserva el balance original. Confirmado por el usuario.

- **Se reutiliza la entrada `"caida"` ya existente en `GAMES` sin modificarla.** A diferencia de spec 06 (donde `asteroides` ya existía también), aquí no hay ninguna decisión de diseño de catálogo pendiente — el título, categoría, color y cover ya fueron definidos previamente y encajan con un puzzle de piezas ("CAÍDA"/`cover-tetro`/magenta).

- **Sin persistencia/leaderboard nuevos — se reutiliza `lib/scores.ts` sin cambios.** Ya generalizado desde spec 07 para cualquier `game.id`; esta spec solo necesita que `"caida"` empiece a producir partidas reales para que esos leaderboards dejen de estar vacíos.

## Riesgos identificados

- **Reescribir el motor desde cero puede introducir bugs sutiles** respecto al original (orden de `merge`→`clearLines`→`spawn` en `lockPiece`, timing de `dropAccum`/`dt`, wall-kicks exactos `[0,-1,1,-2,2]`, el `r++` al re-chequear la misma fila tras un `splice` en `clearLines`). Mitigación: portar la lógica constante por constante sin "mejorarla", y verificar manualmente contra el original (`references/started-games/03-tetris/`, `python3 -m http.server` en esa carpeta) que se siente igual.

- **Recalcular `BLOCK` en `resize()` de forma no proporcional en ambos ejes** podría desalinear el tablero (10 columnas) respecto a las filas (20), rompiendo el aspecto 1:2 o dejando el ghost/colisiones desfasados del dibujo. Mitigación: derivar `BLOCK` de un único factor de escala (ancho renderizado ÷ 10, verificado contra alto ÷ 20) y aplicarlo consistentemente al tablero y al canvas NEXT.

- **Dos canvases con un solo ciclo de vida de engine** (tablero + NEXT) añade una superficie de fallo que Asteroids no tenía: si `nextCanvas` no está montado/medido cuando el engine se instancia, `drawNext` podría fallar silenciosamente o dibujar en un contexto nulo. Mitigación: el adapter debe garantizar que ambos `<canvas>` existen en el DOM antes de llamar `createTetrisEngine`, e inicializar sus dimensiones (ancho/alto) antes de la primera pieza (`spawn`).

- **`ResizeObserver` + `requestAnimationFrame` + listener de teclado sin limpieza correcta al desmontar**, igual que en spec 06, podría dejar el loop corriendo o el listener de `P`/`X`/flechas activo tras salir de `/juegos/caida/jugar`. Mitigación: `destroy()` debe cancelar el `requestAnimationFrame` pendiente, desconectar el `ResizeObserver` y remover el listener de teclado; probarlo explícitamente (criterio de aceptación).

- **La tecla `P` para pausa puede chocar con atajos de navegador/OS o con inputs de texto si el foco no está en el juego** (riesgo menor, ya presente en el original). Mitigación: ninguna especial más allá de lo que ya hacía el original — se documenta como riesgo conocido y aceptado, no bloqueante.

- **Cambios en el patrón de Server/Client Components en Next 16.2.10** (versión más nueva que el conocimiento base del asistente) podrían afectar cómo se estructura `caida-canvas.tsx` como Client Component dentro de `GamePlayer`. Mitigación: igual que specs 05/06, revisar `node_modules/next/dist/docs/01-app/` si surge alguna duda sobre el patrón vigente antes de escribir el adapter.
