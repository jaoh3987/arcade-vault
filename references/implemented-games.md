# Juegos de Arcade Vault

Catálogo completo definido en `lib/data.ts`. Un juego se considera **jugable** cuando tiene un flag `isX` en `components/game-player.tsx` que activa su motor real (patrón de tres capas: `engine.ts` → `<slug>-canvas.tsx` → `game-player.tsx`). El resto se muestra en la biblioteca pero usa la arena mock.

## Jugables (4/8)

| Juego (id)      | Título UI  | Categoría | Spec                                | Carpeta motor                     |
| -----------------| ------------| -----------| -------------------------------------| -----------------------------------|
| `asteroides`    | ASTEROIDES | SHOOTER   | `specs/06-asteroids-jugable.md`     | `components/games/asteroids/`     |
| `caida`         | TETRIX     | PUZZLE    | `specs/08-tetris-caida-jugable.md`  | `components/games/caida/`         |
| `bloque-buster` | ARKANOID   | ARCADE    | `specs/09-bloque-buster-jugable.md` | `components/games/bloque-buster/` |
| `serpentina`    | SNAKE      | ARCADE    | `specs/10-serpentina-jugable.md`    | `components/games/serpentina/`    |

## Pendientes (mock, sin motor jugable)

| Juego (id)      | Título UI     | Categoría | Descripción corta                                    |
| ---------------- | ------------- | --------- | ------------------------------------------------------ |
| `gloton`          | GLOTÓN        | ARCADE    | Devora puntos y escapa de los fantasmas (tipo Pac-Man). |
| `invasores`       | INVASORES     | SHOOTER   | Defiende el planeta de filas alienígenas (tipo Space Invaders). |
| `ranaria`         | RANARIA       | ARCADE    | Cruza la autopista de pixeles (tipo Frogger).           |
| `duelo-pixel`     | DUELO PIXEL   | VERSUS    | Dos paletas, una pelota (tipo Pong).                    |

Para portar uno de estos, usar `/spec-juego <carpeta|id>` sobre su fuente vanilla JS en `references/started-games/` (si existe) para generar la spec correspondiente antes de implementar.

## Infraestructura de plataforma (no son juegos, pero los soportan)

- **Leaderboard global** — tabla `scores` en Supabase, spec `07-leaderboard-global-tabla-juegos.md`, helpers en `lib/scores.ts`.
- **Contacto vía Resend** — specs `03-contacto-resend.md` y `04-email-contacto-html.md`.
- **MVP visual / landing** — specs `01-mvp-visual.md` y `02-home-landing.md`.
- **Conexión Supabase** — spec `05-supabase-conexion-base.md`.
