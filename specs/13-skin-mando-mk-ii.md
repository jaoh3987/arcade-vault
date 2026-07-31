# SPEC 13 — Skin "Gamepad MK-II" para el mando táctil

> **Estado:** Implementada
> **Depende de:** [12-controles-tactiles-movil](./12-controles-tactiles-movil.md)
> **Fecha:** 2026-07-29
> **Objetivo:** Reemplazar el aspecto plano del mando táctil de la spec 12 por la carcasa neón "Gamepad MK-II" de `references/gamepad-assets/`, portando el CSS `.gp-*` hoy muerto en `app/globals.css` a los selectores vivos `.pad-*`, sin alterar ningún comportamiento del mando.

## Contexto

La spec 12 dejó un mando táctil **funcional pero visualmente provisional**: `.pad-btn` son rectángulos planos de 1px de borde cian sobre fondo translúcido (`app/globals.css:3898-3946`), sin relieve, sin carcasa y sin identidad. Contrasta con el resto de la app, que sí tiene tratamiento arcade (marco CRT, scanlines, LEDs).

El usuario aportó `references/gamepad-assets/` (`gamepad.html` + `gamepad-neon.png`): el "Gamepad MK-II", una carcasa neón con doble borde, trama de puntos, cruceta con relieve y hundido al pulsar, gema LED pulsante y botones A/B esféricos con glow y anillo punteado.

**Hallazgo clave:** ese estilo **ya está en el repo**. `app/globals.css` contiene el bloque `/* ===== GAMEPAD ===== */` (líneas 2530-3064), sus variantes de tema (3066-3156) y el selector de temas (3190-3254) — unas 600 líneas de CSS `.gp-*` que **ningún `.tsx` referencia**. Es el CSS del que se extrajo el HTML de referencia. El trabajo no es diseñar, es **portar** ese CSS a los selectores vivos `.pad-*` y borrar el muerto.

Resultado buscado: el mando táctil de `/juegos/[id]/jugar` se ve como el MK-II, sin cambiar una sola línea de su comportamiento (multitáctil, DAS/ARR, liberación de seguridad, mapa de acciones).

## Alcance

**Incluye:**

- **Chasis MK-II en `.touch-gamepad`**: fondo `linear-gradient(180deg, #1c1c28, #0c0c14)`, borde `var(--line)`, `border-radius: 22px`, sombra con glow cian, `::before` de borde interior a `inset: 4px` y `::after` de trama de puntos 8×8px.
- **Cruceta con relieve**: `.pad-dir-btn` pasa a botón con gradiente vertical, `box-shadow: 0 4px 0 #050507` + insets, y al pulsar `translateY(3px)` con glow cian e inset. Las flechas pasan de carácter Unicode (`▲◀▶▼`) a **SVG inline** con `fill: currentColor` y `drop-shadow` al pulsar (los caracteres no aceptan el `filter` de glow y renderizan distinto por plataforma).
- **Hub central con gema LED**: `.pad-hub` decorativo (`aria-hidden`) en la celda central de la cruceta, con rombo cian (`clip-path`) y animación `pulse-led` de 2s. Se respeta `prefers-reduced-motion`.
- **Botones A/B esféricos**: `.pad-action-btn` circular de 74px, gradiente radial doble (brillo especular + cuerpo), borde `currentColor`, `box-shadow: 0 6px 0` + glow, hundido al pulsar. **A = magenta, B = cian**, vía las custom props `--ab-mid`/`--ab-deep`/`--ab-glow` del CSS de referencia.
- **Anillo punteado** `.pad-action-ring` (`inset: -8px`, `border: 1px dashed currentColor`) que aparece y escala al mantener pulsado.
- **Letra grande + etiqueta pequeña en A/B**: hoy el botón muestra solo `spec.label ?? "A"` a 7px. Pasa a mostrar la **letra** (A/B) en fuente píxel a ~22px con `text-shadow` neón, y la etiqueta funcional (`FUEGO`, `GIRAR`, `CAÍDA`) **debajo del botón**, no dentro. Es la única forma de que quepan las dos cosas sin romper el círculo.
- **START como píldora MK-II**: `.pad-start` adopta el estilo `.gp-pill` + `.pill-dot.start` (punto LED a la izquierda del texto), centrado en el chasis.
- **Chasis extendido a `.player-stage` en horizontal** (`@media (pointer: coarse) and (orientation: landscape)`), donde `.touch-gamepad` y `.pad-row` son `display: contents`: la carcasa envuelve cruceta + CRT + botones.
- **Estado inerte MK-II**: `[aria-disabled="true"]` conserva geometría y relieve pero sin glow, sin hover y con opacidad reducida.
- **Borrado del CSS muerto**: bloques `/* ===== GAMEPAD ===== */` (2530-3064), `/* ===== Theme variants ===== */` (3066-3156), `/* Theme selector chip-row above gamepad */` (3190-3254) y el `@media (max-width: 620px)` de `/* Mobile gamepad */` (desde 3348) que targetea `.gp-*`.

