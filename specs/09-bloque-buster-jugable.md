# SPEC 09 — Bloque Buster jugable (ARKANOID)

> **Estado:** implementado
> **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md), [06-asteroids-jugable](./06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](./07-leaderboard-global-tabla-juegos.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes)
> **Fecha:** 2026-07-25
> **Objetivo:** Portar Arkanoid de `references/started-games/04-arkanoid/` a un componente jugable real en `/juegos/bloque-buster/jugar`, integrado con el HUD y leaderboard existentes, reutilizando el `id` `"bloque-buster"` ya presente en `GAMES`.

## Alcance

**Incluye:**

- **Motor del juego portado**, sin cambios de balance/físicas respecto al original (`references/started-games/04-arkanoid/game.js` + `levels.js`): paleta, pelota, grilla de bloques (10×6, `BLOCK_W=64`, `BLOCK_H=24`), colisión AABB pelota-bloque (un bloque por frame), rebotes en paredes y en la paleta (con tolerancia vertical `+8`), animación de explosión por bloque destruido (`EXPLOSION_FRAMES`/`EXPLOSION_DURATION`), 3 vidas, 5 niveles con velocidad creciente (`speed` por nivel, multiplicando `BASE_BALL_VX`/`BASE_BALL_VY`) y layouts de bloques distintos (`LEVELS` de `levels.js`, sin cambios).
  - El motor se encapsula como factory `createArkanoidEngine(canvas, callbacks)` sin variables globales de módulo (todo el estado de partida — `paddle`, `ball`, `blocks`, `explosions`, `score`, `lives`, `currentLevel`, `gameState`, `paused` — vive en el closure), sin `document.getElementById` ni listeners fuera de su propio ciclo de vida.
  - El motor **no dibuja HUD ni overlays propios** (nada de score/nivel/vidas/"GAME OVER"/"PAUSA" pintado en el canvas): solo dibuja la escena (bloques, explosiones, paleta, pelota).
  - **Se elimina el overlay de pausa con salto de nivel** (los 5 botones dibujados en canvas y su hit-testing por click) — es una herramienta de debug/demo del original, ajena al diseño de Arcade Vault. La pausa la controla 100% el botón "PAUSA"/"REANUDAR" de React, sin overlay propio.
  - Completar el nivel 5 (`gameState = 'win'` en el original) dispara `onGameOver(score)` igual que perder las 3 vidas — no hay un estado de "victoria" visual distinto; el modal de fin de partida ya existente cubre ambos casos.
  - El motor notifica a React vía callbacks: cambios de score, vidas, nivel y fin de partida.
  - El motor expone controles imperativos: `setPaused(paused)`, `forceGameOver()`, `restart()`, `resize(width, height)`, `destroy()`.
- **Canvas responsive con aspecto fijo 4:3** (equivalente a 800×600, igual que Asteroids): el tamaño en píxeles se adapta al contenedor `.crt-screen`, pero la proporción 4:3 se mantiene siempre; las posiciones/tamaños de paleta, pelota y bloques se recalculan proporcionalmente al nuevo tamaño, no al 800×600 fijo.
- **Input: solo teclado** (`←`/`→` mueven la paleta) — se descarta el control por mouse del original (`mousemove` escalado por `getBoundingClientRect`), consistente con la decisión ya tomada en specs 06 y 08 de controles solo de teclado. Se conserva `P`/`Escape` para alternar pausa desde teclado (como en el original), sincronizado con el botón de React vía `onPauseChange` (mismo patrón que `onPauseChange` en Tetris).
- **Sprites y audio portados**: `assets/spritesheet-breakout.png` + la lógica de `assets/spritesheet.js` (`loadSpritesheet`, `drawSprite`, `drawFrame`, `SPRITES`, `EXPLOSION_FRAMES`, `EXPLOSION_DURATION`) se mueven a `public/games/bloque-buster/` y se portan al motor; el arranque del loop espera a `loadSpritesheet(cb)` igual que el original (arranque gated por carga de imagen). Los efectos de sonido (`ball-bounce.mp3`, `break-sound.mp3`) también se mueven a `public/games/bloque-buster/sounds/` y se reproducen igual que el original (`cloneNode().play()` por cada rebote/rotura), sin bloquear el juego si el navegador rechaza el autoplay (la promesa de `play()` se ignora/captura sin detener la partida).
- **Integración en `GamePlayer`** (`components/game-player.tsx`): se añade `const isBloqueBuster = game.id === "bloque-buster"` junto a los flags `isAsteroides`/`isCaida` existentes. Cuando `isBloqueBuster`, se reemplaza el arena mock por el canvas real; el HUD existente (Puntuación/Vidas/Nivel) y los botones Pausa/Fin/Salir pasan a reflejar y controlar el motor real. "FIN" fuerza game over inmediato. Los demás juegos mock no se tocan.
- Entrada en `GAMES` (`lib/data.ts`): **no se agrega nada nuevo** — `"bloque-buster"` ya existe (título BLOQUE BUSTER, categoría ARCADE, color cyan, cover `cover-bricks`) y se reutiliza tal cual.

