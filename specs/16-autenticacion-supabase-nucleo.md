# SPEC 16 — Autenticación real con Supabase Auth (núcleo)

> **Estado:** Implementado
> **Depende de:** SPEC 05 (Supabase — conexión base), SPEC 07 (Leaderboard global — tabla `scores`, que sigue guardando `name` como string en este spec)
> **Fecha:** 2026-08-02
> **Objetivo:** Reemplazar el login mock basado en `localStorage` (`lib/av-user.ts`) por autenticación real con Supabase Auth (email + contraseña, verificación por correo obligatoria, recuperación de contraseña y sesión persistente vía middleware), con pantallas dedicadas `/login` y `/registro` y un `username` propio en una tabla `profiles`.

---

## Scope

**In:**

- **Registro** (`app/registro/page.tsx`, nueva ruta): formulario con `username`, `email`, `contraseña` (y confirmación de contraseña). Llama a `supabase.auth.signUp` con `options.data.username` y `options.emailRedirectTo` apuntando al flujo de confirmación. Tras enviar, muestra un estado "revisa tu correo" (no navega directo a `/biblioteca`, porque la cuenta aún no está verificada).
- **Login** (`app/login/page.tsx`, reescrita): formulario con `email` + `contraseña`, usa `supabase.auth.signInWithPassword`. Mantiene el botón **"JUGAR COMO INVITADO"** (navega a `/biblioteca` sin crear sesión). Los botones de Google/GitHub quedan visibles pero decorativos (fuera de alcance — SPEC futura).
- **Bloqueo por email no verificado:** si `signInWithPassword` falla porque el correo no está confirmado, la pantalla de login muestra el error y un botón **"Reenviar correo de verificación"** (`supabase.auth.resend({ type: "signup" })`).
- **Recuperar contraseña:**
  - `app/login/recuperar/page.tsx` — pide el email, llama a `supabase.auth.resetPasswordForEmail` con `redirectTo` hacia `/login/restablecer`.
  - `app/login/restablecer/page.tsx` — toma la sesión de recuperación que deja Supabase en la URL, pide nueva contraseña y llama a `supabase.auth.updateUser({ password })`.
- **Tabla `profiles`** en Supabase: `user_id uuid` (PK, FK a `auth.users.id`), `username text unique`, `created_at timestamptz default now()`. Trigger `on_auth_user_created` (`AFTER INSERT ON auth.users`) que inserta la fila en `profiles` leyendo `username` de `raw_user_meta_data`. RLS: cada usuario puede leer/actualizar solo su propia fila; lectura pública de `username` (necesaria para futuros usos del leaderboard en SPEC C).
- **`middleware.ts`** en la raíz del proyecto: refresca la sesión de Supabase (`supabase.auth.getUser()`) en cada request siguiendo el patrón estándar de `@supabase/ssr`.
- **Nuevo hook de sesión** (reemplaza `lib/av-user.ts`): expone el usuario autenticado (con su `username` de `profiles`) vía `onAuthStateChange` de Supabase en el cliente. Todo lo que hoy usa `useAvUser`/`setAvUser` se migra:
  - `components/nav.tsx`: muestra el `username` si hay sesión mediante un menú de cuenta (`components/account-menu.tsx`, mismo patrón de listbox propio que `SkinPicker` — un popup nativo no respeta el tema oscuro en Chromium/Windows) que despliega el email de la cuenta y la opción "CERRAR SESIÓN" (llama a `supabase.auth.signOut()`). En el panel móvil, la fila que antes enlazaba a "Cuenta" pasa a ser un botón "`{username}` · Cerrar sesión" con el mismo `signOut()`.
  - `components/game-player.tsx`: prellena el campo de nombre al guardar el score con el `username` del perfil si hay sesión (sigue guardando `name` como string suelto en `scores`, sin `user_id` — eso es SPEC C).
  - `app/login/page.tsx`: ya no usa `setAvUser` para "loguear"; usa las llamadas reales de Supabase Auth.
- **Eliminar `lib/av-user.ts`** una vez migrados todos sus consumidores.

**Fuera de alcance (para specs futuras):**

