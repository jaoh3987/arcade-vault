# Juegos de Arcade Vault

Catálogo completo definido en `lib/data.ts`. Un juego se considera **jugable** cuando tiene un flag `isX` en `components/game-player.tsx` que activa su motor real (patrón de tres capas: `engine.ts` → `<slug>-canvas.tsx` → `game-player.tsx`). Desde `spec 11`, `GAMES` solo contiene juegos jugables — no hay más mocks en el catálogo.

## Jugables (4/4)

| Juego (id)      | Título UI  | Categoría | Spec                                | Carpeta motor                     |
| -----------------| ------------| -----------| -------------------------------------| -----------------------------------|
| `asteroides`    | ASTEROIDES | SHOOTER   | `specs/06-asteroids-jugable.md`     | `components/games/asteroids/`     |
| `caida`         | TETRIX     | PUZZLE    | `specs/08-tetris-caida-jugable.md`  | `components/games/caida/`         |
| `bloque-buster` | ARKANOID   | ARCADE    | `specs/09-bloque-buster-jugable.md` | `components/games/bloque-buster/` |
| `serpentina`    | SNAKE      | ARCADE    | `specs/10-serpentina-jugable.md`    | `components/games/serpentina/`    |

## Juegos retirados del catálogo (assets CSS conservados)

Desde `specs/11-catalogo-juegos-reales-tabla-games.md`, el catálogo (`GAMES` en `lib/data.ts`) solo contiene juegos jugables de verdad. Los 4 que antes aparecían como mock se retiraron de `GAMES`, de `/biblioteca`, del landing y de las pestañas de `/salon-de-la-fama`; sus rutas `/juegos/<id>` y `/juegos/<id>/jugar` devuelven 404.

| Juego (id retirado) | Título UI   | Categoría | Descripción corta                                               |
| -------------------- | ----------- | --------- | ------------------------------------------------------------------ |
| `gloton`             | GLOTÓN      | ARCADE    | Devora puntos y escapa de los fantasmas (tipo Pac-Man).             |
| `invasores`          | INVASORES   | SHOOTER   | Defiende el planeta de filas alienígenas (tipo Space Invaders).    |
| `ranaria`            | RANARIA     | ARCADE    | Cruza la autopista de pixeles (tipo Frogger).                       |
| `duelo-pixel`        | DUELO PIXEL | VERSUS    | Dos paletas, una pelota (tipo Pong).                                |

Sus entradas completas de `GAMES` quedan copiadas verbatim en el apéndice de `specs/11-catalogo-juegos-reales-tabla-games.md` para restaurarlas por copy-paste. Las clases CSS (`cover-glot`, `cover-invaders`, `cover-rana`, `cover-duelo`) siguen en `app/globals.css`, sin usarse, listas para reactivarse.

Para implementar cualquiera de estos, usar `/spec-juego <carpeta|id>` sobre su fuente vanilla JS en `references/started-games/` (si existe) para generar la spec correspondiente, y luego registrar el juego en las 3 fuentes que deben coincidir (`GAMES`, tabla `games` de Supabase vía migración, clase `.cover-*`) — ver sección Architecture de `CLAUDE.md`.

## Infraestructura de plataforma (no son juegos, pero los soportan)

- **Leaderboard global** — tabla `scores` en Supabase, spec `07-leaderboard-global-tabla-juegos.md`, helpers en `lib/scores.ts`.
- **Registro del catálogo** — tabla `games` en Supabase (registro espejo de `GAMES`, con `scores.game_id` referenciada por FK), spec `11-catalogo-juegos-reales-tabla-games.md`. Verificar con `npm run check:games`.
- **Contacto vía Resend** — specs `03-contacto-resend.md` y `04-email-contacto-html.md`.
- **MVP visual / landing** — specs `01-mvp-visual.md` y `02-home-landing.md`.
- **Conexión Supabase** — spec `05-supabase-conexion-base.md`.
