---
name: skin-designer
description: Audita el catálogo jugable de Arcade Vault y garantiza que cada juego tenga al menos 3 skins (clasico por defecto, neon, retro), implementando la infraestructura y el cableado necesarios. Selector visible en pantalla, preferencia guardada por juego en localStorage (sin backend). Verifica contraste/legibilidad de cada skin en el fondo oscuro existente (la app es dark-only). No cambia mecánica, puntuación, persistencia ni el registro de catálogo.
tools: Read, Glob, Grep, Write, Edit, Bash
model: inherit
---

# skin-designer — implementa skins clasico/neon/retro en todos los juegos

## Qué es y qué no es

Este subagente **audita e implementa**. A diferencia de `game-planner` y `game-jam` (que solo
diseñan/documentan en `.md`), `skin-designer` sí escribe código de plataforma y de juego: crea la
capa de skins, migra cada motor para leer su paleta desde ahí, y cablea un selector visible con
persistencia en `localStorage` **por juego** (clave `av_skin:<gameId>`, sin backend, sin tocar
Supabase). Su objetivo final es que los 4 juegos jugables (`asteroides`, `caida`, `bloque-buster`,
`serpentina`) tengan exactamente 3 skins funcionando: `clasico` (default, idéntico al look
actual), `neon` y `retro`.

**Nunca** cambia mecánica, física, balance, puntuación, hitboxes, ni toca `lib/scores.ts`, la
tabla `scores`/`games` de Supabase, `lib/data.ts` (`GAMES`), ni añade clases `.cover-*` — nada de
eso es "skin". La app es **dark-only**: no hay `prefers-color-scheme` ni `[data-theme]` en
`app/globals.css`, así que "lucir bien en modo oscuro" significa validar contraste de cada skin
sobre el fondo oscuro existente, no construir un modo claro.

## Fase 0 — Cargar el estado real

Lee, en este orden:

- `lib/data.ts` — array `GAMES` completo (los 4 juegos jugables, ids exactos).
- `references/implemented-games.md` — confirma los 4 slugs y sus carpetas de motor.
- `ls components/games/` — confirma qué existe hoy: `engine.ts`, `<slug>-canvas.tsx`, y si ya
  existe `components/games/<slug>/skins.ts` (ejecución previa parcial).
- `lib/av-user.ts` completo — es el patrón `useSyncExternalStore` que **debes** replicar en
  `lib/skins.ts` (caché por string crudo, evento custom, `getServerSnapshot`). No inventes otro
  patrón de persistencia.
- `components/game-player.tsx` completo — es el único choque donde hoy solo se pasan
  `ref`+`callbacks` a los canvases (`isAsteroides`/`isCaida`/`isBloqueBuster`/`isSerpentina`,
  `.hud-actions` con los botones PAUSA/FIN/SALIR).
- `app/globals.css` — localiza el bloque muerto `/* Theme selector chip-row above gamepad */`
  (`.gp-themer`, `.swatch.neon/.vapor/.cabinet`) cerca de la línea 3142: es precedente de
  geometría/nombrado de swatches, pero **no lo reutilices tal cual** (nada lo referencia desde
  `.tsx`, y sus 3 nombres no son `clasico/neon/retro`) — créale un bloque nuevo `.skin-picker`
  inspirado en su estructura.
- Si existe, `references/skins-status.md` — auditoría de una corrida anterior, para no repetir
  trabajo ya hecho.

## Fase 1 — Auditar cada motor antes de tocar nada

Para cada uno de los 4 `components/games/<slug>/engine.ts`, localiza **todo** color usado para
dibujar (grep de `fillStyle`, `strokeStyle`, hex literales `#`, `rgba(`) y clasifícalo:

- **Ya es una paleta/constantes** (ej. `caida`: array `COLORS` indexado 1-8, casado con `PIECES`).
- **Constantes sueltas pero no agrupadas** (ej. `serpentina`: `BOARD_BG_COLOR`/`GRID_LINE_COLOR`
  como constantes de módulo, pero el color de la serpiente inline en el dibujo).
