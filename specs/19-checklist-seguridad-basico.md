# SPEC 19 — Checklist de seguridad básico

> **Estado:** implementado
> **Depende de:** SPEC 05 (Supabase — conexión base), SPEC 11 (RLS de `games`), SPEC 16 (Autenticación real con Supabase Auth), SPEC 18 (RLS de `scores`)
> **Fecha:** 2026-08-02
> **Objetivo:** Cerrar el checklist de seguridad básico de `references/secuity/security-checklist.md` — headers HTTP en Next.js, revocar el RPC público de las funciones `SECURITY DEFINER` señaladas por el advisor de Supabase, proteger `/completar-perfil` en `proxy.ts`, exigir contraseña fuerte en cliente y servidor, y documentar como pasos manuales del dashboard los ajustes de Auth restantes — dejando constancia de que el RLS de `games`/`scores` ya está activo desde SPEC 11/18.

---

## Scope

**In:**

- **Headers de seguridad en `next.config.ts`**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, aplicados vía `headers()` a `/(.*)`.
- **Revocar el RPC público de las 2 funciones `SECURITY DEFINER`** señaladas por `get_advisors` (migración vía `apply_migration`):
  - `public.handle_new_user()` — `revoke execute ... from anon, authenticated`.
  - `public.rls_auto_enable()` — `revoke execute ... from anon, authenticated`.
- **Verificación explícita de RLS en `games` y `scores`**: un paso en el plan que confirma con `execute_sql` que `rowsecurity = true` en ambas tablas (ya lo están desde SPEC 11/18; este spec no cambia su RLS, solo lo deja verificado y documentado).
- **Protección de rutas en `proxy.ts`** (el archivo `proxy.ts` en la raíz es el renombre de Middleware en Next 16 — misma función, mismo `updateSession` ya implementado en SPEC 16): tras refrescar la sesión, si la ruta es `/completar-perfil` y no hay sesión activa, redirige a `/login`. El resto de rutas permanece público, sin cambios respecto a la decisión de SPEC 16.
- **Validación client-side de contraseña fuerte** en `app/registro/page.tsx` y `app/login/restablecer/page.tsx`: regex `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$` aplicada antes de llamar a `signUp`/`updateUser`, con mensaje de error explícito ("mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo") en vez de dejar que el usuario reciba el error genérico del servidor.
- **Cualquier cambio de UI que este spec requiera** (el mensaje de error de contraseña débil en `/registro` y `/login/restablecer`) **debe conservar el estilo visual ya existente** en esas pantallas — mismos componentes de error, tipografía y paleta retro-arcade de `app/globals.css`; no se introduce un patrón visual nuevo solo para este mensaje.
- **Sección "Configuración manual del dashboard"** (mismo patrón que SPEC 16), documentando los ajustes de Authentication que no son versionables:
  - **Minimum password length** → 8 caracteres.
  - **Password requirements** → "Lowercase, uppercase letters, digits and symbols" (Authentication → Sign In / Providers → Email → Password Requirements), espejo exacto de la regla del punto anterior.
  - **Leaked password protection** → activarla (verifica contra HaveIBeenPwned).
  - **Rate limit de sign ups/sign ins** → confirmar que el límite por defecto de Supabase está activo (Authentication → Rate Limits), sin cambiar su valor.
- **Correr `get_advisors(type: "security")` al final** del plan para confirmar que los 2 warnings de `SECURITY DEFINER` desaparecen y no aparecen warnings nuevos.

**Fuera de alcance (para specs futuras):**

- Content-Security-Policy (CSP) — requiere auditar todos los recursos externos (fonts, Resend, Supabase, OAuth) antes de poder definir una política segura sin romper nada; se deja para un spec propio.
- Exigir sesión para jugar o para cualquier otra ruta más allá de `/completar-perfil` — el modo invitado se mantiene (decisión ya tomada en SPEC 16).
- Rate limiting o CAPTCHA a nivel de aplicación (más allá del que ya provee Supabase Auth) — decisión ya tomada como fuera de alcance en SPEC 16.
- Medidor visual de fuerza de contraseña ("strength meter") en el formulario — solo se agrega la validación booleana de la regla.
- Rotar o auditar `RESEND_API_KEY` / claves de Supabase.
- Cualquier cambio a las políticas RLS existentes de `games` o `scores` — este spec solo las verifica, no las modifica.
- Warnings del advisor de tipo `performance` — el checklist y esta spec cubren solo `security`.

