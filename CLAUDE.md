# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault — a platform to play games online and compete for high scores (per README.md, in Spanish). Currently a fresh `create-next-app` scaffold with no game features implemented yet.

Built with Spec Driven Design using the `/spec` and `/spec-impl` workflow from the [fernando-skills](https://github.com/Klerith/fernando-skills) skill pack (installed via `npx skills@latest add Klerith/fernando-skills`). Look for specs before implementing features that seem to already have a design.

## Skills

Usa siempre /frontend-design para diseñar antes de implementar, las interfaces de usuario y obtener una propuesta de diseño con imágenes, tipografía, estilos, etc.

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

- **App Router only** (`app/`) — no Pages Router. Root layout at `app/layout.tsx`, home page at `app/page.tsx`.
- Path alias `@/*` maps to the repo root (`tsconfig.json`).
- Styling via Tailwind CSS v4 through `@tailwindcss/postcss` (see `postcss.config.mjs`); no `tailwind.config` file (v4 uses CSS-based config in `app/globals.css`).
- TypeScript strict mode is on.

## Version note

This repo pins `next@16.2.10` and `react@19.2.4` — versions newer than your training data, with breaking API/convention changes. Before writing framework-facing code (routing, data fetching, caching, server/client component APIs, fonts, images, etc.), read the matching page under `node_modules/next/dist/docs/01-app/` rather than relying on prior knowledge.
