# SPEC 17 — Inicio de sesión con Google y GitHub (OAuth)

> **Estado:** Implementado
> **Depende de:** SPEC 16 (Autenticación real con Supabase Auth — núcleo)
> **Fecha:** 2026-08-02
> **Objetivo:** Convertir los botones decorativos de Google y GitHub de `/login` y `/registro` en inicio de sesión real vía Supabase Auth OAuth, resolviendo el `username` del perfil para las cuentas creadas por esta vía.

---

## Scope

**In:**

- **Handler OAuth en `/login` y `/registro`**: los botones `◆ GOOGLE` y `▣ GITHUB` llaman a `supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })`.
- **Ruta de callback** `app/auth/callback/route.ts` (Route Handler): intercambia el `code` de la URL por sesión (`exchangeCodeForSession`) usando el cliente de servidor de `lib/supabase/server.ts`, y redirige a `/biblioteca` (o a `/completar-perfil` si falta `username`, ver siguiente punto).
- **Resolución del `username` para cuentas OAuth**: los proveedores no entregan el `username` que pide la app, así que el trigger `handle_new_user` de SPEC 16 no puede rellenarlo. Se ajusta el trigger para que, cuando `raw_user_meta_data->>'username'` sea `null`, derive un candidato del proveedor (`user_name`, `preferred_username`, `full_name` o la parte local del email) y le añada un sufijo numérico si ya está tomado.
- **Pantalla `app/completar-perfil/page.tsx`**: si tras el callback el `username` del perfil es un valor derivado automáticamente (o el usuario quiere cambiarlo), permite fijarlo una vez. Se marca con una columna `username_confirmed boolean default false` en `profiles`; el callback redirige ahí mientras sea `false`.
- **Manejo de errores OAuth**: si el callback llega con `error`/`error_description`, redirige a `/login` mostrando el mensaje.
- **Configuración de los proveedores en Supabase** (dashboard, paso manual documentado): crear la OAuth app de Google y la de GitHub, cargar client id/secret en Authentication → Providers, y registrar las Redirect URLs (`http://localhost:3000/auth/callback` y la de producción).

**Fuera de alcance (para specs futuras):**

- Otros proveedores (Discord, Twitch, Apple).
- Vincular varias identidades (Google + GitHub + email) a una misma cuenta — se acepta el comportamiento por defecto de Supabase para emails coincidentes.
- Vincular `scores` a la cuenta — es SPEC 18.
- Avatar del proveedor en el perfil o en el header.
- Editar el `username` después de confirmarlo.

---

## Data model

**Cambio en `profiles`** (migración vía `apply_migration`):

```sql
alter table public.profiles
  add column username_confirmed boolean not null default false;
```

Las cuentas creadas por email+contraseña (SPEC 16) se crean con `username_confirmed = true` (el usuario lo escribió en `/registro`); las creadas por OAuth arrancan en `false` hasta pasar por `/completar-perfil`.

**Trigger `handle_new_user` reescrito** — pseudocódigo de la lógica, no el SQL final:

1. `candidate := raw_user_meta_data->>'username'`.
2. Si es `null`, probar en orden: `user_name`, `preferred_username`, `full_name` normalizado, y por último `split_part(email, '@', 1)`.
3. Si el candidato ya existe en `profiles.username`, añadir sufijo numérico incremental (`kai`, `kai2`, `kai3`…).
4. `username_confirmed := (raw_user_meta_data->>'username') is not null`.

**Sin cambios en `SessionUser`** — `lib/supabase/auth.ts` sigue exponiendo `{ id, email, username }`; se añade `usernameConfirmed: boolean` para que el callback y la UI sepan si hay que pasar por `/completar-perfil`.

---

## Implementation plan

1. **Migración**: añadir `username_confirmed` a `profiles` y reescribir `handle_new_user` con la lógica de derivación + sufijo.
   Verificación: crear un usuario de prueba por email (queda `true`) y otro simulando metadata sin `username` (queda `false` con username derivado).

2. **`app/auth/callback/route.ts`**: Route Handler que hace `exchangeCodeForSession` y redirige según `username_confirmed`; maneja el caso de error en la URL.
   Verificación: con el proveedor ya configurado, completar un login y aterrizar en la ruta correcta.

