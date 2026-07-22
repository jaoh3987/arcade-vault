# 02 — Home Landing

**Estado:** Implementado
**Dependencias:** 01-mvp-visual (portó Nav, globals.css, rutas base y lib/data.ts; este spec los reemplaza/extiende)
**Fecha:** 2026-07-21

**Objetivo:** Reemplazar `/` por la landing de `references/resources/templates/home-about/` (hero, features, rail de juegos, stats, actividad, pricing, CTA final) con todos sus estilos y animaciones, mover el grid de biblioteca actual a `/biblioteca`, agregar `/acerca-de` y actualizar el Nav global para reflejar las cuatro rutas.

## Alcance

### Incluye

- **`/` — Landing (Home) nueva**, portada de `home.jsx` con todos sus estilos de `styles.css`:
  - Hero con siluetas flotantes animadas (`FloatingSilhouettes`), eyebrow, título, CTAs ("EXPLORAR JUEGOS" → `/biblioteca`, "CREAR CUENTA" → `/login`), indicador de scroll.
  - Sección "¿POR QUÉ ARCADE VAULT?" (feature grid con iconos pixel-art).
  - Sección "JUEGOS DISPONIBLES AHORA" (rail de `MiniCard` con `GAMES.slice(0, 6)` de `lib/data.ts`, cada una navega a `/juegos/[id]`) + botón "VER TODOS LOS JUEGOS →" a `/biblioteca`.
  - Sección de stats decorativos (12+, MILES, GLOBAL).
  - Sección "ACTIVIDAD EN VIVO": ticker de últimas puntuaciones y top jugadores (datos mock estáticos del template, sin conexión a `av_scores` real).
  - Sección "PRECIOS" (plan único gratuito + FAQ), decorativa, botón "EMPEZAR GRATIS →" a `/login`.
  - CTA final ("INSERTAR MONEDA →") a `/biblioteca`.
  - Animaciones `reveal` on-scroll vía `IntersectionObserver`, igual que el template.
- **`/biblioteca` — grid de juegos actual**, movido tal cual desde `app/page.tsx` (mismo componente, misma lógica de búsqueda/filtro/estado vacío del spec 01), sin cambios funcionales.
- **`/acerca-de` — página About**, portada de `about.jsx`: hero de misión, highlights, banner divisor animado, formulario de contacto simulado (sin backend, mismo patrón mock que Auth: valida campos vacíos con shake, "envía" y muestra confirmación tipo terminal en el propio estado del componente).
- **Nav global actualizado**, portado de `nav.jsx` adaptado a App Router (como ya hace `components/nav.tsx` con `Link`/`usePathname`/`useAvUser`, no con el patrón `navigate`/`route` por props del template): agrega links "Inicio" (`/`) y "Acerca de" (`/acerca-de`), mantiene "Biblioteca" (ahora apuntando a `/biblioteca`) y "Salón de la Fama", conserva contador de créditos, botón de sesión y menú móvil con los mismos 5 links.
- **Reemplazo completo de `app/globals.css`** por el `styles.css` de esta plantilla (1744 líneas, superset del actual), conservando las directivas/imports de Tailwind ya presentes.
- **Actualización de enlaces existentes** que hoy apuntan a `/` como si fuera la biblioteca, para que apunten a `/biblioteca`:
  - "VOLVER AL VAULT" en `/juegos/[id]`.
  - "VOLVER AL VAULT" (o equivalente) en `/salon-de-la-fama`.
  - Redirect tras login / "jugar como invitado" en `/login`.
  - Cualquier redirect equivalente en el reproductor (`components/game-player.tsx`) si existe.

### No incluye

- **Conectar el ticker de "ACTIVIDAD EN VIVO" o el "TOP JUGADORES" a datos reales** (`av_scores`, `seededScores`, etc.). Quedan con los datos mock estáticos del template, igual que en el original.
- **Envío real del formulario de contacto** (sin backend, sin email, sin API). Sigue siendo 100% simulado en el cliente.
- **Créditos/monedas funcionales**, botones sociales, ni ninguna otra funcionalidad ya marcada como fuera de alcance en el spec 01.
- **Cambios a `/juegos/[id]`, `/juegos/[id]/jugar`, `/login` o `/salon-de-la-fama`** más allá de actualizar el destino de los enlaces "volver"/redirect mencionados arriba.
- **Nuevas rutas o secciones no presentes en `home.jsx`/`about.jsx`** (ej. blog, changelog).

## Modelo de datos

No se introduce ningún dato nuevo. La landing reutiliza `GAMES` de `lib/data.ts` (ya existente del spec 01) para el rail "JUEGOS DISPONIBLES AHORA". Los datos del ticker de actividad y del top de jugadores son arrays literales estáticos embebidos en el componente de la landing (igual que en `home.jsx`), no requieren tipos ni módulo de datos propio.

## Plan de implementación