- Botones de Google/GitHub funcionales (OAuth) — spec aparte, depende de esta.
- Vincular `scores.user_id` a la cuenta autenticada y migrar `lib/scores.ts` — spec aparte, depende de esta.
- Editar perfil (cambiar `username`, avatar, eliminar cuenta).
- Exigir login para jugar o para cualquier otra ruta — todas las rutas actuales siguen siendo públicas; el modo invitado no desaparece.
- Rate limiting o CAPTCHA propios en los formularios — se confía en los límites por defecto de Supabase Auth.

---

## Data model

**Tabla `profiles`** (nueva, Supabase — vía `apply_migration`):

```sql
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- lectura pública del username (lo necesitará el leaderboard en SPEC C)
create policy "profiles are publicly readable"
  on public.profiles for select
  using (true);

-- cada usuario solo puede modificar su propia fila
create policy "users can update own profile"
  on public.profiles for update
  using (auth.uid() = user_id);

-- trigger: crea el perfil automáticamente al registrarse
create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (user_id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

**Sesión / usuario en el cliente** (reemplaza `StoredUser` de `lib/av-user.ts`):

```ts
// lib/supabase/auth.ts (nombre de archivo tentativo)
export interface SessionUser {
  id: string; // auth.users.id
  email: string;
  username: string; // profiles.username
}
```

Se obtiene combinando `supabase.auth.onAuthStateChange` (para el `id`/`email`) con una consulta a `profiles` por `user_id` (para el `username`), expuesto vía un hook `useSessionUser()` con `useSyncExternalStore` o `useEffect`, mismo espíritu que el `useAvUser` actual pero respaldado por Supabase en vez de `localStorage`.

**Variables de entorno:** ninguna nueva — reutiliza `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ya existentes. El dashboard de Supabase (Authentication → Email Templates / Settings) debe tener **"Confirm email" activado** y la plantilla de recuperación de contraseña configurada — esto es configuración de proyecto, no código, y se documenta como paso manual en el plan de implementación.

---

## Implementation plan

1. **Migración de base de datos** (`mcp__supabase__apply_migration`): crear tabla `profiles`, políticas RLS y trigger `handle_new_user` según el Data model.
   Verificación: `list_tables` muestra `profiles`; insertar un usuario de prueba vía Auth y confirmar que aparece la fila correspondiente en `profiles`.

2. **Configuración manual del proyecto Supabase** (dashboard, no código): confirmar que "Confirm email" está activo en Authentication → Settings, y que la plantilla de "Reset Password" tiene el `redirectTo` apuntando al dominio de la app. Documentar los pasos exactos en el propio spec/README si Supabase no lo deja versionado.
   Verificación: un `signUp` de prueba deja al usuario en estado no confirmado y llega el correo de verificación.

3. **`middleware.ts` en la raíz**: implementar el patrón estándar de `@supabase/ssr` para refrescar la sesión en cada request.
   Verificación: iniciar sesión, recargar una ruta cualquiera y confirmar (via logs o un log temporal) que la cookie de sesión sigue viva tras el refresh.

4. **`lib/supabase/auth.ts`**: hook `useSessionUser()` que combina `onAuthStateChange` + lectura de `profiles` por `user_id`, devolviendo `SessionUser | null`.
   Verificación: montar el hook en una página de prueba y ver que refleja login/logout en tiempo real.

5. **`app/registro/page.tsx`** (nueva ruta): formulario de registro (`username`, `email`, `contraseña`, confirmación), llama a `signUp` con `options.data.username` y `options.emailRedirectTo`; tras éxito muestra el estado "revisa tu correo" en vez de redirigir.
   Verificación: registrar una cuenta nueva, confirmar que llega el correo y que no se puede hacer login todavía.

6. **Reescribir `app/login/page.tsx`**: formulario de email + contraseña con `signInWithPassword`; mantiene "JUGAR COMO INVITADO"; deja los botones sociales como decorativos; maneja el error de email no verificado con botón "Reenviar correo de verificación" (`auth.resend`).
   Verificación: login con cuenta verificada funciona y redirige a `/biblioteca`; login con cuenta sin verificar muestra el error y el botón de reenvío funciona.

7. **`app/login/recuperar/page.tsx`** y **`app/login/restablecer/page.tsx`**: flujo de "olvidé mi contraseña" con `resetPasswordForEmail` y `updateUser`.
   Verificación: solicitar recuperación, hacer clic en el enlace del correo, definir nueva contraseña y confirmar que el login funciona con la contraseña nueva.