---

## Data model

Esta spec no introduce tablas nuevas. Reutiliza el modelo de `games`/`scores` (SPEC 07/11/18) y `profiles` (SPEC 16), y solo modifica permisos de funciones existentes.

**Migración `revoke_security_definer_rpc_execute`** (vía `apply_migration`):

```sql
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.rls_auto_enable() from anon, authenticated;
```

**`next.config.ts`** — forma resultante de la configuración de headers:

```ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};
```

**`proxy.ts`** — forma resultante (extiende el `updateSession` existente de SPEC 16 sin cambiarlo):

```ts
export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  if (request.nextUrl.pathname === "/completar-perfil") {
    const { data } = await getSessionUserFromRequest(request); // helper nuevo, envuelve supabase.auth.getUser()
    if (!data.user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }
  return response;
}
```

**Regex de contraseña fuerte** (constante compartida, ubicación tentativa `lib/validation.ts` — nuevo archivo, una sola constante):

```ts
export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
```

Usada por `app/registro/page.tsx` y `app/login/restablecer/page.tsx` antes de llamar a `signUp`/`updateUser`.

---

## Implementation plan

1. **Migración `revoke_security_definer_rpc_execute`**: aplicar el SQL de la sección "Modelo de datos" con `apply_migration`.
   Verificación: `get_advisors(type: "security")` ya no lista los 2 warnings de `anon_security_definer_function_executable`/`authenticated_security_definer_function_executable`; un registro nuevo (email o OAuth) sigue creando su fila en `profiles` (el trigger sigue disparando con normalidad).

2. **Verificación explícita de RLS**: correr `execute_sql` consultando `pg_tables`/`pg_class.relrowsecurity` para `games` y `scores`.
   Verificación: la consulta devuelve `true` para ambas; se documenta el resultado en este mismo spec (no requiere cambio de código).
   **Resultado (2026-08-02):** `pg_class.relrowsecurity` → `games: true`, `scores: true`. RLS confirmado activo en ambas tablas, sin cambios de política (siguen las de SPEC 11/18).

3. **Headers de seguridad en `next.config.ts`**: aplicar la configuración de `securityHeaders` de la sección "Modelo de datos".
   Verificación: `npm run dev`, `curl -I http://localhost:3000/` muestra los 5 headers.

4. **`lib/validation.ts`**: crear el archivo con `STRONG_PASSWORD_REGEX` y una función `getPasswordError(password: string): string | null` que devuelve el mensaje de error o `null` si es válida.
   Verificación: `npm run build` compila el nuevo archivo sin errores.

5. **Wire en `app/registro/page.tsx`**: validar con `getPasswordError` antes de llamar a `signUp`; mostrar el error con el mismo componente/estilo de error que ya usa el formulario.
   Verificación: intentar registrar con una contraseña débil (ej. `abc12345`) muestra el mensaje sin llegar a llamar a Supabase; con una contraseña válida, el registro sigue funcionando igual que hoy.

6. **Wire en `app/login/restablecer/page.tsx`**: mismo patrón con `updateUser`.
   Verificación: mismo comportamiento que el paso 5, en el flujo de restablecer contraseña.

7. **Protección de `/completar-perfil` en `proxy.ts`**: extender el `proxy` existente con el chequeo de sesión de la sección "Modelo de datos", sin modificar el `updateSession` de SPEC 16.
   Verificación: visitar `/completar-perfil` sin sesión redirige a `/login`; visitar con sesión activa (cuenta OAuth con `username_confirmed = false`) carga la pantalla normalmente; el resto de rutas sigue accesible sin sesión.

8. **Sección "Configuración manual del dashboard"** en el propio spec, con los pasos exactos de Authentication → Sign In / Providers → Email (longitud mínima 8, "Lowercase, uppercase letters, digits and symbols") y Authentication → Sign In / Providers → Email → Leaked password protection, y confirmación del rate limit por defecto.
   Verificación: el usuario aplica los pasos en el dashboard y confirma; hasta entonces el estado queda "pendiente de confirmación del usuario" (mismo patrón de SPEC 16).

