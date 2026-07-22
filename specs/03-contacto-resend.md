# SPEC 03 — Envío de correo real en /acerca-de con Resend

> **Estado:** Implementado
> **Depende de:** SPEC 02 (creó `/acerca-de` con formulario de contacto 100% simulado)
> **Fecha:** 2026-07-21
> **Objetivo:** Reemplazar el envío simulado del formulario de contacto en `/acerca-de` por un envío real de correo usando Resend, mediante un Server Action con validación de servidor y manejo de estados de carga/error.

## Alcance

**Incluye:**

- Instalar el paquete `resend` como dependencia del proyecto.
- Crear `app/acerca-de/actions.ts` con un Server Action `sendContactEmail(data)` (`"use server"`) que:
  - Valida en servidor que `name`, `email` y `msg` no estén vacíos, y que `email` tenga formato válido.
  - Si la validación falla, retorna un resultado de error sin llamar a Resend.
  - Si la validación pasa, invoca `resend.emails.send(...)` con asunto fijo, cuerpo en texto plano (nombre, email, mensaje) y `replyTo` = email del remitente.
  - Retorna un resultado tipado de éxito o error (incluyendo errores de la API de Resend, red, etc.) para que el cliente lo consuma.
- Actualizar `app/acerca-de/page.tsx` para invocar `sendContactEmail` en `onSubmit` en vez de simular el envío con `setSent`:
  - Nuevo estado de carga: mientras se espera la respuesta, el botón "ENVIAR MENSAJE" se deshabilita y muestra "ENVIANDO…".
  - Éxito: se muestra la misma UI de confirmación tipo terminal ya existente (spec 02), ahora disparada por una respuesta real de Resend.
  - Error: el formulario permanece visible (no se pierde lo escrito) y se muestra un mensaje de error tipo terminal (ej. `[FAIL] No se pudo enviar`), permitiendo reintentar.
  - Se mantiene el `shake` existente para el caso de campos vacíos detectado en cliente (sin llamar al Server Action en ese caso).
- Variables de entorno nuevas: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`.
  - Crear/actualizar `.env.example` documentando las tres variables (sin valores reales).
  - `.env.local` queda ignorado por git (ya cubierto por `.env*` en `.gitignore`).

**Fuera de alcance (para futuros specs):**

- Protección anti-spam/rate limiting del formulario (ej. captcha, límite por IP).
- Guardar los mensajes de contacto en alguna base de datos o log persistente propio (más allá de lo que Resend registre en su dashboard).
- Verificación de dominio propio en Resend (se asume que el usuario configura `CONTACT_FROM_EMAIL` según su propio dominio verificado o el sandbox `onboarding@resend.dev`, según corresponda en su cuenta).
- Notificaciones o auto-respuesta al usuario que envía el formulario (solo se envía correo al equipo, vía `CONTACT_TO_EMAIL`).
- Internacionalización o plantillas HTML de correo (el cuerpo queda en texto plano).

## Modelo de datos

No se introduce persistencia ni base de datos nueva. Se agrega un tipo de resultado para el Server Action:

```ts
// app/acerca-de/actions.ts
export interface ContactFormInput {
  name: string;
  email: string;
  msg: string;
}

export type SendContactEmailResult =
  | { ok: true }
  | { ok: false; error: string };

