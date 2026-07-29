# SPEC 12 — Mando táctil y pantalla de juego en móvil

> **Estado:** Implementado
> **Depende de:** [06-asteroids-jugable](./06-asteroids-jugable.md), [08-tetris-caida-jugable](./08-tetris-caida-jugable.md), [09-bloque-buster-jugable](./09-bloque-buster-jugable.md), [10-serpentina-jugable](./10-serpentina-jugable.md) (extiende el contrato de los 4 motores y sus adaptadores)
> **Fecha:** 2026-07-28
> **Objetivo:** Hacer jugables los 4 juegos en un dispositivo táctil añadiendo un mando virtual único (cruceta + 2 botones + START) bajo el canvas, un contrato `pressAction` en los 4 motores, y el layout móvil de `/juegos/[id]/jugar`.

## Contexto

Las specs 06, 08, 09 y 10 declaran cada una, de forma explícita, "controles táctiles/móviles" como **fuera de alcance**. El resultado es que hoy los 4 motores escuchan **solo** `window` `keydown`/`keyup` (`asteroids/engine.ts:117-118`, `caida/engine.ts:365`, `bloque-buster/engine.ts:276-277`, `serpentina/engine.ts:250`) y **ningún juego es jugable en un teléfono**: se ve, se renderiza, pero no hay forma de darle una orden.

Además, la captura del usuario en un dispositivo real (`192.168.50.34:3000`) muestra la pantalla de juego rota en vertical: el HUD se solapa consigo mismo (`INVITADO` encima de `PUNTUACIÓN`, el `SkinPicker` desbordando su caja) y el canvas queda reducido a una franja. `components/game-player.tsx` no tiene **ni una sola** clase responsive, y `app/globals.css` no tiene ninguna media query para `.crt`, `.crt-screen`, `.player-hud` ni `.hud-actions`.

Como agravante, `app/juegos/[id]/page.tsx:32` ya muestra la etiqueta `TECLADO / TÁCTIL` en la ficha de todos los juegos. Hoy es decorativa y falsa; esta spec la vuelve cierta.

## Alcance

**Incluye:**

- **Vocabulario de acciones compartido** (`components/games/gamepad/actions.ts`): un tipo `GameAction = "left" | "right" | "up" | "down" | "a" | "b"` común a los 4 juegos, más el tipo `ActionBehavior = "hold" | "tap" | "repeat" | "off"` y el mapa por juego. `pause` **no** es una `GameAction` — el botón START reutiliza el `togglePause()` que ya existe en `GamePlayer`.

- **Contrato `pressAction(action, pressed)` en los 4 motores.** En cada `engine.ts` se extrae el cuerpo del manejador de teclado a una función agnóstica del origen, el manejador de teclado pasa a delegar en ella, y el handle expone `pressAction`. **Ninguna mecánica, constante de balance ni lógica de juego cambia** — es una refactorización de la fuente del input.

- **Mando táctil único** (`components/games/gamepad/touch-gamepad.tsx`): cruceta de 4 direcciones + botones **A** y **B** + botón **START** central, idéntico para los 4 juegos. Las acciones que un juego no usa se renderizan **atenuadas e inertes**, nunca ocultas.

- **Auto-repetición para las acciones `repeat`.** El teclado tiene auto-repeat del sistema operativo; el táctil no. Sin esto, mover una pieza de Caída de un extremo al otro exigiría 9 toques. El mando implementa DAS/ARR genérico (retardo inicial 170 ms, luego 60 ms) solo para las acciones declaradas `repeat`.

- **Multitáctil real.** Pointer Events con seguimiento por `pointerId` y `setPointerCapture`, para poder rotar + impulsar + disparar a la vez en Asteroides.

- **Visibilidad solo en dispositivos táctiles, por CSS** (`@media (pointer: coarse)`), no por JS. Evita cualquier riesgo de desajuste de hidratación: el mando se renderiza siempre en el árbol y se oculta con `display: none` en punteros finos.

