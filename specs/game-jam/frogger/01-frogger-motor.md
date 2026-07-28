# SPEC — Frogger jugable (motor)

> **Estado:** Borrador
> **Depende de:** [05-supabase-conexion-base](../../05-supabase-conexion-base.md), [06-asteroids-jugable](../../06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](../../07-leaderboard-global-tabla-juegos.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes)
> **Fecha:** 2026-07-27
> **Tema de origen:** Frogger-like — cruce de carriles de tráfico y troncos flotantes en un río, contra reloj, hasta llegar a refugios.
> **Objetivo:** Diseñar desde cero el motor de Frogger para `/juegos/anfibio/jugar`, integrado con el HUD y leaderboard existentes.

## Alcance

**Incluye:**

- **Motor de Frogger diseñado desde cero**, encapsulado como factory `createAnfibioEngine(canvas, callbacks)` sin variables globales de módulo — todo el estado de partida (`player`, `refuges`, `vehicles`, `logs`, `score`, `lives`, `round`, `timeRemainingMs`, `paused`, `gameOver`) vive en el closure. Sin `document.getElementById` ni listeners fuera de su propio ciclo de vida.
- **Espacio lógico fijo** de `BASE_W = 450` × `BASE_H = 650` (aspecto **9:13**, orientación **vertical/portrait**), independiente del tamaño en píxeles del canvas renderizado. Toda la física y las colisiones se calculan en este espacio lógico; `resize(width, height)` solo recalcula un único `scaleFactor = renderedWidth / BASE_W` (idéntico en ambos ejes porque el aspecto es fijo) y lo aplica en el paso de dibujo — nunca reescribe posiciones lógicas.
- **Grilla de carriles**: `CELL = 50` px lógicos, `COLS = 9`, `ROWS = 13`. Filas indexadas de arriba (0) hacia abajo (12):
  - **Fila 0 — meta**: 9 columnas, de las cuales **5 son refugios** (`REFUGE_COLS = [0, 2, 4, 6, 8]`) y las 4 columnas impares intermedias son huecos de agua sin refugio (pisarlas equivale a caer al agua).
  - **Filas 1–5 — río**: 5 carriles con troncos/plataformas flotantes en movimiento horizontal continuo.
  - **Fila 6 — mediana**: franja de césped segura, sin peligros, separa río de tráfico.
  - **Filas 7–11 — tráfico**: 5 carriles con vehículos en movimiento horizontal continuo.
  - **Fila 12 — salida**: franja segura donde reaparece el jugador tras cada vida/intento.
- **Jugador**: posición lógica en píxeles `(x, y)`, siempre alineada a la grilla salvo mientras es arrastrado por un tronco (ver más abajo). Arranca en `col = 4` (centro), `row = 12`, mirando hacia arriba.
- **Movimiento por salto discreto, no por tick continuo**: cada pulsación de tecla de dirección (flechas o `WASD`) mueve al jugador exactamente **una celda** (`CELL` px) en esa dirección, si el destino está dentro de `[0, COLS-1] × [0, ROWS-1]`; fuera de rango el movimiento se ignora sin penalización. Cada salto válido:
  - Dispara un **cooldown de entrada `MOVE_LOCK_MS = 120`**: hasta que expire, nuevas pulsaciones se ignoran (evita saltos a velocidad sobrehumana con tecla mantenida).
  - **Ignora eventos `keydown` con `event.repeat === true`** (auto-repetición del sistema operativo), además del cooldown, como segunda barrera contra el spam de movimiento.