8. **Migrar consumidores de `lib/av-user.ts`** a `useSessionUser()`: `components/nav.tsx` (mostrar `username`, `signOut` real) y `components/game-player.tsx` (prellenar nombre del score con `username` si hay sesión).
   Verificación: header muestra el username correcto tras login/logout; el campo de nombre al guardar score aparece prellenado cuando hay sesión.

9. **Eliminar `lib/av-user.ts`**.
   Verificación: `npm run build` no reporta imports rotos; `grep -r "av-user"` no devuelve resultados fuera de specs/históricos.

10. **Verificación final**: `npm run lint` y `npm run build` sin errores; recorrido manual completo — registro → correo → verificación → login → navegación con sesión → recuperar contraseña → logout.

---

## Acceptance criteria

- [ ] La tabla `profiles` existe en Supabase con columnas `user_id`, `username`, `created_at`, RLS activo y el trigger `handle_new_user` crea la fila automáticamente al registrarse.
- [ ] Registrarse en `/registro` con `username`, `email` y contraseña crea el usuario en Supabase Auth y su fila en `profiles`, y muestra el estado "revisa tu correo" sin loguear automáticamente.
- [ ] Intentar iniciar sesión con una cuenta recién registrada (sin confirmar el correo) falla y muestra el botón "Reenviar correo de verificación", que efectivamente reenvía el correo.
- [ ] Tras confirmar el correo (clic en el enlace recibido), iniciar sesión en `/login` con email + contraseña funciona y redirige a `/biblioteca`.
- [ ] El botón "JUGAR COMO INVITADO" en `/login` sigue navegando a `/biblioteca` sin requerir cuenta.
- [ ] `/login/recuperar` envía el correo de recuperación; el enlace del correo lleva a `/login/restablecer`, donde definir una nueva contraseña permite loguearse con ella después.
- [ ] Tras iniciar sesión, `components/nav.tsx` muestra el `username` del perfil (no el email) y el botón de salir cierra la sesión real (`supabase.auth.signOut`).
- [ ] El menú de cuenta de escritorio (`components/account-menu.tsx`) se abre al hacer clic en el `username`, muestra el email de la cuenta activa y una opción "CERRAR SESIÓN"; se cierra con un clic fuera o con Escape sin cerrar la sesión.
- [ ] En el panel de menú móvil, con sesión activa aparece un botón "`{username}` · Cerrar sesión" (en vez del enlace "Cuenta" a `/login`) que cierra la sesión real.
- [ ] Al guardar un score en `components/game-player.tsx` con sesión activa, el campo de nombre aparece prellenado con el `username` del perfil; sin sesión, el campo queda vacío como hoy.
- [ ] Recargar cualquier ruta con sesión activa no cierra la sesión (confirma que `middleware.ts` refresca la cookie correctamente).
- [ ] `lib/av-user.ts` ya no existe en el repo y no queda ningún import roto.
- [ ] Los botones de Google/GitHub en `/login` siguen presentes pero no autentican (comportamiento decorativo, sin cambios respecto a hoy).
- [ ] La tabla `scores` y `lib/scores.ts` no cambian en este spec — los scores se siguen guardando solo con `name` (string), sin `user_id`.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisions

