# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault — a platform to play retro arcade games online and compete for high scores (per README.md, in Spanish). No longer a scaffold: it has a full retro-arcade UI, five playable games (Asteroids/"Asteroides", Tetris/"Caída", Breakout/"Bloque Buster", Snake/"Serpentina", Frogger), a per-game skin system, on-screen touch controls, a Supabase-backed global leaderboard, and a contact form via Resend.

Built with Spec Driven Design using the `/spec` and `/spec-impl` workflow from the [fernando-skills](https://github.com/Klerith/fernando-skills) skill pack (installed via `npx skills@latest add Klerith/fernando-skills`). All design lives in `specs/` (specs 01–15, plus one-off game designs under `specs/game-jam/<slug>/`; `specs/.spec-config.yml` sets `AutoCreateBranch: true`). **Always look in `specs/` before implementing** — features that seem new usually already have a spec, and new features should get a spec first.

## Skills

- Usa siempre `/frontend-design` para diseñar antes de implementar las interfaces de usuario y obtener una propuesta de diseño con imágenes, tipografía, estilos, etc.
- `/spec` y `/spec-impl` (`.claude/skills/spec/`, `.claude/skills/spec-impl/`) — flujo general de Spec Driven Design (crear spec → aprobar → implementar).
- `/spec-juego <carpeta|id>` (`.claude/skills/spec-juego/`) — genera la spec para portar un juego vanilla JS de `references/started-games/` al patrón de tres capas (engine → canvas adapter → GamePlayer). Úsalo antes de hacer jugable un juego del catálogo que hoy es mock; nunca escribe código de juego, solo la spec.
- `/spec-impl-game <spec>` (`.claude/skills/spec-impl-game/`) — igual que `/spec-impl` (busca en `specs/` y también en `specs/game-jam/<slug>/`, valida estado "Aprobado", crea rama, implementa paso a paso), pero al terminar encadena en secuencia (nunca en paralelo) los subagentes `skin-designer` y luego `mobile-porter` acotados al juego/ruta del spec. Úsalo en vez de `/spec-impl` cuando el spec registra o modifica un juego jugable.

## Agents

Una línea por agente; el detalle completo (alcance, prohibiciones, flujo) vive en su archivo de definición — consúltalo antes de invocar el agente si necesitas más contexto.

- `game-planner` — propone el próximo juego a añadir al catálogo, con memoria de sugerencias previas. Bitácora: `references/game-suggestions-todo.md`. → `.claude/agents/game-planner.md`
- `game-jam` — diseña un juego original desde un tema libre y deja sus specs en `specs/game-jam/<slug>/`. → `.claude/agents/game-jam.md`
- `skin-designer` — garantiza al menos 3 skins (clasico/neon/retro) por juego jugable. Bitácora: `references/skins-status.md`. → `.claude/agents/skin-designer.md`
- `mobile-porter` — audita e implementa el responsive móvil del resto de la app, una ruta por corrida. Bitácora: `references/mobile-status.md`. → `.claude/agents/mobile-porter.md`
- `game-performance-booster` — audita e implementa el rendimiento de un juego, uno por corrida. Bitácora: `references/performance-status.md`. → `.claude/agents/game-performance-booster.md`
- `security-auditor` — audita la postura de seguridad de app y base de datos, un área por corrida; arregla lo de bajo riesgo, escala lo que toca RLS/Auth/datos. Bitácora: `references/security-status.md`. → `.claude/agents/security-auditor.md`

Flujo típico de juego nuevo: `game-planner` → `/spec-juego` (o `game-jam` si no hay fuente vanilla que portar) → `/spec-impl-game`.

## Commands

- `npm run dev` — start the dev server (Next.js App Router)
- `npm run build` — production build
- `npm run start` — run the production build
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript rules)
- `npm run check:games` — verifies `GAMES` in `lib/data.ts` and the Supabase `games` table agree

No test runner is configured yet.

## Code style

- A `PostToolUse` hook (`.claude/hooks/format-on-create.mjs`, registered in `.claude/settings.json`) auto-runs Prettier (and ESLint `--fix` for JS/TS files) on every file written or edited. Formatting is handled automatically — don't hand-format.
- Document functions and non-trivial variables with comments (JSDoc-style for TS/JS) as you write them. This is a convention, not something the hook can enforce — it requires understanding what the code does.

## Architecture