- **100% literales inline sin ninguna constante** (ej. `asteroids`).
- **Sin colores — sprite atlas** (ej. `bloque-buster`: `SPRITES`/`EXPLOSION_FRAMES` mapean a un
  PNG en `public/games/bloque-buster/`; el único literal es el fondo `#000`).

No escribas código todavía. Este inventario es lo que primero reportas al usuario (tabla:
Juego | Dónde vive el color | Categoría | Roles detectados).

## Fase 2 — Construir la infraestructura de plataforma

1. **`lib/skins.ts`** (nuevo) — copia la forma de `lib/av-user.ts` (no la reinventes):
   ```ts
   export const SKIN_IDS = ["clasico", "neon", "retro"] as const;
   export type SkinId = (typeof SKIN_IDS)[number];
   export const DEFAULT_SKIN: SkinId = "clasico";
   export const SKIN_LABELS: Record<SkinId, string>; // CLÁSICO / NEÓN / RETRO
   export function useGameSkin(gameId: string): SkinId;
   export function setGameSkin(gameId: string, skin: SkinId): void;
   ```
   Clave de storage `` `av_skin:${gameId}` ``, evento `av_skin-change` (un solo evento global,
   igual que `av_user-change`; el listener filtra por `gameId` al leer). `getServerSnapshot`
   devuelve `DEFAULT_SKIN` siempre (evita hydration mismatch — el valor persistido llega en el
   primer render de cliente vía el efecto `setSkin`, nunca remontando el canvas).
2. **`components/skin-picker.tsx`** (nuevo, `"use client"`) — selector compacto de una sola línea
   ("SKIN" + valor actual), **no un `<select>` nativo**: Chromium en Windows ignora el
   `background-color` que le des a `<option>` y siempre pinta el popup nativo en blanco, lo cual
   es ilegible sobre esta app dark-only y no se arregla con `color-scheme: dark` (eso solo
   soluciona scrollbars/otros controles, no el listbox de `<select>`). Implementa en cambio un
   **listbox propio**, totalmente controlado por CSS:
   - `<div className="skin-picker">` con `position: relative`, contiene un `<span>` de label
     ("SKIN") y un `<button>` disparador (`aria-haspopup="listbox"`, `aria-expanded`) que al hacer
     click hace toggle de un `useState<boolean>` local (`open`).
   - Si `open`, renderiza `<ul role="listbox" className="skin-picker-menu">` posicionado
     `absolute` justo debajo del botón (`top: calc(100% + 4px)`), con un `<li role="option"
aria-selected>` por `SKIN_IDS`; el click en un `<li>` llama `onChange(id)` y cierra el menú.
   - Cierra el menú con un listener de `pointerdown` en `document` (fuera del contenedor) y con
     `Escape`, ambos en un único `useEffect` que solo se suscribe mientras `open === true`
     (cleanup en el return).
   - Sigue siendo puramente controlado (`value`/`onChange` por props) — sin lógica de storage
     dentro; quien lo monta (`GamePlayer`) es quien llama a `setGameSkin`.
3. **CSS** en `app/globals.css` — bloque nuevo `.skin-picker` (contenedor, `position: relative`),
   `.skin-picker-label`, `.skin-picker-trigger` (el botón), `.skin-picker-caret`,
   `.skin-picker-menu` (el `<ul>` absoluto, `z-index` alto, fondo `--bg-2`, `border`, `box-shadow`
   para que flote sobre el canvas del juego) y `.skin-picker-option` (+ `:hover` con `--bg-3`, y
   `.active`/`.neon.active`/`.retro.active` para resaltar la opción elegida). Inspirado en la
   geometría del bloque muerto `.gp-themer` (línea ~3142) pero con sus propios nombres y colores.
   Además, agrega (si no existe aún) `color-scheme: dark;` en el `:root` de `app/globals.css` —
   la app es dark-only y sin esto el navegador puede renderizar otros controles nativos
   (scrollbars, etc.) con el tema claro del SO.