- **Layout móvil de `/juegos/[id]/jugar`**: HUD que no se solapa, marco CRT reducido, y reflow del mando — **vertical**: canvas arriba / mando abajo; **horizontal**: cruceta a la izquierda, canvas al centro, botones a la derecha (patrón de emulador).

- **Corrección de `devicePixelRatio`** en los 4 adaptadores de canvas. Hoy `canvas.width` se fija en píxeles CSS, así que en cualquier teléfono (DPR 2–3) el juego se ve borroso.

- **Higiene táctil**: `touch-action`, `user-select`, `-webkit-tap-highlight-color`, y un `export const viewport` explícito en `app/layout.tsx`.

**Fuera de alcance (para futuros specs):**

- **Auditoría móvil del resto de la app** (`/`, `/biblioteca`, `/juegos/[id]`, `/salon-de-la-fama`, `/acerca-de`, `/login`). Ya tienen media queries propias; su revisión será la **spec 13**, definida cuando ésta esté implementada y sepamos qué patrones reutilizar.
- Gestos (swipe para dirección, arrastre de pala). Decisión del usuario: mando de botones único para los 4 juegos.
- Vibración háptica (`navigator.vibrate`) al pulsar.
- Personalización del mando (tamaño, posición, opacidad, remapeo) y su persistencia.
- Soporte de gamepad físico (Gamepad API).
- Bloquear o forzar la orientación (`screen.orientation.lock`).
- Modo pantalla completa (Fullscreen API).
- Cualquier cambio a mecánica, balance, puntuación o persistencia. `lib/scores.ts`, la tabla `scores` y `lib/data.ts` **no se tocan**.
- Una UI que documente los controles de teclado (hoy no existe en ninguna plataforma).
- Skins del mando. `lib/skins.ts` no se toca.

## Modelo de datos

Esta spec **no introduce persistencia**. Introduce un vocabulario de acciones compartido y extiende tres contratos existentes.

```ts
// components/games/gamepad/actions.ts — vocabulario común a los 4 juegos
export type GameAction = "left" | "right" | "up" | "down" | "a" | "b";

/**
 * Cómo responde el mando a una acción mantenida:
 * - "hold":   presión continua (el motor lee estado mantenido)     ej. impulso, pala
 * - "tap":    se dispara una vez al pulsar, sin repetir            ej. rotar, disparar
 * - "repeat": una vez al pulsar y luego auto-repite (DAS/ARR)      ej. mover pieza
 * - "off":    el juego no usa esa acción → botón atenuado e inerte
 */
export type ActionBehavior = "hold" | "tap" | "repeat" | "off";

export interface ActionSpec {
  behavior: ActionBehavior;
  /** Etiqueta corta mostrada en el botón A/B (los de cruceta no llevan). */
  label?: string;
}

export type GameActionMap = Record<GameAction, ActionSpec>;

/** Mapa por `game.id`. Es la única tabla que hay que ampliar al añadir un juego. */
export const ACTION_MAPS: Record<string, GameActionMap>;

export const REPEAT_DELAY_MS = 170; // retardo antes de la primera repetición
export const REPEAT_INTERVAL_MS = 60; // cadencia de repetición
```

Mapa de acciones resultante (comportamiento derivado del código actual de cada motor):

| `game.id`       | ←        | →        | ↑      | ↓        | A             | B             |
| --------------- | -------- | -------- | ------ | -------- | ------------- | ------------- |
| `asteroides`    | `hold`   | `hold`   | `hold` | `off`    | `tap` "FUEGO" | `off`         |
| `caida`         | `repeat` | `repeat` | `tap`  | `repeat` | `tap` "GIRAR" | `tap` "CAÍDA" |
| `bloque-buster` | `hold`   | `hold`   | `off`  | `off`    | `off`         | `off`         |
| `serpentina`    | `tap`    | `tap`    | `tap`  | `tap`    | `off`         | `off`         |

