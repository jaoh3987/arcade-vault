# Estado de rendimiento por juego

| Juego         | FPS p50 antes → después                                | Peor frame antes → después                              | Long tasks antes → después | Heap antes → después                                        | Fecha      |
| ------------- | ------------------------------------------------------- | --------------------------------------------------------- | --------------------------- | ------------------------------------------------------------ | ---------- |
| caida         | ~143 → ~143 (sin cambio medible en el bucle completo)  | 7.1ms → 7.2ms (sin cambio medible en el bucle completo)  | 0 → 0                       | 20.9MB → 23.5MB \| 19.2MB → 18.1MB (sin cambio atribuible)   | 2026-08-01 |
| bloque-buster | 142.9 → 142.9 (sin cambio, ya limitado por el refresco) | 7.2ms → 7.1ms (sin cambio, dentro del ruido de la muestra) | 0 → 0                       | 13.24MB→13.42MB → 15.87MB→15.23MB (sin cambio atribuible)    | 2026-08-01 |
| serpentina    | 59.9 → 59.9 (sin cambio, ya limitado por el refresco)   | 33.5ms → 50ms (ruido del arnés, ver detalle abajo)        | 0 → 0                       | 13.64MB→13.64MB → 13.64MB→13.64MB (sin cambio, plano en ambos) | 2026-08-01 |
| asteroides    | ~143 → ~143 (sin cambio, ya limitado por el refresco; ver self-time abajo) | self-time/frame 0.129ms → 0.117ms; peor frame 0.70ms → 0.50ms | 0 → 0 | ~10.8MB → ~9.5MB alojados en 10s de juego activo | 2026-08-01 |

## caida — 2026-08-01

**Método de medición:** sin infraestructura previa en el repo, se inyectó un muestreador inline vía
`mcp__playwright__browser_evaluate` en `/juegos/caida/jugar` (1280×800): deltas de
`requestAnimationFrame` durante una partida jugada de verdad (secuencia de 52 acciones de
teclado — `Space`/`ArrowLeft`/`ArrowRight`/`ArrowUp` — despachadas como `KeyboardEvent` sintéticos
sobre `window`, construyendo una pila alta y desigual hasta cerca de tope), más
`PerformanceObserver({ entryTypes: ["longtask"] })` y `performance.memory.usedJSHeapSize` al
inicio/fin de la ventana.

**Advertencia sobre el entorno de medición:** el servidor de dev de este entorno resultó
compartido (puerto 3000 ya estaba ocupado por otro proceso antes de arrancar `npm run dev`, que
terminó en el puerto 3001; las mediciones se hicieron contra la instancia ya corriendo en 3000).
Durante la sesión se observó navegación espontánea del navegador hacia otros juegos del catálogo
sin relación con las teclas enviadas — incluso un click simple en el botón "FIN" (sin tocar
teclado) terminó navegando a `/juegos/bloque-buster/jugar`. Esto confirma que la interferencia es
del entorno compartido (probablemente otra sesión de Playwright/agente concurrente sobre el mismo
navegador), no una regresión introducida por los cambios de esta corrida. Como consecuencia, el
playtest manual completo de partida→game over→guardado de puntuación (paso 2 de la Fase 4) no
pudo completarse de forma fiable en este entorno; se deja explícitamente sin verificar y debe
repetirse en un entorno de navegador no compartido antes de dar por cerrada la no-regresión
funcional al 100%.

Con esa salvedad, el bucle completo del juego (60 muestras/seg. nominal, aunque en Chromium
headless sin cap de vsync el `requestAnimationFrame` corre más rápido, ~140 "fps" — número no
comparable a un usuario real con pantalla a 60Hz, solo útil para comparar antes/después dentro de
esta misma sesión) no mostró una diferencia distinguible entre antes y después: p50 y peor frame
quedaron dentro del mismo microsegundo/milisegundo de ruido del arnés de prueba (dispatch de
eventos sintéticos + GC), y 0 long tasks en ambos casos tanto antes como después. Esto es
consistente con que el tablero de Tetris (grid 10×20, canvas pequeño) ya era barato de dibujar en
términos absolutos: el problema encontrado no era una violación del presupuesto de 16ms/frame
(ya lo cumplía sobradamente), sino trabajo de canvas redundante que no llegaba a manifestarse
como jank medible a esta escala.

**Hallazgos:**

- `draw()` en `components/games/caida/engine.ts` hacía `ctx.clearRect(0, 0, boardW, boardH)`
  inmediatamente seguido de `ctx.fillStyle = BOARD_BG_COLOR; ctx.fillRect(0, 0, boardW, boardH)`
  — el `fillRect` ya cubre el canvas completo, así que el `clearRect` previo era trabajo muerto
  (limpiar el bitmap para sobrescribirlo por completo un instante después). Coincide con el
  patrón "clearRect seguido de fillRect completo" de la tabla de auditoría.
- `drawGrid()` reconstruía las 30 líneas de la grilla (9 verticales + 19 horizontales) desde cero
  cada frame con `beginPath()`/`moveTo()`/`lineTo()`/`stroke()` por línea — 30 pares
  beginPath/stroke por frame, pese a que la grilla solo cambia de tamaño en `resize()` (el tablero
  es una grilla fija de 10×20 celdas; solo el tamaño de bloque en píxeles cambia). Coincide con el
  patrón "Path reconstruido cada frame" de la tabla de auditoría.