9. **Verificación final**: `npm run lint` y `npm run build` sin errores; `get_advisors(type: "security")` sin los 2 warnings de `SECURITY DEFINER`; recorrido manual completo — headers presentes, `/completar-perfil` protegida, registro y restablecer contraseña rechazan contraseñas débiles del lado del cliente, login/registro/OAuth/reset siguen funcionando sin regresiones.

---

## Acceptance criteria

- [ ] `next.config.ts` responde con los 5 headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`) en cualquier ruta.
- [ ] `get_advisors(type: "security")` ya no lista los warnings `anon_security_definer_function_executable` ni `authenticated_security_definer_function_executable` para `handle_new_user` ni `rls_auto_enable`.
- [ ] Un registro nuevo por email y uno por OAuth siguen creando su fila en `profiles` con normalidad tras revocar el EXECUTE público de `handle_new_user`.
- [ ] Una consulta a `pg_class.relrowsecurity` confirma `true` para `games` y `scores`.
- [ ] Registrar una cuenta en `/registro` con una contraseña que no cumple la regla (ej. `abc12345`, sin mayúscula ni símbolo) muestra el mensaje de error client-side y no llega a llamar a `supabase.auth.signUp`.
- [ ] Registrar una cuenta en `/registro` con una contraseña válida (ej. `Abc123!@`) sigue funcionando igual que antes de este spec.
- [ ] `/login/restablecer` aplica la misma validación: contraseña débil rechazada client-side, contraseña válida actualizada con éxito.
- [ ] El mensaje de error de contraseña débil usa los mismos componentes/estilo visual ya existentes en esos formularios (sin patrón visual nuevo).
- [ ] Visitar `/completar-perfil` sin sesión activa redirige a `/login`.
- [ ] Visitar `/completar-perfil` con sesión activa (username no confirmado) carga la pantalla normalmente, sin cambios respecto a hoy.
- [ ] Ninguna otra ruta (`/`, `/biblioteca`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon-de-la-fama`, `/acerca-de`, `/login`) exige sesión — el modo invitado se mantiene intacto.
- [ ] El spec documenta los pasos exactos de configuración manual del dashboard (longitud mínima 8, requisitos de complejidad, leaked password protection, rate limit de sign ups) con su estado marcado como pendiente de confirmación del usuario.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisions

- **Sí: revocar el EXECUTE público de `handle_new_user` y `rls_auto_enable`** en vez de cambiarlas a `SECURITY INVOKER` o eliminarlas — ambas deben seguir corriendo con privilegios elevados como trigger/event trigger; lo único innecesario es su exposición como endpoint RPC público, así que revocar `EXECUTE` es el fix mínimo que recomienda el propio linter de Supabase.
- **No: tocar `rls_auto_enable` más allá de revocar el EXECUTE** — es un event trigger que auto-habilita RLS en tablas nuevas de `public`; no fue creado por ninguna migración de este repo, así que modificar su lógica está fuera de alcance sin más contexto de quién la administra.
- **Sí: verificar el RLS de `games`/`scores` con una consulta, sin volver a aplicar las políticas** — ya están activas desde SPEC 11/18; reaplicarlas sería trabajo redundante y este spec solo necesita dejar constancia verificada.
- **Sí: exigir contraseña fuerte (8+ con mayúscula, minúscula, dígito y símbolo) tanto en el dashboard de Supabase como con un regex espejo en el cliente** — sin el regex client-side, el usuario vería el error genérico del servidor después de enviar el formulario; con longitud mínima únicamente (alternativa descartada), no se cubre lo que pide el checklist ni la política de Supabase mostrada en el dashboard.
- **No: agregar un medidor visual de fuerza de contraseña** — el checklist solo pide que se aplique la regla, no una UI nueva de feedback progresivo; se mantiene el patrón de error existente.
- **Sí: proteger solo `/completar-perfil` en `proxy.ts`** — es la única ruta hoy que asume implícitamente una sesión activa (fija el username tras OAuth); proteger rutas de juego revertiría la decisión explícita de SPEC 16 de mantener el modo invitado, y no es algo que pida un checklist de seguridad básico.
- **Sí: usar `proxy.ts` (no un nuevo archivo)** — es el mismo mecanismo que SPEC 16 ya usa para `updateSession`, renombrado de Middleware a Proxy en Next 16; centralizar la protección de rutas ahí sigue la convención de "un solo archivo de proxy" que documenta Next.js.
- **No: usar Proxy como única capa de autorización** — la documentación de Next.js advierte que Proxy es para chequeos optimistas, no gestión completa de sesión; se acepta porque `updateSession` ya llama a `supabase.auth.getUser()`, que sí revalida el token contra Supabase en cada request (no es solo lectura de cookie).
- **No: implementar Content-Security-Policy en este spec** — requiere inventariar todos los orígenes externos (Supabase, OAuth providers, Resend, fuentes) para no romper nada; se declara explícitamente fuera de alcance para no dejarlo a medias.
- **No: cambiar el valor del rate limit de sign ups** — sin datos de tráfico real, fijar un número sería arbitrario; se documenta solo la verificación de que el límite por defecto de Supabase está activo.

