# Estado de seguridad

| Área                             | Última auditoría     | Hallazgos abiertos                                                                 | Estado      |
| --------------------------------- | ---------------------- | ------------------------------------------------------------------------------------ | ------------- |
| Base de datos y RLS               | 2026-08-02 (SPEC 19)  | 1 — `rls_auto_enable` es un event trigger de origen desconocido, no auditado a fondo | Verde con nota |
| Autenticación y sesión            | 2026-08-02 (SPEC 19)  | 4 pasos manuales del dashboard sin confirmar; 3 criterios sin verificación end-to-end | Ámbar        |
| Superficie HTTP                   | 2026-08-02 (SPEC 19)  | Sin CSP; Server Action de contacto (`app/acerca-de/actions.ts`) sin auditar          | Ámbar        |
| Dependencias y secretos           | nunca                 | —                                                                                     | Sin auditar  |
| Exposición de datos del cliente   | nunca                 | —                                                                                     | Sin auditar  |

## Base de datos y RLS — 2026-08-02 (heredado de SPEC 19)

**Hallazgos:** el advisor de seguridad de Supabase (`get_advisors(type: "security")`) reportaba 4
warnings de `SECURITY DEFINER` (`anon_security_definer_function_executable` y
`authenticated_security_definer_function_executable`, cada uno para `handle_new_user()` y
`rls_auto_enable()`), más `auth_leaked_password_protection`.

**Arreglado:**

- Migración `revoke_security_definer_rpc_execute`: revoca `EXECUTE` de `anon, authenticated` en
  `handle_new_user()` y `rls_auto_enable()`.
- Migración adicional `revoke_security_definer_rpc_execute_from_public`: **no bastaba con revocar de
  `anon, authenticated`** — Postgres otorga `EXECUTE` a `PUBLIC` por defecto al crear una función, y
  esos roles heredan por ahí. El advisor siguió avisando hasta revocar también de `PUBLIC`. Verificado
  con `information_schema.role_routine_grants`: tras el segundo revoke, solo `postgres` y
  `service_role` conservan `EXECUTE`.
- Verificado `pg_class.relrowsecurity = true` para `games` y `scores` (RLS activo, políticas sin
  cambios respecto a SPEC 11/18).

**Escalado (requiere decisión del usuario):**

- `rls_auto_enable` es un event trigger que auto-habilita RLS en tablas nuevas de `public`; no fue
  creado por ninguna migración de este repo, así que su origen y mantenedor real son desconocidos.
  SPEC 19 solo le revocó el `EXECUTE` público sin tocar su lógica. Investigar quién lo administra
  antes de decidir si tocarlo más allá de eso.

**Descartado:** ninguno.

**Pendiente:** una auditoría dedicada de `rls_auto_enable` (qué hace exactamente, quién lo creó) —
no se ha hecho todavía.

## Autenticación y sesión — 2026-08-02 (heredado de SPEC 19)

**Hallazgos:** `proxy.ts` no protegía `/completar-perfil`; sin validación client-side de contraseña
fuerte en `/registro` y `/login/restablecer`.

**Arreglado:**

- `proxy.ts` extendido: redirige a `/login` si `/completar-perfil` se visita sin sesión (verificado
  con `curl -I` → `307` a `/login`), sin afectar el resto de rutas públicas (verificado `200` en
  `/`, `/biblioteca`, `/salon-de-la-fama`, `/acerca-de`, `/login`, `/juegos/asteroides`,
  `/juegos/asteroides/jugar`).
- `lib/validation.ts` (`STRONG_PASSWORD_REGEX` + `getPasswordError`) cableado en `/registro` y
  `/login/restablecer`; verificado en navegador (dev y build de producción) que una contraseña débil
  se rechaza client-side sin llamar a Supabase, y una válida sigue el flujo normal.

**Escalado (requiere decisión/acción del usuario):**

- 4 pasos manuales del dashboard de Supabase, sin aplicar todavía:
  1. Authentication → Sign In / Providers → Email → Password Requirements → Minimum password length
     = 8.
  2. Mismo lugar → Password Requirements = "Lowercase, uppercase letters, digits and symbols".
  3. Authentication → Sign In / Providers → Email → Leaked password protection → activarla.
  4. Authentication → Rate Limits → confirmar que el límite por defecto de sign ups/sign ins sigue
     activo (sin cambiar su valor).

**Descartado:** ninguno.

**Pendiente (sin verificación end-to-end, requiere cuenta/sesión real):**

- Registro real por email y confirmación de que la fila en `profiles` se crea con normalidad tras el
  revoke de `handle_new_user`.
- `/login/restablecer` con un enlace de recuperación real (la lógica es idéntica a `/registro`, pero
  no se probó el flujo completo).
- `/completar-perfil` con una sesión OAuth activa y `username_confirmed = false` cargando
  normalmente.

## Superficie HTTP — 2026-08-02 (heredado de SPEC 19)

**Hallazgos:** faltaban los 5 headers de seguridad básicos en `next.config.ts`.

**Arreglado:**

- `next.config.ts`: `securityHeaders` (`X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`) aplicados a `/(.*)` vía
  `headers()`. Verificado con `curl -I` en dev y en build de producción.

**Escalado (requiere decisión del usuario):**

- Content-Security-Policy (CSP) — declarado fuera de alcance explícitamente en SPEC 19: requiere
  auditar todos los orígenes externos (fonts, Resend, Supabase, OAuth) antes de poder definir una
  política que no rompa nada.

**Descartado:** ninguno.

**Pendiente (nunca auditado):**

- `app/acerca-de/actions.ts` (Server Action de contacto vía Resend) no tiene autenticación ni rate
  limiting propio — se confía en los límites de Resend/Next.js. No se ha evaluado el riesgo real de
  esto todavía.
- Route Handler `app/auth/callback/route.ts` no ha tenido una auditoría de seguridad dedicada.

## Dependencias y secretos

Sin auditar todavía. Primera corrida pendiente: `npm audit`, confirmar que `.env.local` está fuera
del índice de git, búsqueda de claves filtradas en el repo y en el historial.

## Exposición de datos del cliente

Sin auditar todavía. Primera corrida pendiente: qué puede leer la publishable key como rol `anon`
con las policies activas, y si hay PII expuesta más allá de `profiles.username` (que ya es pública
por diseño, SPEC 16).