**Fuera de alcance (para futuros specs):**

- Sistema de skins de mando (varios aspectos, selector, persistencia). Un solo aspecto. `lib/skins.ts` y `components/skin-picker.tsx` **no se tocan**.
- Ligar el aspecto del mando al skin del juego (`clasico`/`neon`/`retro`).
- Cualquier cambio de comportamiento: `actions.ts`, `ACTION_MAPS`, DAS/ARR, multitáctil, `pressAction`, los 4 motores y los 4 adaptadores **no se tocan**.
- Los adornos del chasis de referencia que no aportan función: `.gp-top`, `.gp-leds`, `.gp-brand`, `.gp-legend`, `.gp-bottom`, `.gp-sn`, `.gp-screws`. Ocupan altura vertical, que es el recurso escaso en móvil.
- Vibración háptica al pulsar.
- Auditoría móvil del resto de la app (sigue siendo la spec pendiente que anunció la 12).
- Mostrar el mando en escritorio. Sigue oculto en `pointer: fine`.

## Modelo de datos

Esta spec **no introduce datos ni persistencia**. Solo cambia marcado y CSS.

Cambios de contrato interno en `components/games/gamepad/touch-gamepad.tsx` (funciones privadas del componente; las props públicas no cambian):

```tsx
// La firma de TouchGamepad NO cambia: { map, onAction, onTogglePause, paused, disabled }

// Antes: el icono era un carácter Unicode.
function renderDirButton(action, label, area, icon: string);
// Después: el icono es un SVG inline (permite glow con drop-shadow y render estable).
function renderDirButton(action, label, area, icon: React.ReactNode);

// Antes: el botón contenía `spec.label ?? fallbackLabel`.
// Después: contiene la letra + el anillo; la etiqueta va en un <span> hermano.
function renderActionButton(action, letter: "A" | "B");
```

Clases CSS nuevas (todas bajo el prefijo `pad-` ya establecido):

| Clase                | Rol                                    |
| -------------------- | -------------------------------------- |
| `.pad-hub`           | Hub central decorativo de la cruceta   |
| `.pad-hub-gem`       | Rombo cian con `pulse-led`             |
| `.pad-dir-arrow`     | SVG de flecha dentro de `.pad-dir-btn` |
| `.pad-action-ring`   | Anillo punteado de A/B                 |
| `.pad-action-letter` | Letra A/B en fuente píxel              |
| `.pad-action-label`  | Etiqueta funcional bajo el botón       |
| `.pad-action-slot`   | Envoltorio de botón + etiqueta         |

Custom properties por botón (portadas tal cual del CSS de referencia):

```css
.pad-action-btn.a {
  color: var(--magenta);
  --ab-mid: rgba(255, 0, 110, 0.7);
  --ab-deep: rgba(110, 0, 40, 0.95);
  --ab-glow: rgba(255, 0, 110, 0.4);
}
.pad-action-btn.b {
  color: var(--cyan);
  --ab-mid: rgba(0, 200, 230, 0.7);
  --ab-deep: rgba(0, 50, 70, 0.95);
  --ab-glow: rgba(0, 245, 255, 0.4);
}
```

## Plan de implementación

Cada paso deja la app funcional y verificable por separado.

1. **Marcado del mando.** En `components/games/gamepad/touch-gamepad.tsx`, sin tocar ninguna lógica de punteros ni de repetición:
   - `renderDirButton` recibe un SVG (`<svg className="pad-dir-arrow" viewBox="0 0 24 24">` con el `path` de cada dirección, copiado de `references/gamepad-assets/gamepad.html:191-194`).
   - Añadir `.pad-hub` con `.pad-hub-gem` en la celda central de la cruceta (`gridArea: "hub"`), `aria-hidden="true"`.
   - `renderActionButton` envuelve el botón en `.pad-action-slot`, mete `.pad-action-ring` + `.pad-action-letter` dentro del `<button>`, y saca `spec.label` a un `.pad-action-label` hermano (se renderiza vacío si no hay label, para que A y B mantengan la misma altura).
   - `.pad-start` recibe un `<span className="pill-dot start" aria-hidden="true">` antes del texto.
   - `aria-label` de todos los botones **sin cambios** (los criterios de accesibilidad de la spec 12 dependen de ellos).

   Tras este paso el mando se ve roto/sin estilo pero funciona igual. Es el único paso que toca TSX.

