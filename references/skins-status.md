# Estado de skins por juego

Auditoría y estado de la infraestructura de skins (`lib/skins.ts`, `components/skin-picker.tsx`,
bloque `.skin-picker` en `app/globals.css`). Se implementa un juego a la vez, bajo pedido
explícito.

| Juego (id)      | clasico | neon | retro | Contraste dark            | Nota                                                                 |
| ---------------- | -------- | ------| ------ | ---------------------------| -----------------------------------------------------------------------|
| `asteroides`    | ✅       | ✅   | ✅    | Verificado (ver detalle)  | `components/games/asteroids/skins.ts`, engine + adapter migrados      |
| `caida`         | —        | —    | —     | —                          | Pendiente — no se ha tocado (ya tiene `COLORS[1..8]` listo para migrar)|
| `bloque-buster` | —        | —    | —     | —                          | Pendiente — dibuja desde spritesheet, requiere tintado offscreen       |
| `serpentina`    | —        | —    | —     | —                          | Pendiente — constantes de tablero sueltas + color inline de serpiente |
| `frogger`       | ✅       | ✅   | ✅    | Verificado (ver detalle)  | `components/games/frogger-skins.ts`, `FroggerGame.tsx` migrado (componente monolítico, sin `engine.ts`/adapter separados) |

## Detalle asteroides

Roles de color (`AsteroidsPalette` en `components/games/asteroids/skins.ts`): `background`,
`ship`, `thruster`, `bullet`, `asteroid`, `powerUp`, `particle(alpha)`.

- **clasico** — idéntico al look previo a la migración (blanco/negro, propulsor naranja,
  power-up cian). Base de comparación de regresión visual.
- **neon** — fondo casi negro con tinte frío (`#02010a`), nave cian (`#00f5ff`), disparo amarillo
  (`#f5ff00`), asteroides magenta (`#ff006e`), power-up verde (`#39ff14`), propulsor naranja.
  Todos los roles con hue distinto entre sí, ≥3:1 contra el fondo.
- **retro** — paleta tipo fósforo verde/ámbar de vector arcade clásico: nave `#33ff33`,
  asteroides `#22cc22` (verde más apagado, distinguible por luminosidad), disparo/power-up ámbar
  `#ffcc00`, propulsor naranja. ≥3:1 contra fondo negro.

Infraestructura creada (compartida, lista para reusar en los otros 3 juegos cuando se pidan):

- `lib/skins.ts` — `SKIN_IDS`, `DEFAULT_SKIN`, `SKIN_LABELS`, `useGameSkin(gameId)`,
  `setGameSkin(gameId, skin)`. Patrón `useSyncExternalStore` calcado de `lib/av-user.ts`, clave
  `av_skin:<gameId>`, evento `av_skin-change`.
- `components/skin-picker.tsx` — chips controlados (`value`/`onChange`), sin lógica de storage.
- `app/globals.css` — bloque `.skin-picker` (inspirado en `.gp-themer` muerto, nombres/colores
  propios `clasico|neon|retro`).

Migración de asteroids:

- `components/games/asteroids/skins.ts` (nuevo).
- `components/games/asteroids/engine.ts` — `createAsteroidsEngine(canvas, callbacks,
initialSkin = DEFAULT_SKIN)`, paleta activa en el closure (`let palette`), todos los `fillStyle`/
  `strokeStyle` antes literales ahora leen de `palette.*`, `setSkin(skin)` añadido al
  `AsteroidsHandle` (solo reasigna `palette`, nunca reinicia partida).
- `components/games/asteroids/asteroids-canvas.tsx` — prop `skin: SkinId` añadida, `skinRef`
  (mismo patrón que `callbacksRef`) usado como skin inicial dentro del efecto de montaje
  (`useEffect(..., [])` sin cambiar sus dependencias), efecto nuevo `useEffect(() => {
engineRef.current?.setSkin(skin); }, [skin])`.
- `components/game-player.tsx` — `useGameSkin(game.id)`, `<SkinPicker>` renderizado en
  `.hud-actions` solo para `isAsteroides`, prop `skin={skin}` pasada a `<AsteroidsCanvas>`.

Verificación: `npm run lint` limpio, `npm run build` limpio, `npm run check:games` en verde
(no se tocó `lib/data.ts` ni la tabla `games`). No se probó manualmente en navegador (no había
herramienta de navegador disponible en esta corrida); se recomienda validar en `/juegos/asteroides/jugar`
que: el selector aparece, cambiar de skin repinta sin reiniciar la partida (score/vidas/nivel
intactos), recargar conserva el skin elegido, y no afecta a otros juegos (sin skins aún).