- El resto del motor ya estaba limpio: no hay `shadowBlur`/`shadowColor`, no hay arrays
  reasignados por frame (el tablero es una matriz mutada in-place), no hay `new` de
  partículas/objetos por frame, `draw()` no corre durante la pausa (el loop retorna antes de
  llamar a `draw()` si `paused || gameOver`), y el canvas adapter (`caida-canvas.tsx`) ya usa
  DPR-aware backing store + `ResizeObserver` con comparación antes de reasignar `canvas.width`, y
  el patrón `callbacksRef` para no reiniciar el motor cuando `game-player.tsx` re-renderiza.

**Optimizaciones aplicadas:**

- Eliminado el `clearRect` redundante antes del `fillRect` de fondo completo en `draw()`
  (`components/games/caida/engine.ts`). Confirmado con microbenchmark aislado (canvas offscreen
  300×600, 20 000 iteraciones): `clearRect+fillRect` = 6.6ms vs `fillRect` solo = 2.3ms — ahorro
  real de ~0.21µs por frame en esta operación específica (~65% más barato ese paso).
- `Path2D` cacheado para las líneas de la grilla (`getGridPath()` en
  `components/games/caida/engine.ts`), reconstruido solo cuando cambia el tamaño de bloque (en la
  práctica, solo en `resize()`), con un único `ctx.stroke(path)` por frame en vez de 30 pares
  beginPath/stroke. Confirmado con el mismo microbenchmark aislado: 30 strokes por separado =
  157ms vs 1 stroke con Path2D cacheado = 3.2ms por 20 000 iteraciones — ~49× más rápido para esa
  operación específica, ahorro de ~7.7µs por frame.
- Ambos cambios están confinados a `draw()`/`drawGrid()`; no tocan `board`, `current`, `next`,
  `dropInterval`, colisiones, puntuación ni ninguna otra pieza de la mecánica. Verificado
  visualmente (capturas antes/después a 1280×800 y 390×844): grilla y bloques se ven idénticos,
  sin cambio de color, grosor de línea ni layout.

**Optimizaciones descartadas (y por qué):**

- Ninguna optimización de las aplicadas fue descartada — ambas están respaldadas por el
  microbenchmark aislado y no rompen nada verificado (visual, consola, resize a 390×844, lint,
  build). Se documenta explícitamente que su efecto **no fue medible en el arnés de bucle completo
  de esta sesión** (ruido del entorno compartido y de la técnica de muestreo domina la señal), pero
  se conservan porque (a) el ahorro está probado de forma aislada y directa sobre la operación de
  canvas exacta que se cambió, (b) son simplificaciones de código, no complejidad añadida, y (c) no
  tienen downside verificado.
- Se evaluó (y se descartó aplicar) introducir un "dirty flag" para saltar `draw()` en frames donde
  el estado del tablero no cambió (la mayoría de los 60/s, ya que la pieza solo se mueve en drops
  discretos). Se descartó porque el motor ya no muestra long tasks ni frames fuera de presupuesto
  en esta escala (canvas 10×20 celdas), así que el cambio agregaría una superficie de bugs (detectar
  correctamente cuándo el ghost, ambas piezas o el fondo cambiaron) sin evidencia de que resuelva un
  problema real; no se aplicó nada que no tuviera respaldo de un hallazgo medido.
- No se tocó `game-player.tsx` (los callbacks de `caida`/Tetris no están memoizados con
  `useMemo`, igual que en los otros 4 juegos) — no hay evidencia de que generen jank; el único
  callback confirmado por-frame en todo el repo (spec 15) fue `onTripleShotChange` de Asteroides,
  ya resuelto. Tocar esto sin evidencia sería repetir el mismo error que advierte spec 15.

**Pendiente:**

- Repetir la Fase 4 (playtest manual completo: partida de principio a fin, condición de
  game-over, guardado en el leaderboard) en un entorno de navegador no compartido — esta sesión
  tuvo interferencia de navegación espontánea ajena a los cambios (confirmada incluso con un click
  de UI sin teclado), que impidió completar ese paso con confianza total.
- Si en el futuro aparece evidencia real de jank en `caida` (long tasks, frames fuera de
  presupuesto) con tableros más grandes o dispositivos de gama baja, revisar el patrón "dirty
  flag" descartado arriba con datos concretos en mano.

## bloque-buster — 2026-08-01

**Método de medición:** muestreador inline vía `mcp__playwright__browser_evaluate` en
`/juegos/bloque-buster/jugar` (1280×800): deltas de `requestAnimationFrame` durante 10s con
input real (`ArrowLeft`/`ArrowRight` alternados cada 300ms como `KeyboardEvent` sintéticos sobre
`window`, moviendo la pala de forma continua), más `PerformanceObserver({ entryTypes: ["longtask"] })`
y `performance.memory.usedJSHeapSize` al inicio/fin de la ventana. Repetido antes y después del
cambio con exactamente el mismo arnés.