- **Puntuación por avance de fila**: se registra `bestRowThisLife` (arranca en 12, la fila de salida). Cada vez que el jugador alcanza una fila con índice **menor** que `bestRowThisLife` (es decir, avanza hacia la meta), se actualiza `bestRowThisLife` a esa fila y se suman `SCORE_PER_ROW = 10` puntos. Retroceder (volver a una fila ya visitada) no resta ni suma puntos — evita farmear puntos moviéndose de ida y vuelta.
- **Carriles de tráfico** (filas 7–11): cada carril tiene una velocidad base propia y una dirección alternada por paridad de carril (carriles pares avanzan a la derecha, impares a la izquierda). Los vehículos de un carril forman un **patrón procedural y determinista** (sin RNG): un número fijo de vehículos por carril (`VEHICLES_PER_LANE = 3`), espaciados uniformemente a lo largo del ancho lógico y con una fase inicial propia por carril (para que no luzcan sincronizados), avanzando en bucle mediante aritmética modular sobre el ancho total del carril (`COLS * CELL` más un margen de separación) — al salir por un borde reaparecen por el opuesto. La velocidad de cada carril escala por ronda: `speed = baseSpeed[lane] * (1 + (round - 1) * 0.12)`.
- **Carriles de río** (filas 1–5): mismo patrón procedural que el tráfico pero con troncos (`LOG_SPEED` base propio por carril, longitud de tronco variable entre 2 y 3 celdas según el carril, dirección alternada por paridad, también con desfase inicial propio). La velocidad escala por ronda: `speed = baseLogSpeed[lane] * (1 + (round - 1) * 0.10)`.
- **Colisión en carril de tráfico**: si el rectángulo del jugador (`CELL × CELL` en su posición actual) solapa (AABB) el rectángulo de cualquier vehículo del carril en el frame actual → **fin de intento** (pierde una vida).
- **Física de río**: al entrar el jugador en una fila de río (por salto o ya estando en ella), en cada frame se comprueba si su rectángulo solapa el de algún tronco de ese carril:
  - Si solapa un tronco, el jugador **es arrastrado**: su coordenada `x` lógica se desplaza continuamente por la velocidad del tronco (`x += logVelocity * dt`), fuera del sistema de saltos discretos — el jugador puede "flotar" entre columnas mientras está sobre un tronco, y su columna lógica para dibujo/HUD se deriva de `round(x / CELL)`.
  - Si no solapa ningún tronco en ese carril → **el jugador se ahoga**, fin de intento (pierde una vida).
  - Si el arrastre lleva la posición `x` fuera de `[0, COLS * CELL - CELL]` (el jugador es empujado fuera del canvas por el tronco) → fin de intento (pierde una vida), igual que ahogarse.
- **Filas de mediana (6) y salida (12)**: siempre seguras, sin colisiones ni arrastre.
- **Refugios y meta (fila 0)**: al saltar el jugador a la fila 0,
  - si su columna está en `REFUGE_COLS` y ese refugio **no** está ocupado todavía: se marca el refugio como ocupado, se suman `SCORE_PER_REFUGE = 50` puntos más un **bono de tiempo** `SCORE_TIME_BONUS_PER_SEC = 20 × floor(timeRemainingMs / 1000)`, y el jugador vuelve instantáneamente a la posición de salida (`col = 4, row = 12`), reiniciando `bestRowThisLife = 12` y el temporizador del intento a `TIME_LIMIT_MS` vigente para la ronda.
  - si la columna no está en `REFUGE_COLS`, o el refugio de esa columna ya estaba ocupado: **fin de intento** (pierde una vida), igual que caer al agua.
  - cuando los **5 refugios** quedan ocupados: se suma `ROUND_COMPLETE_BONUS = 200`, `round` se incrementa en 1 (dispara `onLevelChange`), los 5 refugios se vacían, el jugador vuelve a la posición de salida y `TIME_LIMIT_MS` se recalcula para la nueva ronda (ver más abajo).
