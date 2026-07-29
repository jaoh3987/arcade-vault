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