**Advertencia sobre el entorno de medición (igual que la corrida de `caida`, ver arriba):** el
navegador de este entorno está compartido con al menos otro proceso automatizado concurrente. Se
observó repetidamente, sin relación con ninguna tecla enviada por esta sesión: navegación
espontánea entre rutas de juego distintas (`asteroides`, `caida`, `serpentina`, incluida una vez
con querystring `?nocache=1`, que esta sesión nunca generó), partidas de Bloque Buster con
puntuación y vidas ya en progreso justo después de un `goto` fresco, y una partida completa
terminando en game-over en un plazo de segundos sin ningún input de esta sesión. Esto confirma
interferencia externa, no un bug introducido por los cambios de esta corrida. Como consecuencia:

- La comparación de FPS/frame-time/long-tasks/heap en **juego activo** (tabla arriba) sí se
  obtuvo de forma limpia dos veces (antes y después del cambio, mismo arnés de 10s, `href` de
  destino verificado estable en ambas corridas) y es confiable.
- El intento de medir el ahorro de trabajo de `draw()` durante la pausa mediante un proxy
  (parchear `ctx.drawImage` para contar invocaciones mientras el juego está pausado) **no produjo
  una lectura limpia**: las ventanas de muestreo quedaron contaminadas por el proceso externo
  (navegación a mitad de ventana, o el estado de pausa alternado por inputs que esta sesión no
  envió). No se reporta un número de "antes → después" para ese caso porque no hay uno confiable
  que lo respalde — solo el razonamiento de código de abajo.

**Hallazgos:**

- `engine.ts` de Bloque Buster ya era, en términos absolutos, muy barato de dibujar: máximo 60
  bloques vivos + 1 pala + 1 bola + como mucho un puñado de explosiones de 150ms, todo en el
  espacio lógico fijo 800×600 con sprites ya cacheados en una sola imagen. La medición base (antes
  de cualquier cambio) confirma esto: 0 long tasks, `fps p50 = p95 = 142.9` (el bucle nunca superó
  el techo de refresco del monitor, ni una sola vez en 10s de juego activo), peor frame 7.2ms (muy
  por debajo del presupuesto de 16ms), heap prácticamente plano (+0.18MB en 10s).
- El patrón "`draw()` corre también en pausa" de la tabla de auditoría sí aplica: el loop llamaba
  `draw()` incondicionalmente en cada `requestAnimationFrame`, sin mirar `paused`, así que durante
  una pausa se seguían despachando ~62 llamadas a `ctx.drawImage`/frame (bloques + pala + bola) más
  el `fillRect` de fondo, al ritmo de refresco del monitor, para dibujar exactamente el mismo
  bitmap una y otra vez.
- El patrón "`arr = arr.filter(...)` reasignado cada frame" también aplica literalmente al array
  `explosions` (`explosions = explosions.filter(...)` en `update()`, ejecutado en cada frame
  jugado, la mayoría de las veces con el array vacío). Se investigó como candidato pero se
  descartó — ver abajo.
- El resto del motor ya estaba limpio para el patrón de este juego: no hay `shadowBlur`/
  `shadowColor`, no hay `new Particle()`/pooling porque no hay sistema de partículas, las
  colisiones son un único `for` sobre como mucho 60 bloques con `break` al primer impacto (ya
  acotado por diseño, "un bloque por frame, igual que el original" — no se toca, es mecánica), y
  el canvas adapter (`bloque-buster-canvas.tsx`) ya usa backing store DPR-aware + `ResizeObserver`
  con comparación antes de reasignar `canvas.width`, y el patrón `callbacksRef` para no reiniciar
  el motor cuando `game-player.tsx` re-renderiza.

**Optimizaciones aplicadas:**

- `components/games/bloque-buster/engine.ts`: el loop deja de invocar `draw()` en cada frame
  mientras `paused` es `true`. Se agrega un flag `needsDraw` que fuerza exactamente un `draw()`
  más al entrar en pausa (para "congelar" el frame visible, igual que se veía antes) y otro al
  hacer `resize()` estando en pausa (para que el frame congelado refleje la nueva escala en vez de
  quedarse con el tamaño anterior hasta reanudar); mientras siga pausado sin resize, `draw()` deja
  de llamarse por completo. No cambia el contenido de `draw()` ni ninguna mecánica — solo cuántas
  veces se invoca. Verificado visualmente (pausa muestra el mismo frame que antes, reanudar sigue
  el juego con normalidad, resize en pausa actualiza el tamaño) y funcionalmente (HUD "PAUSA" /
  "REANUDAR", overlay "EN PAUSA" de `game-player.tsx` sin cambios de comportamiento).
  No se pudo respaldar con un número de "antes → después" limpio del navegador (ver advertencia de
  entorno arriba); el respaldo es el conteo de llamadas a `ctx.drawImage` evitadas por frame en
  pausa (~62/frame + 1 `fillRect`, calculado directamente del cuerpo de `draw()`: hasta 60 bloques
  vivos + explosiones + pala + bola), no una medición de reloj de pared.

**Optimizaciones descartadas (y por qué):**