```ts
// Extensión del handle de cada motor (4 archivos engine.ts).
// Se AÑADE este método; nada existente cambia de firma.
pressAction(action: GameAction, pressed: boolean): void;
```

```ts
// Extensión del handle de cada adaptador (4 archivos <slug>-canvas.tsx).
// Se añade al useImperativeHandle existente.
pressAction(action: GameAction, pressed: boolean): void;
```

```tsx
// components/games/gamepad/touch-gamepad.tsx
export default function TouchGamepad(props: {
  /** Mapa del juego activo; si el id no está en ACTION_MAPS, todo va "off". */
  map: GameActionMap;
  /** Enrutado por GamePlayer al ref del canvas activo. */
  onAction: (action: GameAction, pressed: boolean) => void;
  /** START. Reutiliza el togglePause() existente de GamePlayer. */
  onTogglePause: () => void;
  paused: boolean;
  /** true mientras el modal de fin está abierto → mando inerte. */
  disabled: boolean;
}): React.JSX.Element;
```

## Plan de implementación

Cada paso deja el sistema funcional y verificable por separado.

1. **Vocabulario de acciones.** Crear `components/games/gamepad/actions.ts` con `GameAction`, `ActionBehavior`, `ActionSpec`, `GameActionMap`, `ACTION_MAPS` (las 4 entradas de la tabla de arriba) y las dos constantes de repetición. Archivo aislado, sin consumidores todavía. Nada cambia en la app.

2. **`pressAction` en los 4 motores.** Refactorización mecánica, un motor a la vez, sin tocar mecánica ni balance:
   - **`asteroids/engine.ts`** (`:105-123`): el estado ya es `keys`/`justPressed` indexado por `e.code`. Añadir un mapa `GameAction → code` (`left→ArrowLeft`, `right→ArrowRight`, `up→ArrowUp`, `a→Space`) y una función `applyPress(code, pressed)` con la lógica hoy inline en `onKeyDown`/`onKeyUp` (incluido el `if (!keys[code]) justPressed[code] = true`). `onKeyDown`/`onKeyUp` delegan; `pressAction` traduce y delega.
   - **`bloque-buster/engine.ts`** (`:261-277`): idéntico, pero indexado por `e.key` y con solo `ArrowLeft`/`ArrowRight` en `keys`.
   - **`caida/engine.ts`** (`:337-364`): extraer el `switch (e.code)` a `applyAction(action: GameAction)` con las mismas 5 ramas (`left`/`right` mover, `down` → `softDrop()`, `up` → `tryRotate()`, `b` → `hardDrop()`; `a` también → `tryRotate()`, igual que `KeyX` hoy). `onKeyDown` traduce `e.code → GameAction` y delega, conservando su `preventDefault` y su rama `KeyP`. `pressAction` ignora `pressed === false` (acciones discretas).
   - **`serpentina/engine.ts`** (`:234-249`): extraer el cuerpo posterior a `keyToDir` a `queueDir(dir)` — incluida la guarda anti-180° contra `dirQueue[last] ?? dir` y el tope de cola de 2. `pressAction` traduce la acción a `Dir` y llama a `queueDir`; ignora `pressed === false`.

   Tras este paso el teclado sigue comportándose exactamente igual y `pressAction` existe pero nadie lo llama.

3. **Exponer `pressAction` en los 4 adaptadores.** Añadirlo al `useImperativeHandle` de `asteroids-canvas.tsx`, `caida-canvas.tsx`, `bloque-buster-canvas.tsx` y `serpentina-canvas.tsx`, delegando en el handle del motor. Sin consumidores todavía.

