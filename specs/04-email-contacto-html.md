# SPEC 04 — Plantilla HTML con estilo del sitio para el correo de contacto

> **Estado:** Implementado
> **Depende de:** SPEC 03 (envío real de correo con Resend en `/acerca-de`)
> **Fecha:** 2026-07-21
> **Objetivo:** Reemplazar el cuerpo de texto plano del correo interno de contacto por una plantilla HTML con el estilo visual de Arcade Vault (fondo oscuro, acentos cian/magenta/dorado, look tipo terminal), manteniendo el texto plano como fallback.

## Alcance

**Incluye:**

- Crear `app/acerca-de/email-template.ts` con una función `buildContactEmailHtml(data: ContactFormInput): string` que genera el HTML del correo interno (a `CONTACT_TO_EMAIL`) con:
  - Estilos **inline** (no clases CSS externas), fondo oscuro (`--bg`/`--bg-2`), texto claro (`--ink`), acentos en cian/magenta/dorado.
  - Tipografía monoespaciada web-safe (ej. `"Courier New", monospace`), sin depender de `Press Start 2P` ni de `@font-face`.
  - Encabezado con "ARCADE VAULT" en cian.
  - Borde/línea decorativa tipo terminal (ej. separador con color de acento) enmarcando el contenido.
  - Cuerpo con nombre, email y mensaje del formulario, bien formateados (saltos de línea del mensaje preservados).
  - Footer con texto "Enviado desde el formulario de contacto de Arcade Vault" + fecha/hora de envío.
- Actualizar `app/acerca-de/actions.ts` para importar `buildContactEmailHtml` y pasar su resultado como `html` en la llamada a `resend.emails.send(...)`, **manteniendo** el campo `text` (texto plano) tal como está hoy.
- Verificación visual del HTML renderizado (ver plan de implementación) antes de dar la spec por completada.

**Fuera de alcance (para futuros specs):**

- Correo de auto-respuesta/confirmación al usuario que llena el formulario (sigue sin existir, tal como quedó decidido en spec 03).
- Uso de `Press Start 2P` u otras fuentes personalizadas vía `@font-face` en el correo (riesgo de incompatibilidad con clientes de correo, ej. Outlook de escritorio).
- Librerías de terceros para construir el HTML (`react-email` u otras) — se usa un string con template literals.
- Pruebas automatizadas de renderizado de correo en distintos clientes (Gmail, Outlook, Apple Mail, etc.) — la verificación es manual/visual.
- Cambios al asunto del correo, a `replyTo`, o a la validación de servidor ya existente (se mantienen igual que en spec 03).

## Modelo de datos

No se introduce persistencia nueva ni cambios al tipo `ContactFormInput`/`SendContactEmailResult` ya definidos en `app/acerca-de/actions.ts` (spec 03). Se agrega una única función de presentación:

```ts
// app/acerca-de/email-template.ts
import type { ContactFormInput } from "./actions";

export function buildContactEmailHtml(data: ContactFormInput): string;
```

Recibe los mismos `{ name, email, msg }` ya validados por el Server Action y retorna un string HTML completo (con estilos inline) listo para pasar como `html` a `resend.emails.send(...)`. No mantiene estado ni depende de nada externo (función pura).

## Plan de implementación

1. **Crear `app/acerca-de/email-template.ts`.** Definir `buildContactEmailHtml(data: ContactFormInput): string` que arma el HTML completo (`<html><body>...`) con estilos inline: contenedor con fondo `--bg`/`--bg-2`, borde/línea decorativa en cian o magenta, encabezado "ARCADE VAULT" en cian, bloque con nombre/email, bloque con el mensaje (preservando saltos de línea con `white-space: pre-wrap` inline o `<br>` por línea, escapando `&`, `<`, `>` antes de interpolar), y footer con el texto de origen + fecha/hora (`new Date().toLocaleString("es-...")` o similar). Archivo aislado, sin conectar aún — el sistema sigue funcionando igual que hoy.

2. **Conectar la plantilla al Server Action.** En `app/acerca-de/actions.ts`, importar `buildContactEmailHtml` y agregar `html: buildContactEmailHtml({ name, email, msg })` a la llamada existente de `resend.emails.send(...)`, dejando `text` intacto como está hoy. El correo interno pasa a enviarse con versión HTML + texto plano.

3. **Verificación visual del HTML.** Antes de probar el envío real, previsualizar el HTML generado (ej. imprimiendo el string de `buildContactEmailHtml(...)` con datos de prueba y abriéndolo como archivo `.html` en el navegador, o usando la vista previa de Resend si está disponible) para confirmar que el layout, colores y texto se ven correctamente antes de gastar un envío real.