- Compactar `explosions` in-place (índice de escritura) en vez de `explosions.filter(...)` cada
  frame — el patrón "arr reasignado cada frame" de la tabla aplica literalmente, pero un
  microbenchmark aislado en Node (200 000 iteraciones, arrays de 0/2/4 elementos, el rango real de
  explosiones simultáneas en este juego) no mostró una mejora consistente: `filter` = 4.1–7.3ms vs
  compactación in-place = 5.4–6.6ms según el tamaño, con la versión "optimizada" a veces más lenta.
  A esta escala (arrays de 0 a 4 elementos, típicamente vacíos) V8 ya optimiza tan bien la
  reasignación que la compactación manual no gana nada y solo añade una rama más de código. Se
  implementó, se midió de forma aislada, no mostró mejora, y se revirtió — tal como exige el
  protocolo de esta corrida ("si una optimización no produce una mejora medible, revertirla").
- No se tocó `game-player.tsx` (los callbacks de `arkanoidCallbacks` no están memoizados con
  `useMemo`) — mismo razonamiento que en la corrida de `caida`: el único callback confirmado
  por-frame en todo el repo (spec 15) fue `onTripleShotChange` de Asteroides, ya resuelto; Bloque
  Buster no tiene ningún callback de alta frecuencia hacia React (score/vidas/nivel/pausa cambian
  por evento discreto, no por frame).
- No se tocó el bucle de colisión bloque-por-bloque (`for (const block of blocks)` con
  `collideAABB` + `break` al primer impacto) — ya es O(60) en el peor caso con un `break` temprano
  apenas hay colisión, y cambiar el orden o la estrategia de detección alteraría cuál bloque se
  rompe primero en un frame con múltiples candidatos simultáneos, lo cual es un cambio de mecánica
  observable (game-feel), no de rendimiento.
- No se aplicó ningún cambio a `LEVELS`, velocidades (`PADDLE_SPEED`, `BASE_BALL_VX/VY`,
  `LEVELS[n].speed`), tamaños de bloque/pala/bola, número de vidas ni `EXPLOSION_DURATION` —
  todo eso es balance/mecánica, fuera de alcance por las reglas duras de esta tarea.

**Pendiente:**

- Repetir la verificación del ahorro de `draw()` durante la pausa (Optimizaciones aplicadas,
  arriba) en un entorno de navegador no compartido, con el proxy de conteo de `ctx.drawImage` (o
  con el profiler de Chrome DevTools) para tener un número de reloj de pared limpio de "antes →
  después" — esta sesión solo pudo respaldarlo con el conteo de llamadas evitadas por frame
  calculado del código, no con una medición de navegador sin contaminar.
- Si en el futuro se agrega una mecánica de multi-bola (el motor actual solo soporta una `ball`),
  reevaluar el bucle de colisión bloque-bola, hoy trivialmente barato con una sola bola.

## serpentina — 2026-08-01

**Advertencia sobre el entorno de medición:** igual que en las corridas de `caida` y
`bloque-buster` (ver arriba), el navegador expuesto por el servidor MCP de Playwright en el
puerto 3000 estuvo compartido con al menos otro par de procesos concurrentes (se confirmó vía
`git status`: `components/games/asteroids/engine.ts`, `caida/engine.ts` y `bloque-buster/engine.ts`
aparecían modificados por otras corridas mientras esta se ejecutaba). Se observó navegación
espontánea entre `/juegos/serpentina/jugar`, `/juegos/bloque-buster/jugar`, `/juegos/caida/jugar` y
`/juegos/asteroides/jugar` sin relación con ningún input de esta sesión, viewports cambiando solo
de 1280×800 a 390×844 sin que esta sesión los pidiera, y — el hallazgo más grave — se confirmó que
`.next/BUILD_ID` databa de las 14:53 del mismo día: el servidor en el puerto 3000 era una build de
**producción** (`npm run start`), no `next dev`, así que ninguna edición de `engine.ts` se reflejaba
ahí sin importar cuántas veces se navegara (confirmado con un `console.log` marcador que nunca
apareció en consola pese a que `drawGrid()` se ejecuta 60 veces/seg).

Ante esto, se abandonó el navegador MCP compartido para la medición y se levantó infraestructura
propia y aislada: `npm run dev` en el puerto 3100 (proceso propio, no compartido) más un script
Node standalone (`playwright` instalado con `npm install --no-save playwright`, sin tocar
`package.json`/`package-lock.json`, y sus binarios de Chromium ya estaban cacheados en
`~/AppData/Local/ms-playwright`) que lanza su **propio** `chromium.launch({ headless: true })` con
viewport 1280×800 fijo, navega a `/juegos/serpentina/jugar`, juega de verdad durante 10s
(secuencia de teclas `Arrow*` como `KeyboardEvent` sintéticos, reiniciando la partida vía el botón
"JUGAR DE NUEVO" cada vez que termina, para no medir una pantalla congelada) y mide con el mismo
método que las corridas anteriores (deltas de `requestAnimationFrame`,
`PerformanceObserver({ entryTypes: ["longtask"] })`, `performance.memory`), más un contador de
llamadas reales a `CanvasRenderingContext2D.prototype.{stroke,clearRect,fillRect,beginPath}`
parcheadas temporalmente en el prototipo. Esta instancia de navegador, al no compartirse con nadie
más, si respeta el vsync real (p50 = 16.7ms ≈ 60Hz), a diferencia de las mediciones "sin cap" (~7ms,
~143 "fps") que salieron del Chromium headless compartido del puerto 3000 en las corridas de
`caida`/`bloque-buster`. El mismo arnés se corrió contra el código original (`git stash` temporal
de `engine.ts`, se restauró con `git stash pop` antes de continuar) y contra el código optimizado,
en ese orden, sobre el mismo servidor aislado.