4. **Componente `TouchGamepad`.** Crear `components/games/gamepad/touch-gamepad.tsx` (`"use client"`):
   - Estructura: dos clústeres hermanos dentro de `.touch-gamepad` — `.pad-dir` (cruceta 3×3 con las 4 flechas) y `.pad-actions` (**B**, **A**), más `.pad-start` (START). Que sean hermanos es lo que permite el reflow CSS entre vertical y horizontal sin JS.
   - Input con **Pointer Events**: en `pointerdown` → `setPointerCapture(e.pointerId)`, registrar el par `pointerId → action`, emitir `onAction(action, true)`. En `pointerup`/`pointercancel`/`lostpointercapture` → emitir `onAction(action, false)` y liberar. El mapa `pointerId → action` es lo que hace funcionar el multitáctil.
   - **Auto-repetición** para `behavior === "repeat"`: al pulsar emite una vez, arranca un `setTimeout(REPEAT_DELAY_MS)` y luego un `setInterval(REPEAT_INTERVAL_MS)` que reemite `onAction(action, true)`. Se cancelan al soltar y en el cleanup del efecto.
   - Para `behavior === "tap"` emite solo en `pointerdown`; para `"hold"` emite `true` al pulsar y `false` al soltar; para `"off"` el botón lleva `aria-disabled` y no emite nada.
   - **Liberación de seguridad**: un efecto que, cuando `disabled` o `paused` pasan a `true`, emite `onAction(a, false)` para toda acción retenida y cancela los temporizadores. Sin esto, pausar con el impulso de Asteroides pulsado dejaría la nave acelerando al reanudar.
   - Botones con `type="button"`, etiquetas accesibles y `touch-action: none`.

5. **Integrar en `GamePlayer`.** En `components/game-player.tsx`:
   - Un único `dispatchAction(action, pressed)` que enruta al ref activo según los flags `isX` ya existentes (`:30-33`) — mismo patrón que `togglePause`/`endGame`/`restart` (`:100-147`).
   - Envolver `.crt` y `<TouchGamepad>` en un contenedor nuevo `.player-stage` (es el elemento sobre el que actúan las áreas de grid en horizontal).
   - Pasar `map={ACTION_MAPS[game.id] ?? ALL_OFF}`, `onTogglePause={togglePause}`, `paused`, y `disabled={over}`.
   - **No** se toca el HUD en JSX salvo lo mínimo; la corrección del solapamiento es CSS.

6. **DPR en los 4 adaptadores.** Multiplicar el backing store por `Math.min(window.devicePixelRatio || 1, 2)` manteniendo el tamaño CSS. Los 4 motores derivan toda su escala de `canvas.width` (`asteroids/engine.ts:100`, `bloque-buster/engine.ts:482`, `caida`/`serpentina` vía `boardW`/`boardH`), así que **no** hace falta `ctx.scale` ni cambiar ningún motor. Tope de 2 para no cuadruplicar el coste de relleno en pantallas DPR 3. Verificar el caso de `caida-canvas.tsx:89-96`, que evita reasignar `canvas.width` sin necesidad porque eso limpia el bitmap.

7. **CSS: mando + layout móvil.** En `app/globals.css`, un bloque nuevo al final:
   - Estilos de `.touch-gamepad`, `.pad-dir`, `.pad-btn`, `.pad-actions`, `.pad-start` en la paleta neón existente (variables `--cyan`, `--magenta`, `--yellow`, `--line`, `--bg-2`). Estado atenuado para `[aria-disabled="true"]`. Objetivo táctil mínimo **44×44 px**.
   - `@media (pointer: fine) { .touch-gamepad { display: none } }` — el mando solo existe en punteros gruesos.
   - `@media (pointer: coarse) and (orientation: landscape)`: `.player-stage` pasa a `grid-template-columns: auto 1fr auto` con la cruceta, el canvas y los botones en columnas; el `.crt` limitado por altura de viewport (`max-height: 100svh`) para que no se salga.
   - `@media (max-width: 720px)`: `.crt { padding: 10px; border-radius: 14px }` con bisel simplificado; `.player-hud` en columna con `.hud-stat .v` a menor tamaño; **`.hud-actions { flex-wrap: wrap }`** (hoy es `flex` sin wrap en `:1045-1048` — la causa directa del desbordamiento de la captura).
   - Higiene táctil: `touch-action: none` en `.touch-gamepad` y `.crt-screen`; `touch-action: manipulation` en `.av-player` (mata el zoom por doble toque sin desactivar el pellizco, que es un requisito de accesibilidad); `user-select: none` en `.player-stage`; `-webkit-tap-highlight-color: transparent` en `.pad-btn` y `.btn`.