4. **Verificación final.** `npm run lint` y `npm run build` sin errores. Con `.env.local` configurado con credenciales reales de Resend, correr `npm run dev` y usar el MCP de Playwright para navegar a `/acerca-de`, completar el formulario con datos de prueba y hacer submit, verificando que se muestra la UI de confirmación tipo terminal (igual que en spec 03/02). Luego, revisar manualmente la bandeja de `CONTACT_TO_EMAIL` para confirmar que el correo recibido muestra la plantilla con estilo (fondo oscuro, acentos, encabezado, footer) y que el contenido (nombre, email, mensaje con saltos de línea) es correcto — esta parte no es automatizable con Playwright porque no accede al cliente de correo. Revisar también que el fallback de texto plano sigue presente (ej. viendo el "código fuente" del correo en el cliente de email).

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `app/acerca-de/email-template.ts` existe y exporta `buildContactEmailHtml(data: ContactFormInput): string`.
- [x] El HTML generado usa únicamente estilos inline (sin `<style>` externo ni clases CSS que dependan de `globals.css`).
- [x] El HTML generado no referencia `Press Start 2P` ni ningún `@font-face`; usa una fuente monoespaciada web-safe.
- [x] El correo interno recibido en `CONTACT_TO_EMAIL` muestra: encabezado "ARCADE VAULT" en cian, un borde/línea decorativa de acento, el nombre y email del remitente, el mensaje con sus saltos de línea preservados, y un footer con el texto de origen + fecha/hora de envío.
- [x] El correo recibido conserva el fallback de texto plano (`text`) además del `html`, verificable en el código fuente del correo desde el cliente de email.
- [x] El asunto ("Nuevo mensaje de contacto — Arcade Vault"), el `replyTo` y la validación de servidor existentes (spec 03) siguen funcionando sin cambios.
- [x] No se agrega ningún envío de correo adicional (ej. auto-respuesta al usuario) — sigue enviándose un único correo, al equipo.

## Decisiones tomadas y descartadas

- **Estilos inline en vez de `<style>` o clases CSS externas.** La mayoría de clientes de correo (Gmail, Outlook) ignoran o eliminan `<style>` en el `<head>` y no cargan hojas de estilo externas; los estilos inline son el único método confiable para email HTML.

- **Sin `Press Start 2P` ni `@font-face` en el correo.** Se descartó replicar la tipografía pixel del sitio porque los clientes de correo tienen soporte muy inconsistente de `@font-face` (Outlook de escritorio no lo soporta en absoluto); se prioriza que el correo se vea correctamente en la mayoría de clientes sobre la fidelidad visual exacta al sitio.

- **String con template literals en vez de `react-email`.** Se descartó agregar `@react-email/components`/`@react-email/render` por ser dos dependencias nuevas para un solo template; una función que retorna un string HTML es suficiente para el alcance actual y no introduce herramientas de build adicionales.

- **Archivo separado `email-template.ts` en vez de HTML inline dentro de `actions.ts`.** Mantiene `actions.ts` enfocado en validación/envío (spec 03) y separa la responsabilidad de presentación, facilitando editar el diseño del correo sin tocar la lógica del Server Action.

- **Se mantiene `text` (texto plano) junto con `html`.** No rompe compatibilidad con clientes de correo antiguos o que bloquean HTML por defecto; Resend/los clientes eligen automáticamente cuál mostrar.

- **Verificación del formulario automatizada con Playwright MCP, verificación del contenido del correo manual.** Playwright puede probar el flujo del formulario (UI) de punta a punta, pero no tiene acceso a la bandeja de entrada de `CONTACT_TO_EMAIL`; esa parte queda como paso manual, igual que ya lo era en spec 03.

- **Sin correo de auto-respuesta al usuario.** Se reafirma la decisión ya tomada en spec 03 de no enviar confirmación al remitente del formulario; este spec solo mejora el correo interno existente.

## Riesgos identificados

- **Renderizado inconsistente entre clientes de correo.** Aun con estilos inline, clientes como Outlook de escritorio (motor Word) pueden ignorar `border-radius`, `box-shadow` u otros estilos CSS modernos, haciendo que el correo se vea distinto a la previsualización en navegador. Mitigación: usar solo propiedades CSS básicas y ampliamente soportadas (colores, bordes simples, padding, tipografía), y hacer la verificación visual del paso 3 del plan antes de dar por buena la plantilla.

- **Modo oscuro/claro del cliente de correo puede alterar los colores.** Algunos clientes (ej. Gmail, Apple Mail) aplican su propio "dark mode" invirtiendo o ajustando colores de fondo/texto, lo que podría romper el contraste pensado para fondo oscuro fijo. Mitigación: fijar explícitamente `background-color` en los elementos contenedores (no depender de `background: transparent`), y aceptar que el resultado no será pixel-perfect en todos los clientes.

- **HTML malformado por interpolación directa del mensaje del usuario.** Si `data.msg` contiene caracteres como `<`, `>` o `&`, insertarlos sin escapar en el HTML podría romper el layout del correo (aunque no representa un riesgo de seguridad para el remitente, ya que el HTML se renderiza en el cliente de correo del equipo, no en un navegador con sesión). Mitigación: escapar `name`, `email` y `msg` (reemplazar `&`, `<`, `>`) antes de interpolarlos en el HTML dentro de `buildContactEmailHtml`.