2. **Chasis y cruceta.** En `app/globals.css`, reescribir el bloque `/* ===== mando táctil (spec 12) ===== */` (3865-3974): `.touch-gamepad` con el chasis + `::before`/`::after`, `.pad-dir` con la celda `hub` añadida a `grid-template-areas`, `.pad-dir-btn` con relieve y estado pulsado, `.pad-hub`/`.pad-hub-gem` + `@keyframes pulse-led`. Verificable en vertical con emulación táctil.

3. **Botones A/B y START.** Estilos de `.pad-action-slot`, `.pad-action-btn` (+ variantes `.a`/`.b`), `.pad-action-ring`, `.pad-action-letter`, `.pad-action-label`, y `.pad-start` con el aspecto de píldora. Actualizar la regla de `[aria-disabled="true"]` para que apague glow y hover conservando el relieve.

4. **`prefers-reduced-motion`.** Bloque que detiene `pulse-led` y reduce las transiciones del mando. La app no tiene precedente de esta media query; se introduce acotada al mando.

5. **Media queries.** Revisar las tres que afectan al mando y ajustarlas a la nueva geometría:
   - `(pointer: coarse) and (orientation: portrait)` (4082-4101): el chasis añade padding y altura; recalcular el `542px` de `.crt-screen { height: min(...) }`, que es un número derivado del alto que ocupa el mando.
   - `(pointer: coarse) and (orientation: landscape)` (3984-4023): mover el chasis a `.player-stage` (fondo, bordes, `::before`, `::after`), manteniendo `display: contents` en `.touch-gamepad`/`.pad-row` y las áreas de grid `dir`/`crt`/`start`/`actions`.
   - `(max-width: 720px), (pointer: coarse)` (4029-4076): sin cambios previstos; verificar que el chasis no desborda a 320px de ancho.

6. **Borrar el CSS muerto.** Eliminar los bloques `.gp-*` (2530-3064), las variantes de tema (3066-3156), `.gp-themer` (3190-3254) y el `@media (max-width: 620px)` de gamepad móvil. Confirmar con un grep de `gp-`, `\.dp`, `\.ab\b` sobre `**/*.tsx` que no queda ningún consumidor antes de borrar.

7. **Verificación.** `npm run lint` y `npm run build`; revisión visual en emulación táctil (vertical y horizontal) contra `references/gamepad-assets/gamepad-neon.png`.

## Criterios de aceptación

**Regresión (el comportamiento no cambia):**

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] Los 4 juegos se siguen controlando igual desde el mando: multitáctil de 3 dedos en Asteroides, auto-repetición al mantener ← en Caída, pala continua en Bloque Buster, sin giro de 180° en Serpentina.
- [ ] START sigue pausando y reanudando, y el botón PAUSA/REANUDAR del HUD refleja el mismo estado.
- [ ] Deslizar el dedo fuera de un botón pulsado lo suelta; pausar con impulso pulsado no deja la nave acelerando.
- [ ] En escritorio (`pointer: fine`) el mando sigue sin aparecer ni ocupar espacio.
- [ ] Cada botón conserva su `aria-label` y su `aria-disabled`, y el área táctil sigue siendo ≥ 44×44 px.

**Aspecto MK-II:**

- [ ] El mando se ve como `references/gamepad-assets/gamepad-neon.png`: carcasa con doble borde y trama de puntos, cruceta con relieve, gema cian pulsante al centro, A magenta y B cian esféricos.
- [ ] Pulsar una dirección la hunde (`translateY`) y enciende el glow cian de la flecha.
- [ ] Pulsar A o B lo hunde y muestra el anillo punteado escalado.
- [ ] Las letras A y B se renderizan en la fuente píxel del proyecto, no en la monoespaciada.
- [ ] Las etiquetas `FUEGO` / `GIRAR` / `CAÍDA` siguen siendo legibles (ahora bajo el botón) y no deforman el círculo.
- [ ] START se ve como píldora con su punto LED y no se confunde con A/B.
- [ ] Los botones que un juego no usa siguen visibles, atenuados y sin glow, conservando su geometría.
- [ ] Con `prefers-reduced-motion: reduce`, la gema no parpadea.

**Layout:**

- [ ] En vertical, canvas y mando siguen cabiendo **sin scroll** durante la partida en 375×667.
- [ ] A 320px de ancho el chasis no desborda horizontalmente.
- [ ] En horizontal, la carcasa envuelve cruceta + CRT + botones y el conjunto no se sale del alto del viewport.
- [ ] `app/globals.css` no contiene ninguna regla `.gp-*`, `.dp*`, `.ab*` ni `.gp-themer` tras el cambio.

## Decisiones tomadas y descartadas