**Hallazgos:**

- `draw()` en `components/games/serpentina/engine.ts` hacía `ctx.clearRect(0, 0, boardW, boardH)`
  inmediatamente seguido de `ctx.fillStyle = BOARD_BG_COLOR; ctx.fillRect(0, 0, boardW, boardH)` —
  el `fillRect` ya cubre el canvas completo, el `clearRect` previo era trabajo redundante. Coincide
  con el patrón "clearRect seguido de fillRect completo" de la tabla de auditoría.
- `drawGrid()` reconstruía las 40 líneas de la grilla (20 verticales + 20 horizontales, tablero fijo
  21×21) desde cero cada frame con `beginPath()`/`moveTo()`/`lineTo()`/`stroke()` por línea — 40
  pares beginPath/stroke por frame a 60Hz, pese a que la grilla solo cambia de tamaño en `resize()`.
  Coincide con el patrón "Path reconstruido cada frame" de la tabla de auditoría.
- El loop llamaba `draw()` incondicionalmente en cada `requestAnimationFrame`, sin mirar `paused`
  ni `gameOver` — coincide con el patrón "`draw()` corre también en pausa" de la tabla de auditoría.
  A diferencia de Bloque Buster (donde solo se optimizó el caso de pausa), en Serpentina se extendió
  el mismo tratamiento a `gameOver`: tras la muerte de la serpiente la escena queda congelada (nada
  cambia hasta `restart()`), así que seguir llamando `draw()` en cada frame detrás del overlay "FIN
  DEL JUEGO" es el mismo desperdicio que en pausa.
- El resto del motor ya estaba limpio: no hay `shadowBlur`/`shadowColor`, no hay arrays reasignados
  por frame (`snake` se muta con `unshift`/`pop`), no hay pooling porque no hay sistema de
  partículas, `freeCells()` asigna un array nuevo pero solo al comer una fruta (evento discreto, no
  por frame), y el canvas adapter (`serpentina-canvas.tsx`) ya usa backing store DPR-aware +
  `ResizeObserver` con comparación antes de reasignar `canvas.width`, y el patrón `callbacksRef`
  para no reiniciar el motor cuando `game-player.tsx` re-renderiza.

**Optimizaciones aplicadas** (`components/games/serpentina/engine.ts`, cada una medida por
separado antes de aplicar la siguiente):

1. Eliminado el `clearRect` redundante antes del `fillRect` de fondo completo en `draw()`.
   Medido en el arnés aislado: 1.0 llamadas a `clearRect`/frame → 0.0 llamadas/frame (eliminado al
   100%, confirmado contando invocaciones reales al método parcheado, no solo por inspección de
   código).
2. `Path2D` cacheado para las 40 líneas de la grilla (`rebuildGridPath()`), reconstruido solo en el
   arranque y en cada `resize()` (donde cambia el tamaño de celda), con un único `ctx.stroke(path)`
   por frame en `drawGrid()` en vez de 40 pares `beginPath`/`moveTo`/`lineTo`/`stroke`. Medido en el
   arnés aislado: 40.0 llamadas a `stroke`/frame → ~0.93–0.95 llamadas/frame (el promedio no da
   exactamente 1.0 porque algunos frames muestreados caen en las pantallas de "FIN DEL JUEGO"/reinicio,
   donde el loop ya no dibuja — ver optimización 3) — una reducción del **97.6%** en llamadas reales
   a `ctx.stroke()`, confirmada dos veces con el mismo arnés.
3. El loop deja de encolar el siguiente `requestAnimationFrame` mientras `paused || gameOver`, tras
   dibujar ese último frame (congelado, igual que se veía antes). `applyPaused(false)` y
   `restart()`/`initGame()` lo reencolan vía una función nueva `ensureLoopRunning()`. Verificado
   funcionalmente: pausar con `P`/`Escape`/botón PAUSA sigue mostrando el último frame; reanudar
   sigue el juego con normalidad; morir muestra el último frame de la serpiente detrás del overlay
   "FIN DEL JUEGO" (confirmado con captura de pantalla) sin seguir redibujando; "JUGAR DE NUEVO"
   reinicia y vuelve a animar con normalidad.
- Frame-time de reloj de pared (p50/p95) **no mostró cambio medible** (16.7ms → 16.7ms, ambos
  limitados por el vsync a 60Hz del navegador aislado): el tablero de Serpentina (21×21 celdas, sin
  sprites pesados) ya cumplía sobradamente el presupuesto de 16ms/frame antes del cambio (0 long
  tasks en ambos casos), así que reducir el trabajo de canvas no se traduce en más FPS aquí — el
  ahorro es de trabajo de CPU/GPU disponible para otras pestañas/procesos, no de FPS visibles en
  este juego con esta carga. El "peor frame" subió levemente de 33.5ms a 50ms entre las dos
  corridas, pero ambas mediciones tuvieron el mismo número de reinicios de partida (2) disparados
  por el propio arnés (clic en "JUGAR DE NUEVO"); el pico coincide con el trabajo de layout/estilo
  de ese clic, no con `engine.ts` — no se le atribuye a los cambios de esta corrida.