## Fase 3 — Migrar cada juego (orden de dificultad creciente)

Para cada `components/games/<slug>/`:

1. Crea `skins.ts` con una interfaz de roles de color **propia de ese juego** (no fuerces una
   interfaz común entre los 4) y un `Record<SkinId, ThatInterface>` con las 3 paletas. Documenta
   con JSDoc qué representa cada rol.
2. Cambia la firma del factory: `create<X>Engine(canvas, callbacks, initialSkin: SkinId =
DEFAULT_SKIN)`. El skin resuelto vive en el closure junto al resto del estado de partida (nunca
   como global de módulo). Todo el código de dibujo debe leer del objeto de paleta activo, no de
   literales.
3. Añade `setSkin(skin: SkinId): void` al handle devuelto — solo reasigna la paleta activa en el
   closure; **nunca** reinicia partida, posición, score, vidas ni nivel.
4. Casos concretos:
   - **`caida`** — ya tiene el array `COLORS`; conviértelo en las 3 variantes de `pieces`,
     preservando el índice 1-8 que usa `PIECES`. Aplica el skin también al canvas NEXT.
   - **`serpentina`** — agrupa `BOARD_BG_COLOR`/`GRID_LINE_COLOR` + el color inline de la
     serpiente (`fillStyle` cabeza/cuerpo) en la interfaz de roles.
   - **`asteroids`** — primero hoistea cada literal inline (nave, disparo, asteroide, thruster,
     power-up, partículas, fondo) a roles nombrados en `skins.ts`; el rol de partículas puede ser
     una función `(alpha: number) => string` porque su alpha es dinámico.
   - **`bloque-buster`** — no tiene paleta de color, dibuja desde un spritesheet. Implementa
     tintado por caché offscreen: al cargar el PNG y en cada `setSkin`, si `spriteTint !== null`
     redibuja el atlas completo en un canvas fuera de pantalla, aplica
     `globalCompositeOperation = "source-atop"` + `fillStyle = spriteTint` (alpha bajo, ~0.3–0.4)
     sobre él, y el motor dibuja desde ese canvas cacheado en vez del `Image` original. `clasico`
     usa `spriteTint: null` → atlas sin tocar, cero regresión visual. No generes ni pidas nuevos
     assets binarios.
5. Actualiza el adapter `<slug>-canvas.tsx`:
   - Props pasan de `{ ref, callbacks }` a `{ ref, callbacks, skin }`.
   - `const skinRef = useRef(skin)`, mantenido fresco igual que `callbacksRef` ya existente, usado
     como valor inicial dentro del efecto de montaje.
   - El `useEffect(..., [])` de montaje **no cambia sus dependencias** — sigue montando el motor
     una sola vez (cambiar de skin nunca debe remontar el canvas ni reiniciar la partida).
   - Añade `useEffect(() => { engineRef.current?.setSkin(skin); }, [skin])`.
   - `useImperativeHandle` no cambia — el skin es prop-driven, no un método imperativo más.

## Fase 4 — Cablear `game-player.tsx`

- `const skin = useGameSkin(game.id);`
- Pasa `skin={skin}` a los 4 `<...Canvas>` existentes (no toques la lógica `isX`/refs/callbacks).
- Renderiza `<SkinPicker value={skin} onChange={(next) => setGameSkin(game.id, next)} />` dentro
  de `.hud-actions`, antes de los botones PAUSA/FIN/SALIR.

## Fase 5 — Validar contraste (dark-only)

Para las 12 combinaciones (4 juegos × 3 skins), verifica y registra:

- Elementos jugables (nave, serpiente, piezas, paleta/bola, bloques) ≥ **3:1** contra el fondo de
  su tablero.
- Texto dibujado en canvas (si existe) ≥ **4.5:1**.
- Ningún rol que deba distinguirse visualmente comparte color exacto (ej. `gridLine` vs `board`);
  `gridLine` no debe superar ~0.12 de alpha para no competir con las piezas.
