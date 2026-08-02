# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault — a platform to play retro arcade games online and compete for high scores (per README.md, in Spanish). No longer a scaffold: it has a full retro-arcade UI, four playable games (Asteroids, Tetris/"Caída", Breakout/"Bloque Buster", Snake/"Serpentina"), a Supabase-backed global leaderboard, and a contact form via Resend.

Built with Spec Driven Design using the `/spec` and `/spec-impl` workflow from the [fernando-skills](https://github.com/Klerith/fernando-skills) skill pack (installed via `npx skills@latest add Klerith/fernando-skills`). All design lives in `specs/` (specs 01–11). **Always look in `specs/` before implementing** — features that seem new usually already have a spec, and new features should get a spec first.

## Skills

- Usa siempre `/frontend-design` para diseñar antes de implementar las interfaces de usuario y obtener una propuesta de diseño con imágenes, tipografía, estilos, etc.
- `/spec` y `/spec-impl` — flujo general de Spec Driven Design (crear spec → aprobar → implementar).
- `/spec-juego <carpeta|id>` — skill propio del repo (`.claude/skills/spec-juego/`): genera la spec para portar un juego vanilla JS de `references/started-games/` al patrón de tres capas (engine → canvas adapter → GamePlayer). Úsalo antes de hacer jugable un juego del catálogo que hoy es mock; nunca escribe código de juego, solo la spec.
- `/spec-impl-game <spec>` — skill propio del repo (`.claude/skills/spec-impl-game/`): igual que `/spec-impl` (busca en `specs/` y también en `specs/game-jam/<slug>/`, valida estado "Aprobado", crea rama, implementa paso a paso), pero al terminar encadena en secuencia (nunca en paralelo) los subagentes `skin-designer` y luego `mobile-porter` acotados al juego/ruta del spec. Úsalo en vez de `/spec-impl` cuando el spec registra o modifica un juego jugable.

## Agents

- `game-planner` (`.claude/agents/game-planner.md`) — subagente que decide qué juego debería añadirse después al catálogo: analiza `GAMES`, detecta huecos por categoría/mecánica, investiga candidatos (con búsqueda web) y entrega una recomendación razonada con alternativas descartadas. No escribe código ni specs. Recuerda sugerencias previas en `.claude/agents/game-planner/memory/` y mantiene la bitácora legible `references/game-suggestions-todo.md`. Flujo completo: `game-planner` → (si se acepta) `/spec-juego` → `/spec-impl`.
- `game-jam` (`.claude/agents/game-jam.md`) — subagente que recibe un tema libre y diseña desde cero un juego original (sin fuente vanilla JS que portar) para Arcade Vault, dejando al menos dos specs completos en `specs/game-jam/<slug>/` (`01-<slug>-motor.md` y `02-<slug>-integracion.md`), siguiendo el formato de specs 08/09/10. No escribe código de juego ni toca `lib/data.ts`/`app/globals.css`/`components/`. Flujo completo: `game-jam <tema>` → revisar/aprobar los specs en `specs/game-jam/<slug>/` → `/spec-impl` sobre cada uno.
- `mobile-porter` (`.claude/agents/mobile-porter.md`) — subagente que audita e implementa el responsive móvil del resto de la app (`/`, `/biblioteca`, `/juegos/[id]`, `/salon-de-la-fama`, `/acerca-de`, `/login`), verificando en navegador real con Playwright en viewports de teléfono/tablet, una ruta por corrida. Cierra la auditoría que `specs/12-controles-tactiles-movil.md` aplazó explícitamente. No toca el mando táctil ni la pantalla de juego (`/juegos/[id]/jugar`, ya resuelta por los specs 12/13), ni motores de juego, puntuación o el registro de catálogo. Mantiene bitácora en `references/mobile-status.md`.
- `game-performance-booster` (`.claude/agents/game-performance-booster.md`) — subagente que recibe el slug de un juego (el `id` de `GAMES`) y audita e implementa su rendimiento: mide FPS, frame time, long tasks y memoria en navegador real con Playwright sobre `/juegos/[id]/jugar`, audita el `engine.ts` y el canvas adapter en busca de patrones costosos (reasignación de arrays por frame, `shadowBlur` sin agrupar, paths sin cachear, falta de pooling, colisiones O(n·m)) y aplica optimizaciones quirúrgicas, un juego por corrida. Cierra el trabajo que `specs/15-optimizacion-render-hud.md` dejó explícitamente fuera de alcance (esa spec solo tocó la capa React de `game-player.tsx`). Nunca cambia mecánica, física, balance, puntuación, hitboxes, persistencia, skins ni el registro de catálogo. Mantiene bitácora en `references/performance-status.md`.

## Commands

- `npm run dev` — start the dev server (Next.js App Router)
- `npm run build` — production build
- `npm run start` — run the production build
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript rules)