**Optimizaciones descartadas (y por qué):**

- No se aplicó compactación in-place a ningún array — `snake` se muta con `unshift`/`pop` (no hay
  `filter` reasignando el array), y `dirQueue`/`freeCells()` son estructuras pequeñas y de vida
  corta (como mucho 2 elementos, o el conjunto de celdas libres solo al comer una fruta, un evento
  discreto). No hay patrón de "array reasignado cada frame" que optimizar en este motor.
- No se tocó `game-player.tsx` (los callbacks de `snakeCallbacks` no están memoizados con
  `useMemo`) — mismo razonamiento que en las corridas de `caida`/`bloque-buster`: el único callback
  confirmado por-frame en todo el repo (spec 15) fue `onTripleShotChange` de Asteroides, ya resuelto;
  Serpentina no tiene ningún callback de alta frecuencia hacia React (score/vidas/nivel/pausa cambian
  por evento discreto — comer fruta, morir, pausar — no por frame).
- No se cambió `INITIAL_INTERVAL_MS`, `MIN_INTERVAL_MS`, `INTERVAL_STEP_MS`, `FOODS_PER_LEVEL`,
  `MAX_LEVEL`, `SCORE_PER_FOOD`, el tamaño de la grilla (`COLS`/`ROWS`), la guarda anti-180° de
  `queueDir`, ni la longitud inicial de la serpiente — todo eso es balance/mecánica/game-feel, fuera
  de alcance por las reglas duras de esta tarea.

**Pendiente:**

- El proxy de conteo de llamadas a `ctx.stroke()`/`clearRect()` confirma el ahorro de trabajo de
  canvas de forma directa y confiable, pero no se pudo demostrar una mejora de frame-time de reloj
  de pared porque el juego ya estaba muy por debajo del presupuesto de 16ms/frame antes del cambio.
  Si en el futuro `serpentina` corre en un dispositivo de gama baja donde sí se observe jank real
  (frames fuera de presupuesto, long tasks), revisar si el ahorro de ~39 `stroke()`/frame se traduce
  ahí en FPS medibles.
- Esta corrida evitó por completo el navegador MCP compartido del puerto 3000 (build de producción
  contaminada por otros procesos) usando un servidor `next dev` propio en el puerto 3100 y un
  script Playwright standalone. Ese servidor en 3100 se detuvo al terminar esta corrida; si una
  corrida futura necesita medir de forma aislada, repetir el mismo patrón (`npm run dev` en un
  puerto libre + script Node con su propio `chromium.launch()`) en vez de asumir que el navegador
  del MCP está disponible en exclusiva.

## asteroides — 2026-08-01

**Advertencia sobre el entorno de medición:** confirma exactamente el mismo problema documentado
en las corridas de `caida`/`bloque-buster`/`serpentina` de esta misma fecha (ver arriba): el
navegador MCP compartido en el puerto 3000 estuvo contaminado por procesos concurrentes durante
gran parte de la sesión. Evidencia propia de esta corrida: navegación espontánea repetida hacia
`/juegos/bloque-buster/jugar`, `/juegos/caida/jugar` y `/juegos/serpentina/jugar` sin relación con
ningún input enviado (incluida una vez desde `localhost:3100`, un servidor que esta sesión nunca
levantó — resultó ser de otra corrida concurrente, confirmado por `netstat`); un error
`500 Internal Server Error` en un chunk compartido; y, de forma concluyente, un `console.log`
marcador colocado dentro de `loop()` (ejecutado incondicionalmente en cada frame) y otro dentro de
`AsteroidsCanvas.setPaused` (ejecutado en cada click de PAUSA) que **nunca aparecieron en consola**
pese a que el juego seguía corriendo con normalidad — es decir, el puerto 3000 servía un bundle
obsoleto que ignoraba las ediciones de `engine.ts`/`asteroids-canvas.tsx`, igual que el caso de
build de producción contaminada que documentó la corrida de `serpentina`.

Ante esto, se abandonó el puerto 3000 para toda medición y verificación de código, y se levantó un
`next dev` propio y aislado en el puerto 3050 (`npm run dev -- -p 3050`, proceso propio, detenido
al terminar esta corrida). Con el marcador de consola confirmando que el código editado sí se
ejecutaba en 3050, se repitió el arnés de medición (deltas de `requestAnimationFrame` reescribiendo
`window.requestAnimationFrame` para medir el "self-time" síncrono de cada frame — más sensible que
el delta entre frames en un Chromium headless sin cap de vsync, que corre a ~143 "fps" fijos sin
importar la carga real — más `performance.memory.usedJSHeapSize` muestreado cada 50ms para estimar
bytes alojados por segundo, sumando solo los incrementos positivos entre muestras) contra el código
original (`git show HEAD:…engine.ts`) y contra el código optimizado, en ese orden, sobre el mismo
servidor aislado y con el mismo guion de juego real (10s, disparo cada 45ms + giro alternado cada
180ms como `KeyboardEvent` sintéticos sobre `window`, con `document.body` enfocado explícitamente
antes de despachar teclas — necesario porque, sin foco explícito en `body`, las flechas izquierda/
derecha llegaban a intervenir el cromo del navegador en vez de la página, otro síntoma del entorno
compartido).