- **Temporizador por intento**: `TIME_LIMIT_MS` inicial de ronda 1 es `TIME_LIMIT_BASE = 30000` ms, reducido por ronda: `TIME_LIMIT_MS = max(15000, 30000 - (round - 1) * 2000)`. Cuenta regresiva cada frame mientras `!paused && !gameOver`; llegar a `0` cuenta como **fin de intento** (pierde una vida), exactamente igual que ser atropellado o ahogarse. Se reinicia a `TIME_LIMIT_MS` vigente cada vez que el jugador pierde una vida o alcanza un refugio.
- **Vidas**: `LIVES_START = 3`. Cada fin de intento (atropello, ahogo, caída al vacío, refugio inválido/ocupado, o tiempo agotado) resta 1 vida, dispara `onLivesChange`, y repone al jugador en la posición de salida con `bestRowThisLife` y el temporizador reiniciados — **sin** tocar `score` ni el estado de los refugios ya ocupados en la ronda actual. Al llegar a `0` vidas: `gameOver = true`, dispara `onGameOver(score)`.
- **Input: solo teclado** — flechas `←↑→↓` y `WASD` para saltar; `P`/`Escape` alternan pausa (sincronizado con el botón de React vía `onPauseChange`, igual que Caída, Bloque Buster y Serpentina). Sin mouse ni controles táctiles.
- **El motor no dibuja HUD ni overlays** (nada de score/vidas/ronda/tiempo/"GAME OVER"/"PAUSA" pintado en el canvas): solo la escena — césped de salida/mediana/meta, carriles de tráfico con sus vehículos, carriles de río con sus troncos, refugios (ocupados vs. libres, distinguibles visualmente) y el jugador. Todo dibujado con primitivas de canvas (rectángulos, gradientes, texto mínimo si hace falta) — sin spritesheets ni audio, este agente no puede generar assets binarios.
- **Canvas responsive con aspecto fijo 9:13** (portrait): se deriva `scaleFactor` del tamaño disponible del contenedor limitando por ancho _y_ por alto (mismo patrón `fitBoard` que `caida-canvas.tsx`/`serpentina-canvas.tsx`), y todo el dibujo multiplica las coordenadas lógicas por ese único factor. `resize()` nunca recalcula lógica de juego ni colisiones, solo el `scaleFactor` y el tamaño en píxeles del `<canvas>`.

**Fuera de alcance (para futuros specs):**

- Cualquier otro juego del catálogo.
- Controles táctiles/móviles o por gestos.
- Power-ups, refugios con puntaje distinto entre sí, obstáculos adicionales en la mediana (serpientes, cocodrilos), o un segundo tipo de peligro en el río además de "sin tronco".
- Sonido o cualquier asset binario (spritesheet, música, efectos) — la escena se dibuja enteramente con primitivas de canvas.
- Autenticación real — el guardado sigue siendo anónimo vía `saveScore`.
- **Cualquier cambio a persistencia/leaderboard** (tabla `scores`, `lib/scores.ts`, sus consumidores) — ya genérico desde spec 07, esta spec no lo toca.
- `game.best` de ANFIBIO en `lib/data.ts` — se define como número mock fijo en el spec de integración, no aquí.
- Anti-cheat o rate limiting sobre `scores`.

## Modelo de datos

Esta spec **no introduce estructuras de persistencia nuevas**. Reutiliza `ScoreEntry`/`saveScore`/`getTopScores` de `lib/scores.ts` sin cambios, guardando con `gameId = "anfibio"`.

```ts
// components/games/anfibio/engine.ts — motor de Frogger, sin DOM globals, sin HUD propio
export interface AnfibioCallbacks {
  onScoreChange(score: number): void;
  onLivesChange(lives: number): void; // 3 al iniciar/reiniciar, 0 al perder la última vida
  onLevelChange(round: number): void; // ronda actual, empieza en 1
  onTimeChange(msRemaining: number): void; // cuenta regresiva del intento actual, para el HUD
  onPauseChange(paused: boolean): void; // disparado también con P/Escape
  onGameOver(finalScore: number): void;
}

export interface AnfibioHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  resize(width: number, height: number): void; // solo recalcula scaleFactor y redibuja
  destroy(): void; // cancela rAF y remueve listeners de teclado
}

export function createAnfibioEngine(
  canvas: HTMLCanvasElement,
  callbacks: AnfibioCallbacks,
): AnfibioHandle;
```