## Detalle frogger

`components/games/FroggerGame.tsx` es un componente monolítico (motor + render + HUD interno en
canvas, decisión explícita de `specs/game-jam/frogger/01-frogger-core.md`), sin `engine.ts` ni
`<slug>-canvas.tsx` separados. La paleta se creó en `components/games/frogger-skins.ts` (colocado
junto al componente, no en una subcarpeta) e importada directamente.

Roles de color (`FroggerPalette`): fondos por zona (`bgRoad`, `bgGoalRow`, `bgRiver`,
`bgSafeRow`), boca destino (`goalEmpty`, `goalFilled`, `goalBorder`, `goalFlag`), entidades de
carretera/río (`carColors[3]`, `truckBody`, `truckCab`, `carWheel`, `logBody`, `logGrain`,
`turtleBody`, `turtleSubmerged`), rana (`frogBody`, `frogEyeWhite`, `frogEyePupil`), HUD interno
(`hudText`, `livesActive`, `livesInactive`, `timerHigh/Mid/Low`) y `glow` (shadowBlur aplicado a
rana, boca alcanzada y vida activa; Frogger no tiene partículas/estelas, así que no se agregó
`trailLength`).

- **clasico** — idéntico a los literales previos (fondo negro, río azul oscuro, mediana/salida
  verde oscuro, rana/boca verde `#00ff88`, coches rojo/amarillo/azul). Base de comparación de
  regresión visual, `glow: 0`.
- **neon** — fondo casi negro con tinte violeta/azul, rana cian `#00f5ff`, coches
  magenta/amarillo/cian, camión lavanda, tronco ámbar, tortuga y bandera de meta verde `#39ff14`,
  borde de meta magenta `#ff00ea`, HUD amarillo. `glow: 16` (resplandor perceptible en rana, meta
  alcanzada y vida activa).
- **retro** — fósforo verde/ámbar de CRT clásico: rana/tortuga verde `#33ff33`, camión verde
  apagado `#22cc22` (distinguible por luminosidad), coches ámbar/verde/cian, tronco ámbar oscuro,
  HUD ámbar `#ffcc00`. `glow: 4` (sutil).

Migración:

- `components/games/frogger-skins.ts` (nuevo) — `FroggerPalette`, `FROGGER_SKINS`,
  `getFroggerPalette(skin)`.
- `components/games/FroggerGame.tsx` — prop `skin: SkinId` añadida a `FroggerGameProps`;
  `skinRef` (mismo patrón que `callbacksRef`) usado como skin inicial dentro del efecto de montaje
  (`useEffect(..., [])` sin cambiar sus dependencias, ya que engine y adapter son el mismo
  componente); `palette` vive como variable `let` en el closure del efecto de montaje junto al
  resto del estado de partida; `apiRef.current.setSkin` (interno, no expuesto en
  `FroggerGameHandle`) solo reasigna `palette`, nunca reinicia partida; efecto nuevo
  `useEffect(() => { skinRef.current = skin; apiRef.current.setSkin(skin); }, [skin])`. `draw()`
  ahora lee todos los `fillStyle`/`strokeStyle` desde `palette.*` y empieza con
  `ctx.shadowBlur = 0` como red de seguridad antes de repintar el fondo.
- `components/game-player.tsx` — `<SkinPicker>` renderizado en `.hud-actions` para
  `isAsteroides || isFrogger`, prop `skin={skin}` pasada a `<FroggerGame>`.
- `references/game-with-themes.md` — `frogger` marcado como "Sí".

Verificación: `npm run lint` limpio, `npm run build` limpio, `npm run check:games` en verde (no
se tocó `lib/data.ts` ni la tabla `games`). Se levantó `npm run dev` (puerto 3001) y se confirmó
con `curl` que `/juegos/frogger/jugar` responde 200 y el HTML incluye el marcado
`.skin-picker`; no se validó interactivamente en un navegador real (sin herramienta de
navegador/Playwright disponible en esta corrida) — se recomienda una pasada manual confirmando
que el selector abre/cierra, click fuera y Escape lo cierran, cambiar de skin repinta sin
reiniciar la partida (score/vidas/nivel intactos) y recargar conserva el skin elegido.