- **Sí: Supabase Auth (email + contraseña) con verificación de correo obligatoria** — ya hay infraestructura parcial en el repo (`@supabase/ssr`, `lib/supabase/{client,server}.ts`) y es el mecanismo que pidió el usuario explícitamente.
- **No: implementar OAuth (Google/GitHub) en este spec** — requiere configurar apps OAuth externas y ampliaría mucho el alcance; queda como spec dependiente aparte.
- **No: vincular `scores.user_id` a la cuenta en este spec** — cambiar `lib/scores.ts` y la tabla `scores` es un cambio con su propio radio de prueba (leaderboard, migración de datos existentes); queda como spec dependiente aparte (SPEC C).
- **Sí: tabla `profiles` con trigger, en vez de guardar el `username` solo en `user_metadata`** — permite `UNIQUE` a nivel de base de datos (evita usernames duplicados), RLS granular, y deja la puerta abierta a más columnas de perfil sin volver a tocar el modelo de Auth.
- **Sí: `middleware.ts` para refrescar la sesión** — sin él, las cookies de sesión de `@supabase/ssr` pueden quedar desincronizadas entre Server Components y el cliente; es el patrón recomendado por Supabase para Next.js App Router.
- **Sí: rutas separadas `/login` y `/registro`** (en vez de tabs en una sola página) — decisión explícita del usuario; separa la lógica de cada formulario y sus estados de error.
- **Sí: mantener el botón "Jugar como invitado"** — el modo sin cuenta sigue existiendo (ninguna ruta exige login en este spec); el botón es solo un atajo de navegación.
- **No: exigir login para jugar o para cualquier otra ruta** — el usuario no pidió cambiar el acceso público de la app, solo agregar autenticación real.
- **Sí: eliminar `lib/av-user.ts` por completo** en vez de dejarlo en paralelo — el usuario confirmó reemplazo total, no convivencia con el mock.
- **Sí: menú de cuenta propio (`components/account-menu.tsx`) en vez de un botón que cierra sesión directamente** — el botón `{username} ▾` inicial invitaba a un clic pero cerraba la sesión sin confirmación ni contexto; se detectó al probar el flujo en navegador. Reutiliza el patrón de `components/skin-picker.tsx` (listbox propio con cierre por clic-fuera/Escape) por el mismo motivo: los popups nativos de Chromium en Windows ignoran el tema oscuro de esta app dark-only.

---

## Configuración manual del dashboard (Paso 2)

Proyecto: `https://mbrtzdbvvjcgjkqgrllm.supabase.co` (dashboard: `https://supabase.com/dashboard/project/mbrtzdbvvjcgjkqgrllm`).

Pasos a realizar manualmente en el dashboard (no versionables por MCP/CLI):

1. **Authentication → Sign In / Providers → Email**: confirmar que **"Confirm email"** está activado (obliga a verificar el correo antes de poder iniciar sesión).
2. **Authentication → Emails → Templates**:
   - Plantilla **"Confirm signup"**: verificar que el enlace usa `{{ .ConfirmationURL }}` y que `emailRedirectTo` (pasado desde el código en el paso 5) apunta al dominio correcto de la app (en desarrollo, `http://localhost:3000`; en producción, el dominio real).
   - Plantilla **"Reset Password"**: verificar que el enlace usa `{{ .ConfirmationURL }}` y que el `redirectTo` (pasado desde el código en el paso 7, hacia `/login/restablecer`) está permitido.
3. **Authentication → URL Configuration → Redirect URLs**: añadir las URLs de redirect usadas por el código (`/login/restablecer`, y la de confirmación de registro) para el dominio de desarrollo y de producción, si no están ya cubiertas por un wildcard.

Estado: **pendiente de confirmación del usuario** — estos cambios no se pueden aplicar ni verificar por código/MCP; el usuario debe realizarlos en el dashboard antes de probar el flujo de correo en los pasos 5–7.

## Risks

| Riesgo                                                                                                                                      | Mitigación                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El correo de verificación/recuperación cae en spam o Supabase usa el dominio sandbox por defecto                                            | Documentar en el plan que hay que configurar un dominio verificado en Authentication → Settings; en desarrollo probar con una cuenta de correo real, no asumir entrega instantánea.                                       |
| `username` duplicado provoca que falle el `insert` del trigger `handle_new_user`, dejando un usuario en `auth.users` sin fila en `profiles` | El formulario de `/registro` debe capturar el error de `signUp` (o del trigger, propagado como error 500 de Supabase) y mostrarlo como "nombre de usuario ya en uso" antes de dejar avanzar al estado "revisa tu correo". |
| Sesión no se refresca correctamente en Server Components si `middleware.ts` está mal configurado                                            | Seguir al pie de la letra el patrón oficial de `@supabase/ssr` para `middleware.ts` (matcher, `getAll`/`setAll` de cookies) y verificarlo manualmente recargando rutas server-rendered con sesión activa.                 |
| Migrar `nav.tsx`/`game-player.tsx` de `useAvUser` a `useSessionUser` rompe algo que hoy depende del shape de `StoredUser`                   | Revisar con grep todos los usos antes de eliminar `lib/av-user.ts` (ya identificados: `components/nav.tsx`, `components/game-player.tsx`, `app/login/page.tsx`) y confirmar cada uno compila tras la migración.           |