1. **Mover biblioteca a `/biblioteca`.** Crear `app/biblioteca/page.tsx` con el contenido actual de `app/page.tsx` (sin cambios funcionales). El sistema sigue funcionando: la biblioteca ya es accesible en su nueva ruta.

2. **Reemplazar `app/globals.css`.** Sustituir el archivo completo por `styles.css` de `references/resources/templates/home-about/`, conservando las directivas de Tailwind ya presentes al inicio del archivo actual. Verificar visualmente que `/biblioteca`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login` y `/salon-de-la-fama` no se rompen con la hoja nueva (es superset, pero hay que confirmarlo).

3. **Landing (`/`).** Crear `app/page.tsx` nuevo (Client Component), portado de `home.jsx`: `FloatingSilhouettes`, `MiniCard`, `FeatureIcon`, hook `useReveal` (IntersectionObserver), y las 7 secciones (hero, why, games preview, stats, actividad, pricing, CTA final). CTAs usan `next/link`/`useRouter` hacia `/biblioteca`, `/login`, `/juegos/[id]`, `/salon-de-la-fama`. El rail de juegos consume `GAMES` de `lib/data.ts`.

4. **Página About (`/acerca-de`).** Crear `app/acerca-de/page.tsx` (Client Component), portado de `about.jsx`: hero de misión, highlights, banner divisor animado (`reveal`), formulario de contacto con validación local (shake en campos vacíos) y estado de confirmación tipo terminal, sin llamadas de red.

5. **Actualizar `components/nav.tsx`.** Agregar links "Inicio" (`/`) y "Acerca de" (`/acerca-de`) tanto en el nav de escritorio como en el panel móvil, ajustar "Biblioteca" para apuntar a `/biblioteca`, y actualizar `isActive` para cubrir las 4 rutas (`/`, `/biblioteca` + `/juegos/*`, `/salon-de-la-fama`, `/acerca-de`). Mantener contador de créditos, botón de sesión (`useAvUser`) y menú móvil tal como están.

6. **Actualizar enlaces "volver"/redirects.** Cambiar `href="/"` → `href="/biblioteca"` en `app/juegos/[id]/page.tsx` y `app/salon-de-la-fama/page.tsx`; cambiar `router.push("/")` → `router.push("/biblioteca")` en `app/login/page.tsx`; revisar `components/game-player.tsx` por cualquier redirect equivalente a `/` y actualizarlo igual.

7. **Verificación final.** `npm run lint` y `npm run build` sin errores; recorrer manualmente `/` (landing, scroll-reveal, CTAs), `/biblioteca`, `/acerca-de` (formulario), `/salon-de-la-fama`, `/juegos/[id]`, `/juegos/[id]/jugar` y `/login`, confirmando que el Nav de 4 links funciona en desktop y mobile, y que los "volver al vault" llevan a `/biblioteca`.

8. **Pruebas E2E con Playwright MCP.** Con la app corriendo (`npm run dev`), usar el MCP de Playwright para navegar cada ruta, tomar snapshots/capturas y validar los flujos de navegación y formularios listados abajo. Reportar cualquier hallazgo visual o funcional antes de dar el spec por completado.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] `/` renderiza la landing nueva: hero con siluetas animadas, sección "¿POR QUÉ ARCADE VAULT?", rail "JUEGOS DISPONIBLES AHORA" con 6 juegos de `GAMES`, sección de stats, "ACTIVIDAD EN VIVO" (ticker + top jugadores), "PRECIOS" y CTA final — visualmente equivalente al template original.
- [x] Las secciones con clase `reveal` aparecen animadas al hacer scroll hasta ellas (no todas visibles de golpe al cargar).
- [x] En la landing, "EXPLORAR JUEGOS" y "VER TODOS LOS JUEGOS →" navegan a `/biblioteca`; "CREAR CUENTA" y "EMPEZAR GRATIS →" navegan a `/login`; cada tarjeta del rail navega a `/juegos/[id]`; "VER SALÓN →" navega a `/salon-de-la-fama`.
- [x] `/biblioteca` muestra el mismo grid, buscador y filtros que antes funcionaban en `/` (sin regresión funcional del spec 01).
- [x] `/acerca-de` muestra hero de misión, highlights, banner divisor animado y formulario de contacto; enviar el formulario vacío dispara la animación de "shake" sin enviar nada; completarlo y enviarlo muestra la confirmación tipo terminal con el nombre ingresado.
- [x] El Nav muestra 4 links en este orden: Inicio, Biblioteca, Salón de la Fama, Acerca de — presentes tanto en el nav de escritorio como en el panel móvil (hamburguesa).
- [x] El link activo en el Nav se resalta correctamente en `/`, `/biblioteca` (incluyendo `/juegos/*`), `/salon-de-la-fama` y `/acerca-de`.
- [x] "VOLVER AL VAULT" en `/juegos/[id]` y en `/salon-de-la-fama` navegan a `/biblioteca` (no a `/`).
- [x] Completar login (o "jugar como invitado") redirige a `/biblioteca` (no a `/`).
- [x] El contador de créditos y el botón de sesión del Nav siguen funcionando igual que en el spec 01 en las 7 rutas de la app.
- [x] Ninguna pantalla existente (`/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon-de-la-fama`) presenta regresiones visuales tras reemplazar `globals.css`.
- [x] Una vez terminada la implementación, se ejecutan pruebas end-to-end con el MCP de Playwright recorriendo `/`, `/biblioteca`, `/acerca-de`, `/salon-de-la-fama`, `/juegos/[id]`, `/juegos/[id]/jugar` y `/login` en viewport desktop y mobile, verificando navegación del Nav (4 links + menú móvil), los redirects "volver al vault" → `/biblioteca`, y el flujo del formulario de contacto (vacío → shake, completo → confirmación).

## Decisiones tomadas y descartadas

- **Mover el grid de biblioteca de `/` a `/biblioteca` en vez de eliminarlo o duplicar contenido en la landing.** Se descartó dejar `/` sirviendo dos propósitos (landing + grid) porque el template separa claramente "Inicio" y "Biblioteca" como conceptos distintos con su propio link de Nav; mantener rutas separadas evita mezclar dos layouts muy distintos en una sola página.

- **Adoptar el nuevo `nav.jsx` (4 links) en vez de mantener el Nav actual de 2 links.** El pedido explícito de portar la landing "tal y como está" incluye su navegación; dejar el Nav viejo generaría un Nav inconsistente con las rutas nuevas (`/` y `/acerca-de` sin entrada).

- **Adaptar `nav.jsx`/`home.jsx`/`about.jsx` al patrón de App Router ya usado en `components/nav.tsx`** (`Link`, `usePathname`, `useAvUser`) **en vez de portar literalmente el patrón `navigate`/`route` por props del template** (diseñado para el router propio por hash del prototipo original). Ya se tomó esta misma decisión en el spec 01 y se mantiene por consistencia arquitectónica.

- **Reemplazar `globals.css` completo en vez de mergear clase por clase.** El `styles.css` de esta plantilla es un superset (mismas variables base + ~174 clases nuevas de home/about); reemplazar minimiza el riesgo de que las hojas diverjan sutilmente en variables compartidas (colores, spacing) entre specs.

- **Actualizar los 3 lugares que hoy redirigen a `/`** (detalle de juego, salón de la fama, login) **para que apunten a `/biblioteca`** en vez de dejarlos apuntando a la landing. Se prioriza preservar el flujo de usuario actual (volver al listado de juegos) sobre replicar el comportamiento original del template, donde esos botones no existían en ese contexto exacto.

- **Ticker de actividad y top jugadores quedan con datos mock estáticos del template, sin conectar a `av_scores`.** Conectar datos reales requeriría lógica adicional (ranking global, agregación) fuera del alcance de "portar la landing tal cual"; se preserva la decisión ya tomada en el spec 01 de que todo lo mock permanece mock salvo que se pida explícitamente lo contrario.

- **Formulario de contacto de `/acerca-de` queda 100% simulado (sin backend), igual que Auth.** Consistente con la decisión ya tomada en el spec 01 de "sin backend real"; no hay endpoint de contacto definido ni en alcance.

## Riesgos identificados

- **Reemplazo completo de `globals.css` puede introducir regresiones visuales en pantallas ya implementadas** (biblioteca, detalle, reproductor, login, salón) si alguna clase compartida cambió de definición entre el spec 01 y esta plantilla más nueva. Mitigación: recorrer visualmente las 5 pantallas existentes tras el reemplazo (paso 2 del plan) antes de continuar con la landing.

- **Hidratación con animaciones `reveal`/`IntersectionObserver`.** Igual que el riesgo ya identificado en el spec 01 para `localStorage`, observar el DOM en el render inicial de un Client Component puede causar parpadeos o mismatch si no se inicializa en `useEffect`. Mitigación: mantener `useReveal()` ejecutándose solo en `useEffect`, tal como en `home.jsx`/`about.jsx` originales.

- **Nav con 5 elementos (4 links + sesión) puede desbordar en viewports intermedios.** El Nav actual fue diseñado y probado con 2 links; agregar "Inicio" y "Acerca de" puede requerir ajustes de espaciado no cubiertos por el CSS portado tal cual. Mitigación: verificar el Nav en desktop y en el breakpoint donde aparece el menú móvil durante las pruebas con Playwright MCP (paso 8).

- **Pruebas E2E con Playwright sobre animaciones basadas en scroll (`reveal`) pueden ser inestables** si el test no espera a que el elemento entre en viewport antes de aserting. Mitigación: usar scroll explícito o esperas basadas en clase `in` antes de validar contenido revelado.

- **`Press Start 2P` en peso 400 únicamente** (riesgo ya documentado en el spec 01): la landing introduce títulos grandes (`home-title`, `about-title`) que podrían pedir `font-weight: 700` en el CSS portado. Mitigación: verificar que el CSS nuevo no fuerce ese peso sobre `Press Start 2P`.