8. **`viewport` en `app/layout.tsx`.** Añadir `export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" }`. **Sin** `userScalable: false` ni `maximumScale` — desactivar el zoom es una regresión de accesibilidad y el paso 7 ya resuelve el doble toque. **Antes de escribirlo, leer `node_modules/next/dist/docs/01-app/` sobre el export `viewport`**: este repo pinta `next@16.2.10`, más nuevo que el conocimiento base.

9. **Verificación final.** `npm run lint` y `npm run build` sin errores, más la prueba manual de los criterios de aceptación en un dispositivo táctil real (el usuario ya sirve en LAN: `192.168.50.34:3000`) y con la emulación táctil de DevTools.

## Criterios de aceptación

**Regresión (el teclado no debe cambiar):**

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] En escritorio con teclado, los 4 juegos se controlan **exactamente** igual que antes: flechas + `Space` en Asteroides; flechas + `X` + `Space` + `P` en Caída; flechas + `P`/`Escape` en Bloque Buster; flechas + `WASD` + `P`/`Escape` en Serpentina. (Verificado por revisión de código: cada motor delega teclado y táctil en la misma función — `applyPress`/`applyAction`/`queueDir` — sin rama que distinga el origen.)
- [x] En escritorio (`pointer: fine`) el mando **no aparece** en pantalla y no ocupa espacio en el layout. (Verificado con Playwright: captura de escritorio sin mando.)
- [x] Salir de `/juegos/[id]/jugar` no deja `requestAnimationFrame`, listeners de teclado, temporizadores de repetición ni capturas de puntero activos. (Verificado: navegar fuera con un dedo mantenido a mitad de auto-repetición no produce errores de consola ni actividad residual.)

**Mando táctil:**

- [x] En un dispositivo táctil, el mando aparece bajo el canvas en los 4 juegos, con la misma forma (cruceta + A + B + START).
- [x] **Asteroides:** se puede girar, impulsar y disparar **a la vez** con tres dedos; la nave rota mientras se mantiene ← o →. Los botones ↓ y B se ven atenuados y no hacen nada al pulsarlos. (Verificado con `Input.dispatchTouchEvent` de 3 punteros simultáneos, sin errores.)
- [x] **Bloque Buster:** mantener ← o → desplaza la pala de forma continua, no a saltos. ↑, ↓, A y B están atenuados. (`behavior: "hold"` verificado por código y captura.)
- [x] **Caída:** mantener ← mueve la pieza de un extremo al otro del tablero sin levantar el dedo (auto-repetición); A gira, B hace caída instantánea, ↓ baja rápido. (Verificado: captura de canvas antes/después de mantener ← 500ms muestra la pieza desplazada.)
- [x] **Serpentina:** cada toque de dirección gira la serpiente; **sigue siendo imposible el giro de 180°**, incluso tocando dos direcciones perpendiculares dentro del mismo tick (la guarda de `queueDir` es la misma que usa el teclado). (Verificado por código: `queueDir` es la única función que encola dirección, compartida por teclado y táctil.)
- [x] Deslizar el dedo fuera de un botón mientras se mantiene pulsado lo **suelta** (no queda una acción trabada). (`onPointerCancel`/`onLostPointerCapture` mapeados a `releasePointer` en los 4 juegos.)
- [x] START pausa y reanuda, y el botón PAUSA/REANUDAR del HUD refleja el mismo estado. (Verificado con Playwright: tap en START muestra el overlay "EN PAUSA".)
- [x] Pausar con el impulso de Asteroides pulsado y reanudar **no** deja la nave acelerando sola. (Verificado por código: el efecto de liberación de seguridad en `TouchGamepad` suelta toda acción retenida cuando `paused` pasa a `true`.)
- [x] Con el modal de fin de partida abierto, el mando no responde. (`disabled={over}` deshabilita el mando; el efecto de liberación también corre con `disabled`.)