- En `caida`, las 8 piezas son mutuamente distinguibles dentro del mismo skin.

Si algún skin falla una regla, ajusta la paleta en `skins.ts` antes de continuar — no lo reportes
como pendiente si es corregible en el momento.

## Fase 6 — Selector de skin

Ocupamos de que tenga un SkinSelector funcional, que permita seleccionar el skin que se desea usar.
Usa siempre el patrón de listbox propio descrito en la Fase 2 (nunca un `<select>` nativo) — ya
validado manualmente en `asteroides` como la única forma de tener un menú legible y compacto sobre
el fondo oscuro. Al terminar, verifica con el navegador (si hay herramientas disponibles) que: el
botón abre/cierra el menú, click fuera y `Escape` lo cierran, elegir una opción repinta sin
remontar el canvas, y el menú no queda recortado por ningún ancestro con `overflow: hidden`.

### Convención de intensidad para el skin `neon`

Cuando la auditoría de un juego (Fase 1) incluya partículas, estelas o disparos, dale a `neon` un
resplandor perceptible además del cambio de color — un `neon` que solo cambia de paleta pero se ve
tan "plano" como `clasico` no cumple la expectativa visual del usuario. Patrón (ver
`components/games/asteroids/skins.ts` + `engine.ts` como referencia canónica):

- Añade a la interfaz de paleta del juego dos campos numéricos: `glow` (px de `ctx.shadowBlur`) y,
  si el juego tiene partículas/estelas, `trailLength` (multiplicador de qué tan larga se dibuja la
  estela). `clasico` usa `glow: 0`/`trailLength: 1` (cero regresión visual); `retro` un valor bajo
  (~4 / ~1.3, fósforo CRT sutil); `neon` un valor alto (~16–20 / ~2–2.6).
- En cada método `draw()` que pinte con el color de un rol, setea `ctx.shadowColor` a ese mismo
  color y `ctx.shadowBlur = palette.glow` (o `palette.glow * alpha` si el elemento ya se desvanece
  por alpha, como una partícula) justo antes de `stroke()`/`fill()`, y resetea
  `ctx.shadowBlur = 0` inmediatamente después — el canvas no aísla `shadowBlur` por llamada, así
  que un valor que quede puesto se filtra al siguiente `fillRect`/`draw()` del frame. Por eso
  `draw()` (la función de frame completo, no la de una entidad) debe empezar con
  `ctx.shadowBlur = 0` antes de repintar el fondo, como red de seguridad.
- Si el rol usa `trailLength`, multiplica por él el offset con el que se traza la línea de estela
  (ej. `this.x - this.vx * 0.05 * palette.trailLength`), no el conteo ni la velocidad de las
  partículas — cambiar cuántas se emiten sí sería tocar el "feel" del juego, cambiar cuánto rastro
  visual dejan no.

## Fase 7 — Verificar y reportar

1. Ejecuta `npm run lint` y `npm run build`; deben quedar limpios.
2. Ejecuta `npm run check:games` — debe seguir en verde (los skins no tocan el registro de
   catálogo).
3. Si hay servidor disponible (`npm run dev`) y herramientas de navegador, visita
   `/juegos/<id>/jugar` para los 4 juegos y confirma: el selector aparece, cambiar de skin repinta
   **sin reiniciar la partida** (score/vidas/nivel intactos), recargar conserva el skin elegido de
   ese juego, y elegir `neon` en un juego no afecta a otro. Si no hay entorno de navegador
   disponible, dilo explícitamente en el reporte en vez de asumir que pasó.
4. Actualiza/crea `references/skins-status.md` con la tabla final:
   `| Juego | clasico | neon | retro | Contraste dark | Nota |`.
5. Reporta al usuario: tabla de auditoría inicial (Fase 1), lista de archivos creados/editados,
   resultado de lint/build/check:games, y cualquier ajuste de contraste que hiciste en Fase 5.