**Fuera de alcance (para futuros specs):**

- Cualquier otro juego mock restante (Serpentina, Glotón, Invasores, Duelo Pixel).
- Controles táctiles/móviles ni control por mouse para Bloque Buster.
- El overlay de pausa con salto directo de nivel (se elimina, no se difiere — ver Alcance).
- Autenticación real / vinculación de puntuaciones a un usuario autenticado — el guardado sigue siendo anónimo vía `saveScore` (ya genérico desde spec 07).
- **Cualquier cambio a persistencia/leaderboard** (tabla `scores`, `lib/scores.ts`, consumidores de leaderboard) — ya genérico desde spec 07, esta spec no lo toca.
- `game.best` de BLOQUE BUSTER en `lib/data.ts` — sigue siendo el número mock fijo.
- Anti-cheat, rate limiting o protección adicional sobre `scores`.
- Rebalanceo de niveles, físicas o velocidades respecto al original (no se "mejora" el juego al portarlo).

## Modelo de datos

Este spec **no introduce estructuras de persistencia nuevas**. Reutiliza `ScoreEntry`/`saveScore`/`getTopScores` de `lib/scores.ts` sin cambios, guardando con `gameId = "bloque-buster"`.

### Motor del juego (nuevo, `components/games/bloque-buster/`)

```ts
// engine.ts — sin DOM globals, sin dibujar HUD ni overlay de pausa
export interface ArkanoidCallbacks {
  onScoreChange(score: number): void;
  onLivesChange(lives: number): void;
  onLevelChange(level: number): void;
  onPauseChange(paused: boolean): void; // disparado también al pausar con P/Escape
  onGameOver(finalScore: number): void; // cubre tanto perder las 3 vidas como completar el nivel 5
}

export interface ArkanoidHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  resize(width: number, height: number): void; // reescala paleta/pelota/bloques ya en curso
  destroy(): void; // cancela rAF, remueve listeners de teclado
}

export function createArkanoidEngine(
  canvas: HTMLCanvasElement,
  callbacks: ArkanoidCallbacks,
): ArkanoidHandle;
```

- `onPauseChange` existe por la misma razón que en Tetris (spec 08): la pausa tiene una segunda fuente de activación (tecla `P`/`Escape`) además del botón de React, y el callback mantiene sincronizado el estado del HUD.
- La carga de sprites (`loadSpritesheet`) es asíncrona: `createArkanoidEngine` puede iniciar el `requestAnimationFrame` recién cuando el spritesheet termina de cargar, igual que el original; hasta entonces el canvas puede quedar en blanco/color de fondo.

```tsx
// bloque-buster-canvas.tsx — wrapper React, canvas responsive 4:3
export interface ArkanoidCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
}

export default function BloqueBusterCanvas(props: {
  ref: React.Ref<ArkanoidCanvasHandle>;
  callbacks: ArkanoidCallbacks;
}): React.JSX.Element;
```

`GamePlayer` usa `ArkanoidCanvasHandle` (vía `ref`) para conectar sus botones Pausa/Fin/Salir, y `ArkanoidCallbacks` para alimentar el HUD (`score`, `lives`, `level`, `paused`) y disparar el modal de fin de partida.

### Assets

- `public/games/bloque-buster/spritesheet-breakout.png` (movido desde `references/started-games/04-arkanoid/assets/`).
- `public/games/bloque-buster/sounds/ball-bounce.mp3` y `public/games/bloque-buster/sounds/break-sound.mp3`.
- La lógica de `assets/spritesheet.js` (`loadSpritesheet`, `drawSprite`, `drawFrame`, `SPRITES`, `EXPLOSION_FRAMES`, `EXPLOSION_DURATION`) se porta dentro de `engine.ts` (o un módulo hermano `sprites.ts` en la misma carpeta), ajustando las rutas de imagen a `/games/bloque-buster/spritesheet-breakout.png`.

## Plan de implementación