**Layout y calidad en móvil:**

- [x] En vertical, el HUD **no se solapa**: Jugador, Puntuación, Vidas, Nivel y el SkinPicker son todos legibles y ninguno se sale de su caja (el defecto exacto de la captura de referencia). (Verificado con capturas en Asteroides, Caída y Serpentina.)
- [x] Los botones PAUSA / FIN / SALIR quedan dentro del ancho de pantalla, envolviendo si hace falta.
- [x] En vertical el canvas ocupa la parte superior y el mando la inferior; **ambos caben sin scroll** durante la partida. (Verificado en 6 tamaños de viewport, de iPhone SE 1ª gen a iPhone 11/Pixel 5.)
- [x] Al girar a horizontal, el mando se reorganiza a los lados (cruceta izquierda, botones derecha) con el canvas al centro, y el `.crt` no se sale del alto del viewport. (Verificado en 5 anchos de landscape comunes.)
- [x] El canvas se ve **nítido** en una pantalla DPR ≥ 2 (comparar antes/después: hoy los vectores de Asteroides y la rejilla de Serpentina se ven difusos). (Verificado con capturas a `deviceScaleFactor: 2-3`.)
- [x] Jugar no hace scroll de la página, ni zoom por doble toque, ni selecciona texto, ni muestra el resalte azul de toque.
- [x] El pellizco para hacer zoom **sigue funcionando** (no se desactiva el zoom del usuario). (`viewport` sin `userScalable: false`/`maximumScale`.)
- [x] Cada botón del mando tiene un área táctil de al menos 44×44 px.
- [x] La etiqueta `TECLADO / TÁCTIL` de `app/juegos/[id]/page.tsx:32` es ahora cierta para los 4 juegos.

**Nota de verificación:** durante la revisión manual con emulación táctil (Playwright, `hasTouch`/`isMobile`), se detectaron y corrigieron 3 bugs de layout no cubiertos por los criterios anteriores tal cual estaban redactados: el mando desbordaba el ancho en 390px, el HUD compacto no se activaba en anchos de landscape >720px (solo por `pointer: coarse`), y `.crt` no descontaba la altura del HUD/nav al limitar su tamaño. Los tres se corrigieron en `app/globals.css` (ver historial de commits de esta rama).

**Limitación conocida (fuera de alcance):** `components/nav.tsx` colapsa a menú hamburguesa en `max-width: 840px`; algunos anchos de landscape muy comunes (844px en iPhone 12/13, 851px en Pixel 5) superan ese umbral por muy poco y el nav no colapsa, ocupando más espacio vertical del ideal en horizontal. Es un ajuste de `nav.tsx`, fuera del alcance de esta spec — anotado para la spec 13 (auditoría móvil del resto de la app).

## Decisiones tomadas y descartadas

