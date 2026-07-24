# SPEC 05 — Conexión base a Supabase

> **Estado:** Implementado
> **Depende de:** Ninguna (usa el proyecto Supabase ya vinculado vía MCP, ref `mbrtzdbvvjcgjkqgrllm`)
> **Fecha:** 2026-07-23
> **Objetivo:** Instalar y configurar el cliente de Supabase (`@supabase/supabase-js` + `@supabase/ssr`) con helpers reutilizables de browser y de servidor, dejando la app conectada al proyecto Supabase existente sin agregar tablas ni autenticación.

## Alcance

**Incluye:**

- Instalar `@supabase/supabase-js` y `@supabase/ssr` como dependencias del proyecto.
- Variables de entorno nuevas: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
  - Crear/actualizar `.env.example` documentando ambas (sin valores reales).
  - Añadir los valores reales a `.env.local` (ya ignorado por git).
- Crear `lib/supabase/client.ts` con `createClient()` para uso en Client Components (`"use client"`), usando `createBrowserClient` de `@supabase/ssr`.
- Crear `lib/supabase/server.ts` con `createClient()` async para uso en Server Components/Server Actions, usando `createServerClient` de `@supabase/ssr` y las cookies de `next/headers`.
- Verificación de conexión: una consulta simple contra el proyecto (ej. `supabase.auth.getSession()` o una consulta liviana que no dependa de tablas) ejecutada desde ambos helpers para confirmar que conectan sin error.

**Fuera de alcance (para futuros specs):**

- Middleware de Next (`middleware.ts`) para refrescar sesiones de auth — se agrega junto con el spec de autenticación, no antes de que exista auth.
- Autenticación de usuarios (login/signup, `app/login/page.tsx` sigue simulado tal como está hoy).
- Cualquier tabla, esquema o migración en la base de datos (el proyecto queda sin tablas al terminar este spec).
- Row Level Security (RLS) y políticas — no aplica sin tablas.
- Tipos TypeScript generados desde el esquema de Supabase (`generate_typescript_types`) — no hay esquema aún que generar.

## Modelo de datos

No se introduce ninguna tabla, esquema ni persistencia nueva en Supabase (el proyecto queda sin tablas). Se agregan dos módulos helper con estas firmas:

```ts
// lib/supabase/client.ts
import { createBrowserClient } from "@supabase/ssr";

export function createClient(): SupabaseClient;
```

```ts
// lib/supabase/server.ts
import { createServerClient } from "@supabase/ssr";

export async function createClient(): Promise<SupabaseClient>;
```

Ambos leen `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` de las variables de entorno. `client.ts` se usa desde Client Components; `server.ts` se usa desde Server Components y Server Actions (usa `cookies()` de `next/headers` para manejo de sesión, siguiendo el patrón oficial de `@supabase/ssr`).

## Plan de implementación

1. **Instalar dependencias.** Ejecutar `npm install @supabase/supabase-js @supabase/ssr`. El sistema sigue funcionando igual (aún no se usan los paquetes).

