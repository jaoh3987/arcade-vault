# Auditoría móvil — bitácora (mobile-porter)

Rutas cubiertas por `specs/13-skin-mando-mk-ii.md` en adelante (`/`, `/biblioteca`,
`/juegos/[id]`, `/salon-de-la-fama`, `/acerca-de`, `/login`). `/juegos/[id]/jugar` queda fuera:
territorio cerrado de los specs 12/13.

| Ruta      | 390×844 | 360×800 | 768×1024 | Landscape 844×390 | safe-area | Fecha      | Nota                                                                                          |
| --------- | ------- | ------- | -------- | ------------------ | --------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `/login`  | OK      | OK      | OK       | OK                  | Sí        | 2026-07-29 | Ver detalle abajo. Nav (`components/nav.tsx` breakpoint) y `.auth-card` corregidos.               |

## `/login` — detalle de la corrida 2026-07-29

**Síntomas encontrados (antes de tocar CSS):**

| Ruta     | Viewport   | Síntoma                                                                                     | Selector                          | Severidad |
| -------- | ---------- | -------------------------------------------------------------------------------------------- | ---------------------------------- | --------- |
| `/login` | 844×390    | Overflow horizontal (`scrollWidth` 919 vs `innerWidth` 844): el nav no colapsa a hamburguesa | `.av-nav` (breakpoint `840px`)     | Alta      |
| `/login` | 390×844    | Botón "JUGAR COMO INVITADO" 41px de alto (bajo 44px)                                          | `.auth-card .btn.ghost`            | Media     |
| `/login` | 390×844    | Botones "GOOGLE"/"GITHUB" ~39.5-40px de alto (bajo 44px)                                      | `.social .btn`                     | Media     |
| `/login` | 390×844    | Botón hamburguesa 41px de alto (bajo 44px)                                                    | `.av-nav .hamburger`               | Baja      |
| `/login` | 768×1024   | Pestañas "INICIAR SESIÓN"/"CREAR CUENTA" 38px de alto (bajo 44px), mismos botones de arriba  | `.auth-tabs button`, `.btn.ghost`  | Media     |
| —        | todos      | `env(safe-area-inset-*)` no se usaba en nav, panel móvil ni `.av-auth-wrap` pese a `viewportFit: "cover"` | `.av-nav`, `.av-mobile-panel`, `.av-auth-wrap` | Media (deuda transversal, spec 12/13) |

**Correcciones aplicadas en `app/globals.css`:**

- Breakpoint del colapso del nav (`components/nav.tsx` vía CSS) subido de `840px` a `900px`
  (reutiliza el `900px` ya presente en el inventario). Resuelve la "Limitación conocida" anotada
  en `specs/12-controles-tactiles-movil.md:197` para anchos de landscape de teléfono comunes
  (844px iPhone 12/13, 851px Pixel 5) que superaban 840 por poco.
- `.av-nav .hamburger` y `.av-nav .logo` con `min-height: 44px` dentro del mismo bloque
  `@media (max-width: 900px)` — no afecta escritorio porque el hamburguesa no existe visible ahí.
- Nuevo bloque `@media (max-width: 900px) { .auth-card .btn.ghost, .auth-tabs button, .social .btn { min-height: 44px; } }`
  (reutiliza el breakpoint 900 recién ajustado, en vez de crear uno nuevo) para cumplir el
  objetivo táctil de 44×44px en "JUGAR COMO INVITADO", GOOGLE/GITHUB y las pestañas
  INICIAR SESIÓN/CREAR CUENTA.
- `env(safe-area-inset-*)` aplicado con `calc()` sumado al padding existente (no lo reemplaza) en:
  `.av-nav` (top/left/right, en el bloque base y en el `@media (max-width: 900px)`),
  `.av-mobile-panel` (top/right/bottom) y `.av-auth-wrap` (los 4 lados, es el contenedor de
  `/login`).

**No se tocó:** `.home-hero`, `.game-arena`, ningún engine/motor, `lib/scores.ts`, `lib/data.ts`,
el mando táctil (`components/games/gamepad/*`), ni `.cover-*`.

**Verificación:**

- `npm run lint` — limpio.
- `npm run build` — limpio (8 rutas generadas, sin errores de TypeScript).
- `npm run check:games` — verde, 4 juegos coinciden entre `GAMES` y la tabla `games`.
- `1280×800` (control de no-regresión): confirmado idéntico al estado previo a los cambios,
  incluido el wrap pre-existente de "Salón de la Fama"/"Acerca de" en `.av-nav .links`
  (verificado comparando contra el servidor de producción sin tocar, que mostraba el mismo wrap
  con las mismas medidas exactas de bounding box — no es una regresión introducida en esta
  corrida ni corresponde a `/login`, es un defecto compartido de `.av-nav .links` a nivel de toda
  la app; queda anotado para una futura corrida si el usuario decide abordarlo).
- Consola del navegador sin errores ni warnings nuevos en ninguno de los 5 viewports.

**Nota de entorno:** el proceso que escuchaba en el puerto 3000 al iniciar esta corrida era un
`next start` (build de producción), no `next dev` — el CSS no recargaba entre ediciones. Se
levantó `next dev -p 3001` para verificar en caliente; el build de producción (`npm run build`)
se corrió al final sobre el código ya editado y terminó limpio.

## Rutas pendientes (orden por defecto)

1. ~~`/`~~ — pendiente
2. `/biblioteca` — pendiente
3. `/juegos/[id]` — pendiente
4. `/salon-de-la-fama` — pendiente
5. `/acerca-de` — pendiente
6. ~~`/login`~~ — **hecho** (esta corrida)

Siguiente sugerida: `/` (según el orden por defecto de la Fase 1, ya que no se ha auditado
ninguna ruta anterior a `/login` todavía).
