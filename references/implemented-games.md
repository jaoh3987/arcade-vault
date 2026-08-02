# Juegos de Arcade Vault

Catálogo completo definido en `lib/data.ts`. Un juego se considera **jugable** cuando tiene un flag `isX` en `components/game-player.tsx` que activa su motor real (patrón de tres capas: `engine.ts` → `<slug>-canvas.tsx` → `game-player.tsx`). Desde `spec 11`, `GAMES` solo contiene juegos jugables — no hay más mocks en el catálogo.

## Jugables (5/5)

| Juego (id)      | Título UI  | Categoría | Spec                                              | Carpeta motor                        |
| ----------------| ---------- | --------- | -------------------------------------------------- | ------------------------------------- |
| `asteroides`    | ASTEROIDES | SHOOTER   | `specs/06-asteroids-jugable.md`                    | `components/games/asteroids/`         |
| `caida`         | TETRIX     | PUZZLE    | `specs/08-tetris-caida-jugable.md`                 | `components/games/caida/`             |
| `bloque-buster` | ARKANOID   | ARCADE    | `specs/09-bloque-buster-jugable.md`                | `components/games/bloque-buster/`     |
| `serpentina`    | SNAKE      | ARCADE    | `specs/10-serpentina-jugable.md`                   | `components/games/serpentina/`        |
| `frogger`       | FROGGER    | ARCADE    | `specs/14-frogger-velocidad-hud.md` (base: `specs/game-jam/frogger/01-frogger-core.md`) | `components/games/FroggerGame.tsx` (excepción: componente monolítico, sin `engine.ts`/adapter separados) |

Para registrar un juego nuevo, ver la sección Architecture de `CLAUDE.md`: hay que sincronizar 3 fuentes (`GAMES` en `lib/data.ts`, fila en la tabla `games` de Supabase vía migración, clase `.cover-*` en `app/globals.css`), verificable con `npm run check:games`. Usar `/spec-juego <carpeta|id>` sobre la fuente vanilla JS en `references/started-games/` para generar la spec antes de implementar.

## Infraestructura de plataforma (no son juegos, pero los soportan)

- **Leaderboard global** — tabla `scores` en Supabase, spec `07-leaderboard-global-tabla-juegos.md`, helpers en `lib/scores.ts`.
- **Registro del catálogo** — tabla `games` en Supabase (registro espejo de `GAMES`, con `scores.game_id` referenciada por FK), spec `11-catalogo-juegos-reales-tabla-games.md`. Verificar con `npm run check:games`.
- **Contacto vía Resend** — specs `03-contacto-resend.md` y `04-email-contacto-html.md`.
- **MVP visual / landing** — specs `01-mvp-visual.md` y `02-home-landing.md`.
- **Conexión Supabase** — spec `05-supabase-conexion-base.md`.