3. **Configurar Google y GitHub en el dashboard de Supabase** (paso manual): OAuth apps, client id/secret, redirect URLs de dev y producción.
   Verificación: los proveedores aparecen habilitados en Authentication → Providers.

4. **Cablear los botones sociales en `app/login/page.tsx` y `app/registro/page.tsx`**: `signInWithOAuth` con `redirectTo` al callback, estado de carga por botón.
   Verificación: clic en cada botón abre el consentimiento del proveedor y vuelve con sesión activa.

5. **`app/completar-perfil/page.tsx`**: formulario de `username` único que hace `update` sobre `profiles` y marca `username_confirmed = true`; valida duplicados mostrando el error.
   Verificación: entrar con una cuenta OAuth nueva, fijar el username y confirmar que ya no vuelve a pedirlo en logins posteriores.

6. **Exponer `usernameConfirmed` en `useSessionUser()`** (`lib/supabase/auth.ts`).
   Verificación: el header muestra el username correcto en ambos tipos de cuenta.

7. **Verificación final**: `npm run lint` y `npm run build` sin errores; recorrido de login con Google, con GitHub y con email+contraseña sin regresiones.

---

## Acceptance criteria

- [x] Los botones de Google y GitHub en `/login` y `/registro` inician un flujo OAuth real (ya no son decorativos).
- [x] Completar el consentimiento de Google deja al usuario con sesión activa y lo devuelve a la app.
- [x] Completar el consentimiento de GitHub deja al usuario con sesión activa y lo devuelve a la app.
- [x] Una cuenta creada por OAuth tiene su fila en `profiles` con un `username` no nulo y `username_confirmed = false`.
- [x] Un usuario OAuth nuevo es redirigido a `/completar-perfil`; tras fijar su username, `username_confirmed` pasa a `true` y los logins siguientes van directo a `/biblioteca`.
- [x] Intentar fijar un `username` ya existente en `/completar-perfil` muestra un error y no rompe la sesión.
- [x] Una cuenta creada por email+contraseña (SPEC 16) tiene `username_confirmed = true` desde el registro y nunca pasa por `/completar-perfil`.
- [x] Un callback con `error` en la URL redirige a `/login` mostrando el mensaje, sin pantalla en blanco.
- [x] El login con email + contraseña de SPEC 16 sigue funcionando igual, incluida la verificación por correo.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisions

- **Sí: derivar el `username` en el trigger con sufijo numérico** en vez de fallar el registro OAuth — el proveedor nunca entrega un username garantizado ni único, y fallar el trigger dejaría usuarios en `auth.users` sin perfil (riesgo ya identificado en SPEC 16).
- **Sí: columna `username_confirmed`** en vez de deducir "perfil incompleto" por heurística sobre el username — un booleano explícito es verificable y no depende de adivinar si un nombre fue derivado o elegido.
- **Sí: Route Handler `app/auth/callback/route.ts`** — es el patrón de `@supabase/ssr` para el intercambio de código en App Router; hacerlo en el cliente expondría el flujo a condiciones de carrera con el middleware.
- **No: soportar más proveedores que Google y GitHub** — son los dos que ya estaban dibujados en la UI; añadir otros es coste de configuración sin demanda.
- **No: vincular identidades múltiples manualmente** — se acepta el comportamiento por defecto de Supabase; gestionarlo bien requiere UI de "cuentas conectadas", que es otro spec.

---

## Risks

| Riesgo                                                                                                | Mitigación                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Redirect URL mal configurada en el proveedor → el callback falla en producción pero funciona en local | Registrar explícitamente las URLs de dev y producción en el dashboard de Supabase y en cada OAuth app antes de dar el spec por terminado.             |
| Un usuario ya registrado por email hace login con Google usando el mismo correo                       | Se acepta el comportamiento por defecto de Supabase (vinculación por email verificado); documentarlo y probarlo explícitamente para saber qué ocurre. |
| El sufijo numérico del trigger entra en bucle si hay muchas colisiones                                | Acotar el bucle a un número máximo de intentos y caer a un sufijo aleatorio corto si se supera.                                                       |
| Secretos OAuth filtrados en el repo                                                                   | Client id/secret viven solo en el dashboard de Supabase, nunca en `.env` del repo ni en el código.                                                    |