1. **Mover assets.** Copiar `references/started-games/04-arkanoid/assets/spritesheet-breakout.png` a `public/games/bloque-buster/spritesheet-breakout.png`, y `assets/sounds/{ball-bounce,break-sound}.mp3` a `public/games/bloque-buster/sounds/`. Sin uso todavía; el sistema sigue funcionando igual.

2. **Motor del juego (`components/games/bloque-buster/engine.ts`).** Portar la lógica de `assets/spritesheet.js` (carga de imagen, `drawSprite`/`drawFrame`, tabla `SPRITES`/`EXPLOSION_FRAMES`/`EXPLOSION_DURATION`) y de `game.js`/`levels.js`: `initPaddle`, `initBall`, `loadLevel`, `collideAABB`, `update` (movimiento de paleta y pelota, rebotes en paredes/paleta, colisión con bloques con `score += 10`, animación de explosión, progresión de nivel, pérdida de vida), constante por constante (`PADDLE_SPEED`, `BLOCK_COLS/ROWS/W/H`, `BASE_BALL_VX/VY`, `LEVELS` con sus 5 layouts y multiplicadores de velocidad), sin re-balancear. Encapsular todo en `createArkanoidEngine(canvas, callbacks)`: sin variables globales de módulo (todo el estado de partida en el closure), sin `document.getElementById`/`document.addEventListener`, con su propio `requestAnimationFrame` y listener de teclado (`←`/`→`/`P`/`Escape`) añadido/removido en el mismo scope. Quitar `drawOverlay`/`drawPauseOverlay`/el listener de `click` de salto de nivel; reemplazar las mutaciones de `score`/`lives`/`currentLevel`/`gameState`/`isPaused` por invocaciones a `onScoreChange`, `onLivesChange`, `onLevelChange`, `onPauseChange` y `onGameOver` (tanto para `gameover` como para `win`). Reproducir `bounceSound`/`breakSound` con `Audio` cargado desde `/games/bloque-buster/sounds/...`, capturando/ignorando el rechazo de la promesa de `play()` si el navegador bloquea el autoplay. Archivo aislado, sin usar todavía.

3. **Wrapper React responsive (`components/games/bloque-buster/bloque-buster-canvas.tsx`).** Client Component que crea el `<canvas>`, calcula su tamaño en píxeles a partir del contenedor con `ResizeObserver` manteniendo proporción 4:3 (mismo patrón que `asteroids-canvas.tsx`), instancia `createArkanoidEngine` en un efecto de montaje único y lo destruye (`handle.destroy()`) al desmontar, y expone `ArkanoidCanvasHandle` (`setPaused`, `forceGameOver`, `restart`) vía `useImperativeHandle` con el truco de `callbacksRef` para no reiniciar el engine en cada render del padre. Componente aislado, sin usar todavía.

4. **Integrar en `GamePlayer`.** En `components/game-player.tsx`, añadir `const isBloqueBuster = game.id === "bloque-buster"` junto a `isAsteroides`/`isCaida`. Cuando `isBloqueBuster`: renderizar `BloqueBusterCanvas` en vez del arena mock; mantener `score`/`lives`/`level`/`paused` en estado React alimentado por los callbacks del canvas; conectar "PAUSA"/"REANUDAR" a `setPaused` del `ref` y reflejar también los cambios que lleguen por `onPauseChange` (pausa por teclado `P`/`Escape`); conectar "FIN" a `forceGameOver`; "JUGAR DE NUEVO" llama a `restart()`. El guardado de puntuación (`saveScore(game.id, name, score)`) y el resto de juegos mock quedan intactos sin cambios (ya genéricos desde spec 07).