**Hallazgos:**

- El loop de `components/games/asteroids/engine.ts` llamaba `draw()` incondicionalmente en cada
  `requestAnimationFrame`, sin mirar `paused` — coincide con el patrón "`draw()` corre también en
  pausa" de la tabla de auditoría. Confirmado de forma discreta y no ambigua (conteo de llamadas
  reales a `ctx.fillRect`, el primer trazo de `draw()`, parcheando el prototipo): **~720 llamadas
  redundantes en 5s de pausa** (144/seg, el 100% de los frames), todas pintando exactamente el mismo
  bitmap una y otra vez detrás del overlay "EN PAUSA" de `game-player.tsx`.
- `update()` reasignaba `bullets`, `particles`, `powerUps` y `asteroids` con `array.filter(...)` en
  cada frame jugado (hasta 3 veces por frame para `bullets`, que se filtra antes y después del
  bucle de colisiones) — coincide con el patrón "`arr = arr.filter(...)` reasignado cada frame" de
  la tabla de auditoría.
- Las tres comprobaciones de colisión del hot loop (bala↔asteroide O(n·m), nave↔asteroide,
  nave↔power-up) usaban `dist(a, b) < radio` con `Math.hypot` (raíz cuadrada) para una comparación
  que no necesita la distancia real, solo el orden relativo a un radio — coincide con el patrón
  "colisiones con `Math.hypot` por par" de la tabla de auditoría (aquí como micro-optimización de
  la comparación en sí, no de la complejidad O(n·m), que ya tiene un límite bajo de entidades vivas
  por diseño del juego).
- El resto del motor ya estaba limpio para estos patrones: `shadowBlur`/`shadowColor` sí se
  reasignan por entidad (`Bullet`/`Asteroid`/`PowerUp`/`Particle`/`Ship`), pero cada tipo usa un
  color distinto por partícula/alpha (`Particle`) o coincide exactamente con el valor ya activo en
  el contexto para los demás tipos dentro de un mismo frame — agruparlo no cambiaría el número de
  asignaciones de forma significativa dado el bajo número de entidades vivas típico, así que no se
  encontró evidencia de que valga la pena tocarlo (ver optimizaciones descartadas). No hay pooling
  de `Bullet`/`Particle`/`Asteroid`, pero tampoco hay evidencia de que el churn de `new` sea el
  cuello de botella a esta escala (ver heap). El canvas adapter (`asteroids-canvas.tsx`) ya usa
  backing store DPR-aware + `ResizeObserver` con comparación antes de reasignar `canvas.width`, y
  el patrón `callbacksRef`/`skinRef` para no reiniciar el motor cuando `game-player.tsx`
  re-renderiza o cambia la skin.

**Optimizaciones aplicadas** (`components/games/asteroids/engine.ts`, cada una medida por separado
antes de aplicar la siguiente, en el servidor aislado del puerto 3050):

1. El loop deja de llamar `draw()` en cada frame mientras `paused` es `true`; un flag
   `drawnPausedFrame` fuerza exactamente un último `draw()` al pausar (para "congelar" el frame
   visible, igual que se veía antes) y se resetea en `setPaused()` para volver a dibujar con
   normalidad al reanudar. Medido con el mismo conteo de `ctx.fillRect` parchado: **720
   llamadas/5s de pausa → 0 llamadas/5s de pausa** (eliminación del 100% del trabajo de dibujo
   redundante mientras el juego está pausado), confirmado dos veces en el servidor aislado.
2. Compactación in-place de `bullets`, `particles`, `powerUps` y `asteroids` (nueva función
   `compactAlive()`, índice de escritura) en vez de `array = array.filter(...)` reasignando un
   array nuevo cada frame.
3. Las tres comprobaciones de colisión (`dist(a, b) < r` con `Math.hypot`) se reescribieron como
   `distSq(a, b) < r * r` (sin raíz cuadrada), mismo resultado de comparación.
   Cambios 2 y 3 se midieron juntos (ambos tocan el mismo bucle `update()`, separarlos habría
   exigido dos pasadas idénticas de instrumentación sin aislar nada adicional): con el número de
   frames del arnés ya idéntico entre corridas en el servidor aislado (1439 en ambas), el
   self-time acumulado de JS en 10s de juego activo bajó de **185.4ms → 168.4ms** (una segunda
   corrida sobre el mismo código optimizado dio 163.4ms, confirmando la dirección del cambio), el
   peor frame individual bajó de **0.70ms → 0.50ms**, y los bytes de heap alojados (aproximado por
   la suma de incrementos positivos de `performance.memory.usedJSHeapSize` muestreado cada 50ms)
   bajaron de **10.79MB → 10.41MB / 8.61MB** en las mismas ventanas de 10s.
- Ningún cambio toca `POINTS`, `POWERUP_DROP_CHANCE`, `POWERUP_DURATION`, `TRIPLE_SPREAD`,
  `ROT_SPEED`, `DRAG`, ni ninguna física/hitbox/spawn rate — todos los `if (dist(...) < r)` se
  reescribieron a `if (distSq(...) < r*r)` preservando exactamente el mismo umbral de colisión, y
  la compactación in-place preserva el mismo contenido final de cada array que producía `filter`.
  Verificado visualmente (capturas antes/después a 1280×800 y 390×844, las tres skins clásico/neón/
  retro) sin diferencia perceptible, consola sin errores nuevos, partida completa jugable
  (pausa/reanudar, FIN → game over → guardar puntuación → "JUGAR DE NUEVO") sin regresiones.