- `onTimeChange` existe porque el temporizador por intento es la mecánica central que pidió el usuario ("contra reloj"); el HUD de React necesita mostrarlo igual que muestra Puntuación/Vidas/Nivel, sin que el motor dibuje el reloj dentro del canvas.
- `onLevelChange` reporta la **ronda** (número de vueltas completas llenando los 5 refugios), reutilizando el mismo campo "Nivel" del HUD que ya usan los otros 4 juegos — no hace falta un campo nuevo en el HUD genérico.
- `onPauseChange` existe por la misma razón que en Caída, Bloque Buster y Serpentina: la pausa tiene una segunda fuente (teclas `P`/`Escape`) además del botón de React.

```tsx
// anfibio-canvas.tsx — wrapper React, canvas responsive 9:13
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

## Plan de implementación

1. **Constantes de balance.** Declarar al tope de `components/games/anfibio/engine.ts` todas las constantes nombradas de la sección Alcance (`BASE_W`, `BASE_H`, `CELL`, `COLS`, `ROWS`, `REFUGE_COLS`, `MOVE_LOCK_MS`, `SCORE_PER_ROW`, `SCORE_PER_REFUGE`, `SCORE_TIME_BONUS_PER_SEC`, `ROUND_COMPLETE_BONUS`, `TIME_LIMIT_BASE`, `LIVES_START`, `VEHICLES_PER_LANE`, velocidades base por carril de tráfico y de río, longitudes de tronco por carril). Sin uso todavía; el archivo compila aislado.
2. **Estructuras de datos del motor.** Definir en el closure de `createAnfibioEngine` el estado de partida completo: `player` (posición lógica `x`/`y`, `bestRowThisLife`), `refuges` (array de 5 booleanos), `vehicles`/`logs` (por carril: fase inicial, velocidad, longitud), `score`, `lives`, `round`, `timeRemainingMs`, `paused`, `gameOver`, `scaleFactor`. Funciones puras de posicionamiento: `laneRectAt(time)` para vehículos/troncos vía aritmética modular determinista (sin RNG), sin efectos secundarios.
3. **Reglas de colisión y condición de fin de intento.** Implementar la detección AABB jugador-vehículo, la comprobación de tronco bajo el jugador (arrastre continuo o ahogo), la caída fuera de límites por arrastre, la validación de refugio (ocupado/columna inválida) y el agotamiento del temporizador — todas convergiendo en una única función interna `loseLife()` que resetea posición/temporizador, decrementa vidas y dispara `onGameOver` si llega a 0.
4. **Dibujo de la escena.** Implementar el render en el `scaleFactor` vigente: fondo por franjas (salida, tráfico, mediana, río, meta), vehículos y troncos como rectángulos con color por carril, refugios libres vs. ocupados visualmente distintos, y el jugador como una forma simple (triángulo o rombo) orientada hacia arriba. Sin HUD ni overlays.
5. **Loop, temporizador y listener de teclado.** `requestAnimationFrame` con `dt` medido entre frames para avanzar vehículos/troncos y descontar `timeRemainingMs` (pausable), y el listener de `keydown` (flechas/`WASD` para saltar, `P`/`Escape` para pausa) con el filtro de `event.repeat` y el cooldown `MOVE_LOCK_MS`, añadido y removido en el mismo scope que `destroy()`.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] El jugador arranca en el centro de la fila de salida (fila 12, columna 4) y cada pulsación de flecha/`WASD` lo mueve exactamente una celda, sin permitir saltos dobles al mantener la tecla presionada ni al recibir `keydown` con `repeat === true`.
- [ ] Cruzar un carril de tráfico con un vehículo en la celda del jugador termina el intento (pierde una vida) y lo repone en la salida.
- [ ] Saltar a un carril de río sin caer sobre un tronco termina el intento (ahogo); saltar sobre un tronco arrastra al jugador con la velocidad del tronco hasta que salte de nuevo, cambia de tronco, o es empujado fuera de los límites (lo que también termina el intento).
- [ ] Avanzar a una fila nunca antes alcanzada en el intento actual suma `10` puntos por fila; retroceder no resta ni vuelve a sumar.
- [ ] Alcanzar un refugio libre en la fila de meta suma `50` puntos más el bono de tiempo restante, marca ese refugio como ocupado, y repone al jugador en la salida con el temporizador reiniciado; alcanzar un refugio ya ocupado o un hueco de agua en la fila de meta termina el intento.
- [ ] Ocupar los 5 refugios suma el bono de ronda, avanza a la siguiente ronda (`onLevelChange`), vacía los refugios y acelera vehículos/troncos de forma perceptible.
- [ ] El temporizador del intento cuenta regresivamente y, al llegar a 0, termina el intento igual que un choque o un ahogo; se reinicia al vigente de la ronda tras cada pérdida de vida o refugio alcanzado.
- [ ] Perder las 3 vidas termina la partida (`onGameOver`) y abre el modal de fin.
- [ ] El HUD de React (Puntuación/Vidas/Nivel/Tiempo) refleja el motor en tiempo real, sin ningún HUD ni overlay dibujado dentro del canvas.
- [ ] "PAUSA"/"REANUDAR" pausa y reanuda exactamente donde quedó (incluyendo el avance de vehículos/troncos y el temporizador); `P` y `Escape` también, y el botón de React refleja ese cambio.
- [ ] "FIN" termina la partida inmediatamente y abre el modal con el puntaje alcanzado.
- [ ] "JUGAR DE NUEVO" reinicia todo (score 0, ronda 1, vidas 3, refugios vacíos, jugador en la salida, temporizador de ronda 1) sin recargar.
- [ ] El canvas mantiene su aspecto 9:13 (portrait) tanto en un viewport angosto como en uno ancho y bajo, sin desalinear la grilla ni las colisiones respecto al jugador.
- [ ] Al salir de `/juegos/anfibio/jugar` no quedan `requestAnimationFrame` corriendo ni listeners de teclado activos.

## Decisiones tomadas y descartadas

- **Motor diseñado desde cero, no portado.** No existe una fuente vanilla JS de este juego en `references/started-games/`; el tema llegó como descripción libre del usuario (tráfico + río + refugios + reloj), así que esta spec inventa el motor completo siguiendo el mismo patrón de tres capas de specs 06/08/09/10.
- **Movimiento por salto discreto (una celda por pulsación), no por tick continuo como Serpentina.** Es la mecánica que define al género Frogger: el jugador decide cuándo saltar, no avanza solo. Se descartó un esquema de movimiento continuo en píxeles/frame porque diluye la lectura "carril por carril" que pidió el usuario y complica la colisión con vehículos discretos.
- **Espacio lógico fijo (`450×650`) separado del tamaño en píxeles del canvas, con un único `scaleFactor` aplicado solo al dibujar.** A diferencia de Snake/Tetris (puramente por celda, sin arrastre continuo), Anfibio tiene un sistema híbrido: saltos discretos más arrastre continuo sobre troncos. Guardar todo el estado en unidades lógicas y escalar solo en el paso de dibujo (mismo principio que el factor de escala único de Bloque Buster/Asteroids) evita que `resize()` tenga que tocar la física del arrastre.
- **Aspecto fijo 9:13 (portrait), distinto de los 4:3/1:1 ya usados por los otros juegos.** El Frogger arcade original es un gabinete vertical, y la lectura "salida abajo → meta arriba" de un cruce de carriles se siente más natural en vertical que en horizontal. Se descartó forzar 4:3 por consistencia visual con Asteroids/Bloque Buster: habría comprimido los 13 carriles en un ancho desproporcionado.
- **Patrón de vehículos/troncos procedural y determinista (sin RNG), con fase inicial y longitud propias por carril.** Simplifica la verificación manual (el patrón es reproducible) y evita el riesgo de spawns imposibles de esquivar por mala suerte del azar — el balance queda 100% en las constantes nombradas, ajustable sin tocar la lógica de colisión.
- **Puntuación por avance de fila + bono de refugio + bono de tiempo + bono de ronda, todo sumando a un único contador creciente.** Reproduce el espíritu del Frogger original (puntos por avanzar, por llegar a un refugio, por tiempo restante) sin introducir estructuras de puntuación paralelas (ej. "por vuelta"), manteniendo compatibilidad total con el leaderboard genérico de `lib/scores.ts` que espera un solo número creciente.
- **`cat: "ARCADE"`, no forzado a `VERSUS`.** `VERSUS` está vacía en el catálogo actual, pero Anfibio no tiene ninguna mecánica de enfrentamiento entre jugadores ni contra una IA competidora — forzarlo a `VERSUS` sería incoherente con la definición de esa categoría. `ARCADE` (junto a Bloque Buster y Serpentina) es el encaje honesto: reflejos + progresión de dificultad por ronda, sin resolución de piezas (`PUZZLE`) ni disparo (`SHOOTER`).
- **`color: "cyan"`, reasignado desde Bloque Buster.** Los 4 colores del catálogo (`cyan`, `magenta`, `green`, `yellow`) ya están tomados. `cyan` (hoy en Bloque Buster/ARKANOID) es un neón genérico sin atadura temática fuerte a "bloques"; reutilizarlo para el río de Anfibio es la asociación más natural (agua = frío/azul-cian) del set disponible. Se descartó `green` (hoy en Serpentina) por chocar directamente con la identidad "reptil/césped" ya establecida de Snake — un anfibio verde sobre césped verde sería redundante en el catálogo. `magenta` (Tetris) y `yellow` (Asteroides) tampoco tienen ninguna asociación temática con tráfico/río, así que `cyan` es la opción de menor fricción.

## Riesgos identificados

- **Balance sin referencia externa que ajustar tras probar**: `TIME_LIMIT_BASE = 30000 ms`, `MOVE_LOCK_MS = 120 ms`, las velocidades base de carriles y los multiplicadores por ronda (`×1.12`/`×1.10`) son una propuesta original, no una constante heredada de un juego existente. Mitigación: todas viven como constantes nombradas al tope de `engine.ts` para poder ajustarlas tras la prueba manual sin tocar la lógica de colisión.
- **Arrastre continuo sobre troncos saliéndose silenciosamente de los límites** sin disparar la condición de fin de intento (el jugador queda "flotando" fuera de cámara) es el bug más probable de esta mecánica híbrida salto-discreto/arrastre-continuo. Mitigación: la comprobación de límites tras aplicar el arrastre es parte explícita del paso 3 del plan y tiene su propio criterio de aceptación.
- **Recálculo de `resize()` no proporcional** entre ancho y alto rompería la correspondencia entre la grilla lógica y las cajas de colisión dibujadas. Mitigación: aspecto fijo 9:13 con un único `scaleFactor` derivado del lado más restrictivo (mismo patrón `fitBoard` que Caída/Serpentina), nunca dos factores independientes.
- **Patrón procedural de vehículos/troncos mal calibrado** (huecos demasiado angostos o carriles imposibles de cruzar sin esperar) generaría frustración en vez de desafío. Mitigación: `VEHICLES_PER_LANE` y las longitudes de tronco son constantes ajustables; la prueba manual del paso 5 del plan de integración debe confirmar que cada carril tiene al menos un hueco cruzable en todo momento a la velocidad base de ronda 1.
- **Limpieza de ciclo de vida**: `ResizeObserver` + `requestAnimationFrame` + listener de teclado sin remover al desmontar dejaría el loop o las teclas activos fuera de `/juegos/anfibio/jugar`. Mitigación: `destroy()` cancela todo, con criterio de aceptación explícito que lo verifica.
- **Doble disparo de "refugio ocupado" o "ronda completa" dentro del mismo frame** (ej. el jugador salta a un refugio justo cuando era el último libre) podría duplicar el bono de ronda si el orden de las comprobaciones no es estrictamente secuencial. Mitigación: marcar el refugio como ocupado de forma síncrona antes de evaluar "¿quedan refugios libres?", dentro de la misma función.
- **Next 16.2.10 es más nuevo que el conocimiento base del asistente**: ante cualquier duda sobre el patrón vigente de Client Components, consultar `node_modules/next/dist/docs/01-app/` antes de escribir el motor o el wrapper.