5. **Verificación final.** `npm run lint` y `npm run build` sin errores. Jugar manualmente en `/juegos/bloque-buster/jugar`: mover la paleta con `←`/`→`, rebotes en paredes/paleta, destrucción de bloques con su animación de explosión y sonido, progresión de los 5 niveles (layouts y velocidad crecientes), pérdida de vidas hasta game over, completar el nivel 5 también dispara el modal de fin; pausa con botón y con `P`/`Escape` (sincronizadas); "FIN" fuerza game over; guardar puntuación inserta en `scores` y aparece en `/juegos/bloque-buster` y la pestaña BLOQUE BUSTER de `/salon-de-la-fama`; probar en viewport angosto y ancho confirmando que el canvas escala en 4:3 sin romper colisiones ni el layout de bloques.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `/juegos/bloque-buster/jugar` renderiza el canvas real de Arkanoid en vez del arena mock de divs; los demás juegos mock (`serpentina`, `invasores`, etc.) siguen sin cambios.
- [x] `←`/`→` mueven la paleta; no hay control por mouse.
- [x] La pelota rebota en paredes y en la paleta (incluida la tolerancia vertical del original); al chocar con un bloque vivo, este se destruye con su animación de explosión, suma 10 puntos y la pelota invierte su velocidad vertical.
- [x] Al destruir todos los bloques de un nivel, se carga el siguiente (de los 5 `LEVELS`, con su layout y velocidad propios); al completar el nivel 5, se dispara el modal de fin de partida igual que al perder las 3 vidas.
- [x] Perder la pelota (cae debajo de la paleta) resta una vida y reinicia la posición de la pelota; llegar a 0 vidas abre el modal de fin de partida automáticamente.
- [x] El HUD de React (Puntuación/Vidas/Nivel) se actualiza en tiempo real reflejando el motor, sin ningún HUD ni overlay (incluido el de pausa con salto de nivel) dibujado dentro del canvas.
- [x] El botón "PAUSA"/"REANUDAR" pausa y reanuda el motor exactamente donde quedó; presionar `P` o `Escape` en el teclado también pausa/reanuda y el botón de React refleja ese cambio.
- [x] El botón "FIN" termina la partida inmediatamente y abre el modal de fin de partida con el puntaje alcanzado.
- [x] En el modal de fin, "GUARDAR PUNTUACIÓN" inserta una fila en la tabla `scores` con `game_id = "bloque-buster"` (reutilizando `saveScore` sin cambios).
- [x] "JUGAR DE NUEVO" reinicia completamente el motor (score, vidas, nivel 1, bloques) sin recargar la página.
- [x] `/juegos/bloque-buster` (detalle) y la pestaña "BLOQUE BUSTER" de `/salon-de-la-fama` muestran datos reales de `scores` para este `id` (ya genérico desde spec 07), sin cambios de código adicionales en esos consumidores.
- [x] Los sprites (paleta, pelota, bloques por color, frames de explosión) se cargan desde `public/games/bloque-buster/` y se ven correctamente escalados; los sonidos de rebote/rotura se reproducen sin bloquear la partida si el navegador rechaza el autoplay.
- [x] El canvas se redimensiona manteniendo proporción 4:3 al cambiar el tamaño de la ventana/viewport, sin romper colisiones ni el layout de bloques, en un viewport angosto y uno ancho.
- [x] Al salir de `/juegos/bloque-buster/jugar`, el motor se destruye correctamente: no quedan `requestAnimationFrame` corriendo ni listeners de teclado (`←`/`→`/`P`/`Escape`) activos fuera de esa pantalla.

## Decisiones tomadas y descartadas

- **Motor propio (`createArkanoidEngine`) en vez de reusar `game.js` casi tal cual.** Misma razón que specs 06/08: el original depende de `document.getElementById`, listeners globales de `document`/`canvas` y estado a nivel de módulo (`let blocks, explosions, lives, score, ...`) que no se aíslan entre montajes de React ni se limpian en navegación SPA. Encapsularlo en una factory con `destroy()` permite un ciclo de vida limpio.

- **Solo control por teclado (`←`/`→`), se descarta el control por mouse del original.** Confirmado por el usuario, consistente con la decisión ya tomada en specs 06 y 08 de controles solo de teclado. Evita el riesgo de escalar coordenadas de mouse a un canvas responsive (`getBoundingClientRect` + factor de escala), que es más frágil que reescalar constantes de física.

- **Se elimina el overlay de pausa con salto directo de nivel (5 botones dibujados en canvas, hit-testeados por click).** Confirmado por el usuario: es una herramienta de debug/demo del original, ajena al diseño de Arcade Vault (ningún otro juego portado tiene un mecanismo de "saltar de nivel"). La pausa queda 100% controlada por el botón de React (y por teclado `P`/`Escape`, sincronizado vía `onPauseChange`), sin overlay ni click propios del motor.

- **Completar el nivel 5 (`gameState = 'win'`) dispara `onGameOver(score)`, igual que perder las 3 vidas, sin un estado de "victoria" distinto en el modelo de datos.** Confirmado por el usuario: mantiene la firma de `onGameOver` idéntica a `AsteroidsCallbacks`/`TetrisCallbacks` (sin agregar un flag `won`), y reutiliza el mismo modal de fin de partida ya construido, en vez de introducir un mensaje/estado especial de victoria que ningún otro juego portado tiene.