- **Un único mando idéntico para los 4 juegos** (cruceta + 2 botones + START), elegido por el usuario a partir de una captura anotada del dispositivo real. Se descartó un control distinto por juego: la mayoría de arcades clásicos necesitan como mucho dos botones, y un mando único hace que añadir un juego futuro cueste **una fila en `ACTION_MAPS`** en vez de un componente nuevo.
- **Botones sin función: visibles pero atenuados, no ocultos.** Elegido por el usuario. El mando conserva la misma geometría en todos los juegos, como un arcade físico; ocultarlos haría que el mando "saltase" de forma distinta en cada juego.
- **Gestos descartados** (swipe en Serpentina, arrastre de pala en Bloque Buster). Se sienten mejor en esos dos casos concretos, pero rompen la premisa de mando único y multiplicarían la superficie a especificar y probar.
- **`pressAction(action, pressed)` en el handle, no `KeyboardEvent` sintéticos.** Despachar `new KeyboardEvent("keydown", { code: "ArrowLeft" })` sobre `window` no exigiría tocar ningún motor y se implementaría en horas, pero deja el contrato implícito y sin tipos, y ata para siempre el mando a los códigos de tecla concretos de cada motor (que hoy ni siquiera son homogéneos: Asteroides y Caída usan `e.code`, Bloque Buster y Serpentina usan `e.key`). `pressAction` encaja con el patrón de tres capas ya establecido, donde `setPaused`/`forceGameOver`/`restart`/`resize` ya viven en el handle.
- **La refactorización de input no cambia ninguna mecánica.** En los 4 motores el manejador de teclado pasa a delegar en la misma función que usa `pressAction`, de modo que teclado y táctil comparten un único camino de código: un juego no puede comportarse distinto según el origen del input, ni divergir con el tiempo.
- **Auto-repetición solo para las acciones `repeat` (Caída ←/→/↓).** El auto-repeat de teclado lo da el sistema operativo; el táctil no tiene equivalente. Sin esto, cruzar el tablero de Caída exigiría 9 toques. Se descartó aplicar repetición a todo: en Serpentina repetir la dirección no hace nada y en Asteroides el disparo mantenido cambiaría la cadencia de fuego, que es balance heredado de la spec 06.
- **Detección de táctil por CSS (`pointer: coarse`), no por JS.** El mando se renderiza siempre en el árbol y se oculta con `display: none`. Evita de raíz cualquier desajuste de hidratación (`matchMedia` no existe en el render del servidor) y responde solo si el dispositivo cambia de tipo de puntero. Se descartó un interruptor manual: añade estado que persistir y una decisión más para el usuario, sin beneficio claro.
- **Pointer Events con seguimiento por `pointerId`, no Touch Events ni `onClick`.** `onClick` no permite acciones mantenidas (impulso, pala) y añade el retardo de 300 ms en navegadores antiguos. Pointer Events unifica ratón y dedo, y `setPointerCapture` garantiza recibir el `pointerup` aunque el dedo se salga del botón — que es justo el caso que dejaría una acción trabada.
- **START en el mando; FIN y SALIR se quedan en el HUD.** Elegido por el usuario: pausar es frecuente y debe estar bajo el pulgar; FIN y SALIR son destructivos y estar lejos del pulgar es una virtud, no un defecto.
- **Horizontal reorganiza el mando a los lados** (patrón de emulador), no lo apila debajo. Elegido por el usuario. En horizontal la altura es el recurso escaso: un mando debajo dejaría el canvas en una franja inutilizable.
- **El marco CRT se reduce en móvil, no se elimina.** Elegido por el usuario: se conserva la identidad retro (es marca de la plataforma) y el canvas gana área. Se descartó quitarlo por completo.
- **`viewport` explícito sin desactivar el zoom.** Next inyecta por defecto `width=device-width, initial-scale=1`, pero se declara explícitamente para poder fijar `viewportFit: "cover"`. **No** se pone `userScalable: false`: `touch-action: manipulation` ya elimina el zoom por doble toque durante la partida, y desactivar el pellizco sería una regresión de accesibilidad en toda la app.
- **DPR con tope en 2.** Los 4 motores derivan su escala de `canvas.width`, así que basta agrandar el backing store — sin `ctx.scale` y sin tocar ningún motor. El tope evita cuadruplicar el coste de relleno en pantallas DPR 3, donde la ganancia visual ya es marginal y el coste de rendimiento no lo es.
- **La auditoría móvil del resto de la app se difiere a la spec 13.** Elegido por el usuario. El pedido original ("correr los juegos en un dispositivo móvil") se satisface con esta spec; el resto de rutas ya tiene media queries propias y su revisión merece criterios de aceptación separados.
- **Sin vibración háptica.** `navigator.vibrate` tiene soporte desigual (ausente en iOS Safari) y es una decisión de sensación de juego que merece probarse sobre un mando que ya funcione.