2. **Variables de entorno.** Actualizar `.env.example` agregando `NEXT_PUBLIC_SUPABASE_URL=` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` (sin valores reales), con un comentario breve indicando que se obtienen del dashboard de Supabase (Project Settings → API). Completar `.env.local` con los valores reales del proyecto ya vinculado (`mbrtzdbvvjcgjkqgrllm`) usando `get_project_url` y `get_publishable_keys` del MCP de Supabase.

3. **Cliente de browser.** Crear `lib/supabase/client.ts` exportando `createClient()` con `createBrowserClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)`. Archivo aislado, aún no usado en ninguna página.

4. **Cliente de servidor.** Crear `lib/supabase/server.ts` exportando `async function createClient()` con `createServerClient(...)`, leyendo/escribiendo cookies vía `cookies()` de `next/headers`, siguiendo el patrón oficial de `@supabase/ssr` para Server Components/Actions. Archivo aislado, aún no usado.

5. **Verificación de conexión.** Consultar `node_modules/next/dist/docs/01-app/` si hace falta confirmar el patrón vigente de `cookies()`/Server Actions en Next 16 antes de escribir el paso 4. Luego, probar la conexión de forma temporal (ej. un `console.log` de `(await createClient()).auth.getSession()` en una Server Action o Server Component de prueba, sin dejar código de prueba permanente en el repo) para confirmar que ambos clientes conectan sin error contra el proyecto real.

6. **Verificación final.** `npm run lint` y `npm run build` sin errores, con `.env.local` completo. Confirmar que no queda código de prueba temporal del paso 5 en el repo.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `@supabase/supabase-js` y `@supabase/ssr` están en las dependencias de `package.json`.
- [x] `.env.example` documenta `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (sin valores reales).
- [x] `.env.local` tiene ambos valores reales del proyecto Supabase vinculado (`mbrtzdbvvjcgjkqgrllm`).
- [x] `lib/supabase/client.ts` existe y exporta `createClient()` usando `createBrowserClient`.
- [x] `lib/supabase/server.ts` existe y exporta `createClient()` async usando `createServerClient` con manejo de cookies vía `next/headers`.
- [x] Se confirmó (durante el desarrollo, sin dejar rastro permanente en el repo) que ambos clientes conectan sin error contra el proyecto real.
- [x] No se agrega ninguna tabla, middleware, ni lógica de autenticación — el repo no tiene `middleware.ts` ni cambios en `app/login/page.tsx` al terminar este spec.

## Decisiones tomadas y descartadas

- **`@supabase/supabase-js` + `@supabase/ssr` en vez de solo `@supabase/supabase-js`.** Es el patrón oficial recomendado por Supabase para Next.js App Router; deja la base lista para un futuro spec de autenticación (que casi seguro se necesitará para "competir por high scores") sin tener que migrar el cliente después.

- **Clave publicable (`sb_publishable_...`) en vez de la anon key clásica (JWT).** Es el esquema de claves recomendado por Supabase para apps nuevas (mejor seguridad, rotación independiente); el proyecto ya tiene una publishable key activa y sin deshabilitar.

- **Sin middleware en este spec.** El middleware de `@supabase/ssr` existe para refrescar sesiones de auth; como este spec no incluye autenticación, agregarlo ahora sería código sin propósito. Se agrega junto con el spec de auth.

- **Dos archivos separados (`client.ts`/`server.ts`) en vez de un único helper.** Sigue el patrón oficial de Supabase para App Router: el cliente de browser y el de servidor tienen ciclos de vida y manejo de cookies distintos: mezclarlos en un solo archivo es una fuente común de bugs (usar el cliente de servidor en un Client Component, o viceversa).

- **Sin tablas ni esquema en este spec.** El objetivo es únicamente "que la app pueda hablar con Supabase"; qué se persiste (high scores, perfiles, etc.) es una decisión de producto que merece su propio spec.

- **Verificación de conexión sin dejar código de prueba permanente.** Se prueba una vez durante el desarrollo y se elimina, en vez de dejar una página o endpoint de diagnóstico en el repo, para no agregar superficie sin uso real.

## Riesgos identificados

- **Variables de entorno faltantes o mal copiadas en `.env.local`.** Si `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` no están definidas, `createClient()` fallaría o lanzaría un error poco claro al primer uso real. Mitigación: el paso 5 del plan verifica la conexión antes de dar el spec por terminado.

- **Prefijo `NEXT_PUBLIC_` expone la URL y la clave publicable en el bundle del cliente.** Esto es intencional y seguro para este tipo de clave (está diseñada para ser pública; el acceso a datos se controla con Row Level Security cuando existan tablas), pero es importante no usar por error la `service_role` key aquí, que sí es secreta.

- **Cambios en el patrón de `cookies()`/Server Actions entre versiones de Next.** Este repo pinea Next 16.2.10, más nuevo que el conocido por defecto; el paso 5 del plan indica revisar `node_modules/next/dist/docs/01-app/` antes de implementar `server.ts` por si el manejo de cookies en Server Components difiere del patrón clásico documentado por Supabase.