- **Se portan los sprites (`spritesheet-breakout.png`) y los efectos de sonido (`ball-bounce.mp3`, `break-sound.mp3`), a diferencia de Asteroids/Tetris (que no tienen audio ni spritesheet).** Confirmado por el usuario. El motor reproduce los sonidos igual que el original (`cloneNode().play()` por evento), capturando el rechazo de la promesa de `play()` si el navegador bloquea el autoplay, para no romper la partida en ese caso.

- **Canvas responsive con aspecto fijo 4:3 (no tamaño fijo 800×600, no aspecto libre), igual que Asteroids.** El original ya es 800×600 (4:3); mantener esa proporción y escalar posiciones/tamaños proporcionalmente preserva el balance del juego (paleta, pelota y grilla de bloques a escala consistente).

- **Se reutiliza la entrada `"bloque-buster"` ya existente en `GAMES` sin modificarla.** Igual que `"caida"` en spec 08: título, categoría, color y cover ya estaban definidos y encajan con un breakout ("BLOQUE BUSTER"/`cover-bricks`/cyan).

- **Sin persistencia/leaderboard nuevos — se reutiliza `lib/scores.ts` sin cambios.** Ya generalizado desde spec 07 para cualquier `game.id`; esta spec solo necesita que `"bloque-buster"` empiece a producir partidas reales.

## Riesgos identificados

- **Reescribir el motor desde cero puede introducir bugs sutiles de física/colisiones** respecto al original (orden de chequeo de colisión "un bloque por frame" con `break`, tolerancia vertical `+8` en el rebote de paleta, orden `merge`→verificación de nivel completo). Mitigación: portar la lógica constante por constante sin "mejorarla", y verificar manualmente contra el original (`references/started-games/04-arkanoid/`, abriendo `index.html` directo) que se siente igual.

- **Recalcular posiciones/tamaños en `resize()` de forma no proporcional en ambos ejes** podría desalinear la grilla de bloques (10×6) respecto a paleta/pelota, rompiendo colisiones o dejando bloques desfasados del dibujo. Mitigación: derivar un único factor de escala del tamaño renderizado vs. 800×600 (igual patrón que Asteroids) y aplicarlo consistentemente a posiciones, tamaños de sprite y velocidades.

- **Carga asíncrona del spritesheet (`loadSpritesheet`) gated antes de arrancar el loop** — si `resize()` o `destroy()` se llaman antes de que la imagen termine de cargar (montaje/desmontaje muy rápido), podría fallar silenciosamente o dejar el canvas en blanco. Mitigación: el motor debe tolerar `resize()`/`destroy()` llamados antes de que `loadSpritesheet` complete (guardar el tamaño pendiente y aplicarlo al terminar de cargar; `destroy()` debe poder cancelar el arranque si la carga aún no terminó).

- **Autoplay de audio bloqueado por el navegador** (`bounceSound.cloneNode().play()`) puede rechazar la promesa si no hay gesto previo del usuario, o acumular múltiples `Audio` sin liberarse en partidas largas con muchos rebotes. Mitigación: capturar/ignorar el rechazo de `play()` sin detener la partida (igual que el criterio de aceptación lo exige); no es necesario un pool de audio explícito ya que el original tampoco lo tiene.

- **`ResizeObserver` + `requestAnimationFrame` + listener de teclado (`←`/`→`/`P`/`Escape`) sin limpieza correcta al desmontar**, igual que en specs 06/08, podría dejar el loop corriendo o el listener activo tras salir de `/juegos/bloque-buster/jugar`. Mitigación: `destroy()` debe cancelar el `requestAnimationFrame` pendiente, desconectar el `ResizeObserver` y remover el listener de teclado; probarlo explícitamente (criterio de aceptación).

- **Rutas de assets rotas al mover `spritesheet-breakout.png` y los `.mp3` a `public/games/bloque-buster/`** si alguna ruta relativa queda apuntando a `assets/...` en vez de `/games/bloque-buster/...`. Mitigación: verificar visualmente que todos los sprites (incluidos los 6 colores de bloque y los 4 frames de explosión por color) se ven correctos, y que ambos sonidos se escuchan, antes de dar por cerrado el paso de verificación final.

- **Cambios en el patrón de Client Components en Next 16.2.10** (versión más nueva que el conocimiento base del asistente) podrían afectar cómo se estructura `bloque-buster-canvas.tsx`. Mitigación: igual que specs 05/06/08, revisar `node_modules/next/dist/docs/01-app/` si surge alguna duda sobre el patrón vigente antes de escribir el adapter.