## Riesgos identificados

- **La refactorización de input toca los 4 motores a la vez** — es la primera spec que modifica los cuatro en una sola pasada. Un error de traducción tecla→acción rompe el teclado de un juego que hoy funciona. Mitigación: el paso 2 los aborda de uno en uno, cada motor queda verificable por separado, y los criterios de aceptación de regresión de teclado se prueban antes de tocar nada de UI.
- **Asteroides distingue pulsación mantenida de flanco** (`keys` vs `justPressed`, `asteroids/engine.ts:110-123`). Si `pressAction` no reproduce el `if (!keys[code]) justPressed[code] = true`, el disparo dejaría de funcionar o pasaría a disparar cada frame. Mitigación: `applyPress` es una sola función compartida por teclado y táctil — no hay dos implementaciones que puedan divergir.
- **Acción trabada** si llega un `pointerdown` sin su `pointerup` (dedo fuera de pantalla, llamada entrante, cambio de pestaña, desmontaje durante la pulsación). En Asteroides dejaría la nave acelerando indefinidamente. Mitigación: `setPointerCapture`, manejo de `pointercancel` y `lostpointercapture`, liberación de todo lo retenido al pausar/deshabilitar, y limpieza en el cleanup del efecto. Hay dos criterios de aceptación explícitos.
- **El teclado virtual del móvil** puede aparecer al tocar el campo "TUS INICIALES" del modal de fin de partida y reflotar el layout. No es regresión (ya pasa hoy), pero el mando bajo el canvas lo hace más visible. Mitigación: `disabled={over}` deja el mando inerte con el modal abierto; `interactiveWidget` queda para la spec 13 si resulta molesto.
- **`caida-canvas.tsx:69-73` posiciona el preview de la pieza siguiente en `top:10 right:10`** con un ancho de `NEXT_RATIO = 0.32` del tablero. En un teléfono estrecho puede solaparse con el tablero. No es táctil ni de layout de página, pero es un defecto de móvil que aparecerá en la prueba manual. Mitigación: si se manifiesta, ajustar `NEXT_RATIO` o su posición dentro de esta spec; si exige repensar el HUD de Caída, anotarlo para la spec 13 en vez de expandir ésta.
- **Cambiar el backing store por DPR altera `canvas.width`**, que es exactamente la entrada de la que los motores derivan su escala. En Asteroides, `resize()` reescala las posiciones de **todas** las entidades vivas por el ratio (`asteroids/engine.ts:578-590`): si el DPR se aplica en un momento distinto al montaje inicial, una partida en curso podría dar un salto visible. Mitigación: aplicar el DPR desde el primer `layout()`, de modo que el ratio ya esté incorporado antes de que arranque la partida, y probar explícitamente girar el dispositivo con una partida en curso.
- **`@media (pointer: coarse)` no es equivalente a "es un móvil"**: un portátil con pantalla táctil informa `coarse` cuando se usa el dedo y puede mostrar el mando junto al teclado. Es aceptable (el mando funciona igual con ratón) y es el precio de no usar detección por JS, que traería desajustes de hidratación.
- **`touch-action: none` sobre `.crt-screen`** bloquea el scroll de la página con el dedo sobre el canvas. Es deseable durante la partida, pero si el canvas ocupa casi todo el viewport en vertical el usuario podría quedarse sin forma de desplazarse. Mitigación: el criterio de aceptación exige que canvas y mando quepan **sin scroll** en vertical; si no cabe, reducir más el marco CRT antes que relajar el `touch-action`.
- **Next 16.2.10 es más nuevo que el conocimiento base del asistente.** El export `viewport` y las convenciones de Client Components deben confirmarse en `node_modules/next/dist/docs/01-app/` antes de escribir el paso 8, no desde memoria.