No test runner is configured yet.

## Code style

- A `PostToolUse` hook (`.claude/hooks/format-on-create.mjs`, registered in `.claude/settings.json`) auto-runs Prettier (and ESLint `--fix` for JS/TS files) on every file written or edited. Formatting is handled automatically — don't hand-format.
- Document functions and non-trivial variables with comments (JSDoc-style for TS/JS) as you write them. This is a convention, not something the hook can enforce — it requires understanding what the code does.

## Architecture

- **App Router only** (`app/`) — no Pages Router. Routes: `/` (landing), `/biblioteca` (game library with search/filters and grid/table views), `/juegos/[id]` (game detail + leaderboard), `/juegos/[id]/jugar` (playable screen), `/salon-de-la-fama` (global Hall of Fame), `/acerca-de` (about + contact form with a `actions.ts` server action sending HTML email via Resend), `/login` (mock login, `localStorage`-based via `lib/av-user.ts`).
- **Game catalog** lives in `GAMES` in `lib/data.ts`, keyed by `id` (slug) — this is the source of truth the UI reads from, not Supabase. Only the 4 playable games are listed there (spec 11 removed the mock placeholders). Registering a new game requires 3 steps kept in sync: (1) an entry in `GAMES`, (2) a matching row in the Supabase `games` table (added via migration — `scores.game_id` has a foreign key to `games.id`, so saving a score for an unregistered game fails), and (3) a `.cover-*` class in `app/globals.css`. Run `npm run check:games` to verify `GAMES` and the `games` table agree.
- **Playable games follow a strict three-layer pattern** (canonical reference: spec 06 / `components/games/asteroids/`):
  1. `components/games/<slug>/engine.ts` — framework-free factory `create<Name>Engine(canvas, callbacks)`; all state in the closure (no module globals), no HUD/overlays drawn on canvas, observable state exits via callbacks, exposes `setPaused`/`forceGameOver`/`restart`/`resize`/`destroy`.
  2. `components/games/<slug>/<slug>-canvas.tsx` — `"use client"` adapter: mounts the engine once, keeps callbacks fresh via a `callbacksRef`, wires a `ResizeObserver` → `engine.resize`, cleans up on unmount, and exposes a subset of the handle via `useImperativeHandle`.
  3. `components/game-player.tsx` — one `isX = game.id === "<slug>"` flag per real game; swaps the mock arena for the canvas, wires HUD state and the PAUSA/FIN/JUGAR DE NUEVO buttons.
- **Scores/leaderboard are generic by `game.id`** since spec 07: table `scores` in Supabase, helpers in `lib/scores.ts` (`saveScore`, `getTopScores`, `formatScoreDate`), clients in `lib/supabase/{client,server}.ts` (`@supabase/ssr`). Porting a new game must NOT touch persistence — only the engine + integration vary.
- Static game assets (spritesheets, etc.) go in `public/games/<slug>/`; original vanilla JS sources being ported live in `references/started-games/`.
- Path alias `@/*` maps to the repo root (`tsconfig.json`).
- Styling via Tailwind CSS v4 through `@tailwindcss/postcss` (see `postcss.config.mjs`); no `tailwind.config` file (v4 uses CSS-based config). The retro arcade theme (fonts, neon palette, `.game-arena`, scanlines, etc.) is custom CSS in `app/globals.css`.
- TypeScript strict mode is on.

When you need to implement a new game, add the game to the list and implement the game in the folder `/components/games/<slug>` follow the pattern of the existing games. (see `references/implemented-games.md`, when you need check witch games are implemneted an d how to implement new ones).

## Services & environment

- **Supabase** — leaderboard persistence. Also available as an MCP server (`.mcp.json`, project `mbrtzdbvvjcgjkqgrllm`) for inspecting tables, running SQL and migrations. Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Resend** — contact-form email from `/acerca-de`. Env vars: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`.
- Copy `.env.example` to `.env.local` (never commit `.env.local`).

## Version note

This repo pins `next@16.2.10` and `react@19.2.4` — versions newer than your training data, with breaking API/convention changes. Before writing framework-facing code (routing, data fetching, caching, server/client component APIs, fonts, images, etc.), read the matching page under `node_modules/next/dist/docs/01-app/` rather than relying on prior knowledge.