export async function sendContactEmail(
  data: ContactFormInput
): Promise<SendContactEmailResult>;
```

`ContactForm` (cliente, ya existente en `app/acerca-de/page.tsx`) se reutiliza tal cual como `ContactFormInput`.

## Plan de implementación

1. **Instalar dependencia.** Ejecutar `npm install resend`. El sistema sigue funcionando igual (aún no se usa el paquete).

2. **Variables de entorno.** Crear `.env.example` en la raíz con `RESEND_API_KEY=`, `CONTACT_TO_EMAIL=`, `CONTACT_FROM_EMAIL=` (sin valores reales) y un comentario breve de dónde obtener la API key (dashboard de Resend). El usuario copia `.env.example` a `.env.local` y completa sus valores reales antes del paso de verificación.

3. **Server Action.** Crear `app/acerca-de/actions.ts` con `"use server"`, el tipo `ContactFormInput`/`SendContactEmailResult`, la validación de servidor (campos no vacíos + regex simple de email) y la llamada a `new Resend(process.env.RESEND_API_KEY).emails.send(...)` con `from: process.env.CONTACT_FROM_EMAIL`, `to: process.env.CONTACT_TO_EMAIL`, `replyTo: data.email`, asunto fijo "Nuevo mensaje de contacto — Arcade Vault" y cuerpo en texto plano con nombre/email/mensaje. Captura cualquier excepción y la retorna como `{ ok: false, error }`. Archivo aislado, aún no conectado a la UI.

4. **Conectar el formulario.** Modificar `app/acerca-de/page.tsx`: agregar estado `sending`/`error`, hacer `onSubmit` async, llamar a `sendContactEmail(form)` tras pasar la validación de cliente existente, y manejar los tres resultados (éxito → `setSent`, error → `setError` + mensaje terminal de fallo, loading → deshabilitar botón con texto "ENVIANDO…"). El formulario queda completamente funcional de punta a punta.

5. **Verificación final.** `npm run lint` y `npm run build` sin errores. Con `.env.local` configurado con credenciales reales de Resend (modo sandbox o dominio verificado), correr `npm run dev` y probar manualmente en `/acerca-de`: envío exitoso (llega el correo, se muestra confirmación terminal), envío con campos vacíos (shake, sin llamar al Server Action), y un caso de error simulado (ej. `RESEND_API_KEY` inválida temporalmente) para confirmar que se muestra el estado de error sin perder lo escrito en el formulario.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `.env.example` existe en la raíz con `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL` documentadas (sin valores reales).
- [x] Enviar el formulario con campos vacíos dispara la animación de "shake" y no invoca el Server Action (no hay intento de envío a Resend).
- [x] Enviar el formulario completo con credenciales de Resend válidas en `.env.local` hace que llegue un correo real a `CONTACT_TO_EMAIL`, con asunto "Nuevo mensaje de contacto — Arcade Vault" y el nombre/email/mensaje del formulario en el cuerpo.
- [x] El correo recibido tiene `replyTo` configurado con el email ingresado en el formulario.
- [x] Mientras se espera la respuesta del Server Action, el botón cambia a "ENVIANDO…" y queda deshabilitado (no se puede hacer doble submit).
- [x] Si el envío es exitoso, se muestra la UI de confirmación tipo terminal ya existente, con el nombre ingresado.
- [x] Si el envío falla (ej. API key inválida), el formulario permanece visible con los datos ingresados intactos y se muestra un mensaje de error tipo terminal, permitiendo reintentar sin perder lo escrito.
- [x] Las variables `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL` se leen solo desde el Server Action (`app/acerca-de/actions.ts`), nunca expuestas al cliente.

## Decisiones tomadas y descartadas

- **Server Action en vez de Route Handler API.** Next 16 App Router permite invocar funciones server-side directamente desde un formulario cliente sin crear un endpoint HTTP explícito; se descartó `app/api/contacto/route.ts` por ser una capa adicional innecesaria ya que el único consumidor es este mismo formulario.

- **Variables de entorno para destinatario/remitente en vez de hardcodear direcciones.** Evita exponer correos reales en el código/spec y permite cambiar de dominio verificado o usar el sandbox de Resend sin tocar código.

- **Validación de servidor además de la de cliente ya existente.** El cliente solo revisa campos vacíos (UX inmediata); el servidor repite esa validación más formato de email, porque un Server Action es un endpoint invocable directamente y no debe confiar ciegamente en el cliente.

- **Errores de envío mostrados en la propia UI del formulario (estado de error dedicado) en vez de reusar el "shake" genérico.** El shake ya comunica "faltan campos"; un fallo de red/API es una categoría distinta de error y merece su propio mensaje para no confundir al usuario sobre qué corregir.

- **Cuerpo del correo en texto plano, sin plantilla HTML.** Mantiene el Server Action simple; una plantilla HTML de marca queda fuera de alcance de "que el envío funcione".

- **Sin protección anti-spam en este spec.** Rate limiting o captcha son una preocupación de producto/seguridad independiente que amerita su propia definición (proveedor, umbral, UX de bloqueo) y no bloquea el objetivo de "el formulario envía correos reales".

- **`.env.example` versionado, `.env.local` ignorado.** Sigue la convención estándar de Next.js (`.env*` ya está en `.gitignore`); documentar las claves esperadas sin comprometer secretos reales.

## Riesgos identificados

- **`CONTACT_FROM_EMAIL` con dominio no verificado en Resend.** Resend rechaza envíos si el remitente no pertenece a un dominio verificado en la cuenta (fuera del sandbox `onboarding@resend.dev`). Mitigación: documentar en `.env.example` que en desarrollo se puede usar el remitente sandbox, y que en producción requiere dominio verificado.

- **Variables de entorno faltantes en runtime.** Si `RESEND_API_KEY`, `CONTACT_TO_EMAIL` o `CONTACT_FROM_EMAIL` no están definidas, el Server Action fallaría de forma poco clara. Mitigación: el `try/catch` del Server Action captura cualquier error de inicialización/envío y lo retorna como `{ ok: false, error }`, mostrando el estado de error en la UI en vez de un 500 opaco.

- **Límites de la cuenta de Resend (rate limit / cuota del plan gratuito).** Sin protección anti-spam (fuera de alcance), un uso intensivo del formulario podría agotar la cuota y empezar a fallar envíos legítimos. Mitigación: ninguna en este spec; queda como riesgo aceptado y candidato a spec futuro de anti-spam.

- **Server Actions y `NODE_ENV`/caché de Next 16.** Al ser una versión más nueva que la conocida por defecto, conviene confirmar contra `node_modules/next/dist/docs/01-app/` el comportamiento actual de Server Actions (revalidación, límites de tamaño de payload) antes de implementar, por si hay cambios respecto a versiones previas de Next.