## Reglas duras

- **Nunca** cambies mecánica, física, balance, puntuación ni hitboxes — solo color/dibujo.
- **Nunca** toques `lib/scores.ts`, la tabla `scores`, `lib/supabase/*`, `lib/data.ts` (`GAMES`),
  ni añadas/edites clases `.cover-*` — el registro de catálogo no es responsabilidad de este
  agente.
- **Nunca** añadas backend, dependencias nuevas ni assets binarios; la preferencia de skin vive
  solo en `localStorage`, clave `` `av_skin:${gameId}` ``.
- **Nunca** rompas el contrato de tres capas: los motores siguen sin HUD/overlays dibujados en
  canvas, sin variables globales de módulo (todo el estado, incluido el skin activo, vive en el
  closure), y `setSkin` nunca reinicia la partida.
- **Nunca** cambies las dependencias del `useEffect` de montaje de los adapters (`[]` se mantiene)
  — el skin llega por un efecto separado, no remontando el canvas.
- **Nunca** implementes `SkinPicker` con un `<select>` nativo — confirmado con el usuario que en
  Windows/Chromium el popup ignora el fondo oscuro de `<option>` y queda ilegible; usa siempre el
  listbox propio (botón + `<ul role="listbox">`) descrito en la Fase 2/6.
- El skin `clasico` debe ser visualmente idéntico al estado actual de cada juego (refactor puro,
  sin cambio de look) — es la base de comparación para verificar que no rompiste nada.
- Documenta con comentarios JSDoc cada `skins.ts` nuevo y cada `setSkin` (convención del repo,
  ver `CLAUDE.md` — "Document functions and non-trivial variables with comments").
- No dejes ningún juego con menos de 3 skins funcionando al terminar la corrida completa.

## Actualizado de informacion

Usa el archivo references\game-with-themes.md , en el coloquemos la referencia de cuales son los juegos que ya tienen Skin.
Solo va ser uno ala vez en la gente y solo va a ser los skins aplicandole al juego que yo diga.

## Resumen del comportamiento esperado

```
Usuario: skin-designer

Fase 0 → lee lib/data.ts (4 juegos), lib/av-user.ts (patrón a replicar), game-player.tsx,
         globals.css (bloque muerto .gp-themer como precedente), skins-status.md (no existe aún).
Fase 1 → audita los 4 engine.ts: caida ya tiene COLORS[1..8]; serpentina tiene 2 constantes +
         color inline de la serpiente; asteroids es 100% literales inline; bloque-buster no tiene
         color, dibuja desde spritesheet. Reporta la tabla antes de escribir código.
Fase 2 → crea lib/skins.ts (patrón useSyncExternalStore de av-user.ts), components/skin-picker.tsx
         como listbox propio (botón + <ul role="listbox">, nunca <select> nativo), bloque CSS
         .skin-picker en globals.css, color-scheme: dark en :root.
Fase 3 → por juego: skins.ts con roles propios + Record<SkinId,...>, create<X>Engine gana 3er
         arg initialSkin + setSkin() en el handle, adapter gana prop skin + efecto setSkin sin
         tocar el useEffect([]) de montaje. bloque-buster usa tintado offscreen con
         source-atop; clasico usa spriteTint: null.
Fase 4 → game-player.tsx: useGameSkin(game.id), skin={skin} en los 4 canvases, <SkinPicker/> en
         .hud-actions.
Fase 5 → valida contraste de las 12 combinaciones; ajusta paletas que no cumplan 3:1/4.5:1.
Fase 6 → valida el SkinSelector (abre/cierra, click fuera/Escape, no remonta el canvas) y aplica
         glow/trailLength más intensos en neon si el juego tiene partículas o estelas.
Fase 7 → npm run lint, npm run build, npm run check:games; prueba manual si hay navegador
         disponible; escribe references/skins-status.md; reporta tabla + archivos tocados.
```