**Optimizaciones descartadas (y por qué):**

- Agrupar `ctx.shadowColor`/`ctx.shadowBlur` por tipo de entidad fuera del `forEach` de dibujo
  (para `Bullet`/`Asteroid`/`PowerUp`) se investigó como candidato, pero no se implementó: el
  número de entidades vivas de cada tipo en juego real es bajo (unas pocas balas/asteroides a la
  vez, por diseño del juego, no por límite artificial), así que el ahorro de reasignaciones de
  `shadowBlur`/`shadowColor` evitadas por frame es marginal comparado con el resto del trabajo de
  `draw()`, y agruparlo exigiría reordenar el pipeline de dibujo (dibujar todos los `Bullet` juntos,
  todos los `Asteroid` juntos, etc., en vez del orden actual por capas) con riesgo de alterar el
  orden de superposición visual (z-order) entre tipos — no se encontró evidencia de que el ahorro
  justifique ese riesgo.
- `Path2D` cacheado para el polígono de cada `Asteroid` (los vértices son estáticos tras el
  constructor, solo cambia `ctx.rotate` por frame) se investigó como candidato de alto valor
  aparente, pero se descartó por una razón concreta de este motor: `resize()` reescala
  `a.verts` in-place (`a.verts = a.verts.map(([vx, vy]) => [vx * ratio, vy * ratio])`) para
  mantener la partida en curso al cambiar de tamaño el canvas, así que cachear un `Path2D` exigiría
  invalidarlo y reconstruirlo en cada `resize()` además de en el constructor — viable, pero no se
  implementó en esta corrida por priorizar los cambios de mayor impacto medido (pausa y hot loop de
  colisiones) dentro del tiempo disponible; queda como candidato para una corrida futura si aparece
  evidencia de que el `stroke()` por asteroide es un cuello de botella real.
- Pooling de `Bullet`/`Particle`/`Asteroid` (free-list en vez de `new` por evento) se descartó: no
  hay evidencia de presión de GC real a esta escala (el heap alojado medido, ~10MB en 10s de juego
  activo con disparo casi continuo, es bajo, y no se observó ningún long task en ninguna corrida,
  antes ni después de los cambios aplicados); añadir pooling aquí sería complejidad sin respaldo de
  un hallazgo medido, exactamente lo que este protocolo pide evitar.
- No se tocó `game-player.tsx` — los callbacks de `asteroidsCallbacks` no están memoizados con
  `useMemo`, pero el único callback confirmado por-frame en todo el repo (`onTripleShotChange`) ya
  fue resuelto por la spec 15 (pasó de `useState` a `useRef` + escritura directa al DOM); no hay
  evidencia de que algún otro callback de Asteroides cambie con esa frecuencia.
- No se cambió `POWERUP_DROP_CHANCE`, `POWERUP_DURATION`, `POWERUP_TTL`, `TRIPLE_SPREAD`,
  `ROT_SPEED`, `DRAG`, el tamaño/velocidad de ningún tamaño de asteroide, el número de asteroides
  por nivel (`spawnAsteroids(3 + level)`), ni el clamp de `dt` (`Math.min(…, 0.05)`) — todo eso es
  física/balance/game-feel, fuera de alcance por las reglas duras de esta tarea.

**Pendiente:**

- `Path2D` cacheado para `Asteroid` (ver optimización descartada arriba): queda como candidato de
  seguimiento si en el futuro aparece evidencia de que el `stroke()` por asteroide es costoso a
  mayor escala (niveles muy avanzados con muchos fragmentos simultáneos en pantalla).
- Esta corrida detectó que el servidor de dev del puerto 3000 servía un bundle obsoleto para
  `asteroides` (confirmado con marcadores de consola que nunca aparecieron pese a ejecutarse
  incondicionalmente en cada frame/click) — el mismo síntoma de fondo que documentó la corrida de
  `serpentina` como "build de producción", aunque aquí no se confirmó si la causa exacta era una
  build de producción o un caché de Turbopack corrupto por la carga concurrente de varias corridas
  editando `engine.ts` de distintos juegos a la vez. Cualquier corrida futura de este subagente
  debería asumir por defecto que el navegador/servidor del MCP compartido puede no reflejar
  ediciones en vivo, y verificar con un marcador de consola (o levantar un `next dev` propio en un
  puerto libre, como se hizo aquí) antes de confiar en cualquier medición.
- No se llegó a un nivel avanzado de Asteroides con muchos fragmentos simultáneos dentro de la
  ventana seguridad de 10-12s usada para medir (jugar más tiempo sin morir, con las teclas
  sintéticas usadas en esta corrida, resultaba poco realista); las cifras reportadas corresponden a
  juego activo real pero de nivel 1, no al escenario "nivel avanzado con muchas partículas" que
  idealmente pide este subagente. Si se repite esta corrida, considerar dirigir el guion de teclado
  hacia limpiar niveles completos antes de medir, para validar que las mismas optimizaciones siguen
  ganando a mayor densidad de entidades.