- **App Router only** (`app/`) — no Pages Router. Routes: `/` (landing), `/biblioteca` (game library with search/filters and grid/table views), `/juegos/[id]` (game detail + leaderboard), `/juegos/[id]/jugar` (playable screen), `/salon-de-la-fama` (global Hall of Fame), `/acerca-de` (about + contact form with a `actions.ts` server action sending HTML email via Resend), `/login` (mock login, `localStorage`-based via `lib/av-user.ts`).
- **Game catalog** lives in `GAMES` in `lib/data.ts`, keyed by `id` (slug) — this is the source of truth the UI reads from, not Supabase. Only the 5 playable games are listed there (spec 11 removed the mock placeholders). Registering a new game requires 3 steps kept in sync: (1) an entry in `GAMES`, (2) a matching row in the Supabase `games` table (added via migration — `scores.game_id` has a foreign key to `games.id`, so saving a score for an unregistered game fails), and (3) a `.cover-*` class in `app/globals.css`. Run `npm run check:games` to verify `GAMES` and the `games` table agree.
- **Playable games follow a strict three-layer pattern** (canonical reference: spec 06 / `components/games/asteroids/`):
  1. `components/games/<slug>/engine.ts` — framework-free factory `create<Name>Engine(canvas, callbacks)`; all state in the closure (no module globals), no HUD/overlays drawn on canvas, observable state exits via callbacks, exposes `setPaused`/`forceGameOver`/`restart`/`resize`/`destroy`.
  2. `components/games/<slug>/<slug>-canvas.tsx` — `"use client"` adapter: mounts the engine once, keeps callbacks fresh via a `callbacksRef`, wires a `ResizeObserver` → `engine.resize`, cleans up on unmount, and exposes a subset of the handle via `useImperativeHandle`.
  3. `components/game-player.tsx` — one `isX = game.id === "<slug>"` flag per real game; swaps the mock arena for the canvas, wires HUD state and the PAUSA/FIN/JUGAR DE NUEVO buttons.
     Frogger (`components/games/FroggerGame.tsx`) is a historical exception — engine and canvas live in one monolithic component. Don't replicate it; new games follow the 3-layer split.
- **Scores/leaderboard are generic by `game.id`** since spec 07: table `scores` in Supabase, helpers in `lib/scores.ts` (`saveScore`, `getTopScores`, `formatScoreDate`), clients in `lib/supabase/{client,server}.ts` (`@supabase/ssr`). Porting a new game must NOT touch persistence — only the engine + integration vary.
- **Skins** (specs 06/13 origin, generalized since): `lib/skins.ts` exposes `SKIN_IDS = ["clasico", "neon", "retro"]`, `useGameSkin(gameId)`/`setGameSkin(gameId, skin)` (`useSyncExternalStore` over `localStorage` key `av_skin:<gameId>`, same pattern as `lib/av-user.ts`). `components/skin-picker.tsx` renders the selector (prop-driven — switching skin never resets the run); each game exposes its own palette (e.g. `components/games/asteroids/skins.ts`, `components/games/frogger-skins.ts`). Currently wired end-to-end only for `asteroides` and `frogger`; status in `references/skins-status.md`.
- **Touch controls** (specs 12/13): `components/games/gamepad/actions.ts` defines the shared `GameAction` vocabulary (`left|right|up|down|a|b`) and, per `game.id`, an `ACTION_MAPS` entry with a behavior per action (`hold|tap|repeat|off`); `components/games/gamepad/touch-gamepad.tsx` renders the on-screen pad from that map. A game missing from `ACTION_MAPS` falls back to `ALL_OFF` (dead pad).
- Static game assets (spritesheets, etc.) go in `public/games/<slug>/`; original vanilla JS sources being ported live in `references/started-games/`.
- Path alias `@/*` maps to the repo root (`tsconfig.json`).
- Styling via Tailwind CSS v4 through `@tailwindcss/postcss` (see `postcss.config.mjs`); no `tailwind.config` file (v4 uses CSS-based config). The retro arcade theme (fonts, neon palette, `.game-arena`, scanlines, etc.) is custom CSS in `app/globals.css`.
- TypeScript strict mode is on.

When implementing a new game, add it to `GAMES` and build it under `components/games/<slug>/` following the pattern of the existing games — see `references/implemented-games.md` for what's implemented and how. Other tracked reference docs, each maintained by the matching agent above: `references/skins-status.md` / `references/game-with-themes.md` (skins), `references/mobile-status.md` (mobile-porter), `references/performance-status.md` (game-performance-booster), `references/game-suggestions-todo.md` (game-planner).

## Services & environment

- **Supabase** — leaderboard persistence. Also available as an MCP server (`.mcp.json`, project `mbrtzdbvvjcgjkqgrllm`) for inspecting tables, running SQL and migrations. There is no `supabase/`/`migrations/` folder in the repo — schema changes are applied directly via the MCP `apply_migration` tool. Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Resend** — contact-form email from `/acerca-de`. Env vars: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`.
- Copy `.env.example` to `.env.local` (never commit `.env.local`).

## Version note

This repo pins `next@16.2.10` and `react@19.2.4` — versions newer than your training data, with breaking API/convention changes. Before writing framework-facing code (routing, data fetching, caching, server/client component APIs, fonts, images, etc.), read the matching page under `node_modules/next/dist/docs/01-app/` rather than relying on prior knowledge.