---

## Configuración manual del dashboard

Proyecto: `https://mbrtzdbvvjcgjkqgrllm.supabase.co` (dashboard: `https://supabase.com/dashboard/project/mbrtzdbvvjcgjkqgrllm`).

Pasos a realizar manualmente en el dashboard (no versionables por MCP/CLI):

1. **Authentication → Sign In / Providers → Email → Password Requirements**: fijar **"Minimum password length"** en `8`.
2. **Authentication → Sign In / Providers → Email → Password Requirements**: fijar **"Password Requirements"** en **"Lowercase, uppercase letters, digits and symbols"** — espejo exacto de `STRONG_PASSWORD_REGEX` en `lib/validation.ts`.
3. **Authentication → Sign In / Providers → Email → Leaked password protection**: activarla (verifica contra HaveIBeenPwned.org).
4. **Authentication → Rate Limits**: confirmar que el límite por defecto de Supabase para sign ups/sign ins está activo, sin cambiar su valor.

Estado: **pendiente de confirmación del usuario** — estos ajustes no se pueden aplicar ni verificar por código/MCP; el usuario debe realizarlos en el dashboard. Hasta entonces, el warning `auth_leaked_password_protection` del advisor de seguridad permanece activo (es el único que queda tras el paso 1 de este spec).

## Risks

| Riesgo                                                                                                                                                                  | Mitigación                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Revocar `EXECUTE` de `handle_new_user` rompe el registro si algo (código o Supabase internamente) lo invoca vía RPC en vez de solo como trigger                         | El plan (paso 1) verifica explícitamente con un registro de prueba por email y por OAuth después de la migración, antes de dar el paso por cerrado.                                                          |
| `rls_auto_enable` es un event trigger no documentado en ningún spec — su origen y mantenedor real son desconocidos                                                      | Solo se revoca `EXECUTE`, sin tocar su lógica ni eliminarla; si en el futuro deja de aparecer o cambia, se investiga en un spec aparte antes de actuar.                                                      |
| `Strict-Transport-Security` con `preload` es difícil de revertir (los navegadores lo cachean agresivamente) si el dominio tuviera que volver a HTTP alguna vez          | Aceptado: la app ya sirve solo sobre HTTPS en producción (Vercel/similar); si algún día se necesita revertir, se documenta como riesgo conocido de HSTS, no específico de este spec.                         |
| El regex de contraseña fuerte del cliente queda desincronizado si alguien cambia la política en el dashboard de Supabase sin actualizar el código                       | El regex vive en una única constante (`lib/validation.ts`) con comentario que referencia la configuración del dashboard, para que un cambio futuro sea un solo punto de edición.                             |
| Proteger `/completar-perfil` en `proxy.ts` bloquea por error a un usuario legítimo si `getSessionUserFromRequest` falla silenciosamente (ej. error de red con Supabase) | El helper solo redirige cuando `data.user` es explícitamente `null`/`undefined`; cualquier error de la llamada se propaga (no se atrapa silenciosamente), evitando bloqueos falsos que pasen desapercibidos. |
| Los pasos de configuración manual del dashboard (password policy, leaked password protection, rate limit) quedan sin aplicar si el usuario no los ejecuta               | Igual que SPEC 16: el spec deja el estado explícito "pendiente de confirmación del usuario"; el checklist original no se da por cerrado hasta que se confirme.                                               |