- **Rediseño único, no sistema de skins.** Elegido por el usuario. Un selector de aspecto del mando exigiría un `SkinId` no ligado a `gameId`, una clave nueva de `localStorage` y un `SkinPicker` más en pantalla, en una zona donde el espacio vertical ya es crítico. El MK-II pasa a ser el aspecto, punto.
- **Portar el CSS muerto y borrarlo**, en vez de duplicarlo o renombrar el marcado a `.gp-*`. Elegido por el usuario. Renombrar el marcado reutilizaría el CSS tal cual, pero obligaría a reescribir las tres media queries de la spec 12 (que dependen de `.touch-gamepad`, `.pad-row`, `.pad-dir`, `.pad-actions`, `.pad-start` y de `display: contents`) — más riesgo, no menos.
- **El chasis envuelve el canvas en horizontal.** Elegido por el usuario. `.touch-gamepad` y `.pad-row` son `display: contents` en ese layout, así que no pueden pintar fondo; la alternativa era renunciar al chasis en horizontal. Envolver el CRT convierte la pantalla en una consola portátil y aprovecha que el patrón de emulador ya coloca cruceta y botones a los lados.
- **Flechas en SVG, no caracteres Unicode.** `▲◀▶▼` no aceptan `filter: drop-shadow` de forma fiable y su métrica varía entre plataformas; el SVG con `fill: currentColor` hereda el color del estado y permite el glow. Los `path` se copian de la referencia.
- **Etiqueta funcional fuera del botón A/B.** El botón MK-II es un círculo de 74px con una letra de 22px; meter `CAÍDA` dentro obliga a 7px o a romper el círculo. Fuera se lee mejor y el botón queda idéntico en los 4 juegos.
- **Sin los adornos del chasis de referencia** (LEDs superiores, marca, leyenda, tornillos, número de serie). Son ~140 líneas de CSS y bastante altura vertical, que en móvil es exactamente lo que falta. Se conserva la gema del hub porque está dentro de la cruceta y no cuesta altura.
- **START como píldora, no como gema central del D-pad.** La gema es la señal de "encendido" del chasis; hacerla pulsable la convertiría en un objetivo táctil de 12px justo entre las cuatro direcciones, donde un pulgar la tocaría por error.
- **`prefers-reduced-motion` acotado al mando.** La app no lo respeta hoy en ningún sitio (scanlines, `spinpix`, glows). Auditarlo entero es otra spec; introducir una animación infinita nueva sin cubrirla sería empeorar a sabiendas.
- **A magenta y B cian**, como la referencia. La spec 12 pintaba ambos de magenta; distinguirlos por color ayuda en Caída, el único juego que usa los dos.

## Riesgos identificados

- **El chasis añade altura y el layout vertical está calculado al píxel.** `.crt-screen { height: min(calc(100svh - 542px), ...) }` (4096) codifica el alto que ocupa el mando. Si el chasis lo aumenta y no se recalcula, el canvas o el mando dejan de caber sin scroll en 375×667 — el defecto exacto que la spec 12 corrigió. Mitigación: el paso 5 lo trata explícitamente y hay criterio de aceptación.
- **El paso 6 borra ~600 líneas de CSS.** Si algún `.tsx` o alguna página de demo usara `.gp-*` sin que aparezca en el grep, se rompería en silencio. Mitigación: grep obligatorio sobre `**/*.tsx` antes de borrar, y el borrado es el último paso, aislado y revertible por sí solo.
- **Botones circulares de 74px en pantallas estrechas.** El mando actual mide 44px por botón; A+B a 74px más el chasis pueden desbordar a 320px. Mitigación: criterio de aceptación específico a 320px; si desborda, reducir a 64px como ya hace la referencia en su media query de 620px.
- **Los botones inertes con relieve se ven pulsables.** El relieve MK-II es más "físico" que el borde plano actual, así que un botón atenuado puede parecer disponible. Mitigación: además de la opacidad, apagar el glow y el hover; si sigue confundiendo, aplanar el `box-shadow` del estado inerte.
- **`display: contents` es frágil.** Mover el chasis a `.player-stage` en horizontal significa que dos elementos distintos llevan el mismo tratamiento visual según la orientación. Girar el dispositivo con una partida en curso es el caso a probar a mano.

## Lo que **no** entra en esta spec

- Sistema de skins de mando con selector y persistencia.
- Vincular el aspecto del mando al skin del juego.
- Cualquier cambio de comportamiento del mando o de los motores.
- Los adornos decorativos del chasis de referencia (LEDs, marca, leyenda, tornillos).
- Vibración háptica.
- Auditoría móvil del resto de la app.

Cada uno, si llega, en su propia spec.
