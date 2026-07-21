# 01 — MVP Visual de Arcade Vault

**Estado:** Implementado
**Dependencias:** Ninguna (primer spec del proyecto)
**Fecha:** 2026-07-20

**Objetivo:** Portar al App Router de Next.js, usando Tailwind v4 y los assets de `references/resources/templates/`, las cinco pantallas visuales de Arcade Vault (biblioteca, detalle de juego, reproductor simulado, autenticación falsa y salón de la fama) con navegación real, datos mock y estado local, sin implementar la lógica de ningún juego.

## Alcance

### Incluye

- **Rutas reales de App Router:**
  - `/` — Biblioteca (grid de juegos, búsqueda, filtro por categoría)
  - `/juegos/[id]` — Detalle de juego (info, tabla de mejores puntuaciones, botón jugar)
  - `/juegos/[id]/jugar` — Reproductor (HUD, arena visual con sprites CSS, puntaje autoincremental simulado, pausa/fin/reinicio, guardar puntuación)
  - `/login` — Autenticación falsa (iniciar sesión / crear cuenta / invitado)
  - `/salon-de-la-fama` — Salón de la fama (podio + tabla por juego, tabs)
- **Nav global** (logo, links, contador de créditos, botón de sesión, menú móvil) presente en todas las rutas vía layout.
- **Datos mock** (`GAMES`, `CATS`, generador `seededScores`) portados a un módulo TS compartido.
- **Persistencia mock en localStorage:** sesión de usuario (`av_user`) y puntuaciones guardadas (`av_scores`), igual que el template.
- **Estilos:** hoja de estilos del template portada a `app/globals.css` (o archivo importado), variables CSS, clases retro/neón, tipografías vía `next/font/google`.
- **Responsive y estados vacíos** ya presentes en el template (ej. "NO HAY RESULTADOS" en biblioteca).

### No incluye

- **Lógica de juego real.** El "reproductor" solo simula un puntaje que sube solo (`setInterval`); no hay ningún juego jugable (Bloque Buster, Caída, Serpentina, etc. son solo tarjetas/portadas).
- **Backend o autenticación real.** Sin API, sin validación de credenciales, sin base de datos. Todo es local (`localStorage`) y falso.
- **Persistencia de puntuaciones entre dispositivos/usuarios reales**, ranking global real, ni sincronización.
- **Botones sociales funcionales** (Google/GitHub en Auth quedan solo visuales, sin acción).
- **Créditos/monedas funcionales** (el contador "CRÉDITOS · 03" del Nav es decorativo, como en el template).
- **Cualquier pantalla o flujo no presente en los templates** (ej. perfil de usuario, configuración, tienda).

## Modelo de datos

No se introduce persistencia real ni base de datos; todo es mock/local. Estructuras:

### `lib/data.ts` (mock compartido, portado de `data.jsx`)

```ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;       // clase CSS de portada (ej. "cover-bricks")
  color: "cyan" | "magenta" | "green" | "yellow";
  best: number;
  plays: string;        // ej. "12.4K"
}

export const GAMES: Game[];
export const CATS: ("TODOS" | GameCategory)[];

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // dd/mm/aaaa
}

export function seededScores(seed: number, count?: number): ScoreRow[];
```

### `localStorage` (client-side, sin tipos de servidor)

- `av_user`: `{ name: string } | null` — sesión falsa activa.
- `av_scores`: `Array<{ game: string; score: number; name: string; at: number }>` — puntuaciones guardadas desde el reproductor.

Ambas claves se leen/escriben directamente desde los Client Components correspondientes (Auth y Reproductor), igual que en el template original.

## Plan de implementación

1. **Datos mock.** Crear `lib/data.ts` con `GAMES`, `CATS`, `ScoreRow` y `seededScores`, portados de `data.jsx` con tipos TS. Sistema sigue funcionando (scaffold intacto, sin uso aún).

2. **Fuentes y estilos base.** Configurar `Press Start 2P`, `Courier Prime` y `JetBrains Mono` vía `next/font/google` en `app/layout.tsx`. Portar `styles.css` a `app/globals.css` (variables CSS, clases `.btn`, `.card`, `.chip`, `.pixel`, animaciones, fondo `.av-bg`/`.av-noise`, etc.), conservando los `@import`/directivas Tailwind existentes. La página por defecto de Next sigue renderizando, ahora con el look retro cargado.

3. **Layout raíz y Nav.** Crear `components/nav.tsx` (Client Component) portado de `nav.jsx`: logo, links a `/` y `/salon-de-la-fama`, contador de créditos decorativo, botón de sesión (lee `av_user` de `localStorage`), menú móvil. Integrar `Nav` + footer en `app/layout.tsx`. La app ya navega entre rutas placeholder con el chrome completo.

4. **Biblioteca (`/`).** Reemplazar `app/page.tsx` por la pantalla de biblioteca (Client Component), portada de `biblioteca.jsx`: hero, buscador, chips de categoría, grid de `GameCard` con tilt, estado vacío. Cada tarjeta enlaza a `/juegos/[id]` con `next/link`/`useRouter`.

5. **Detalle de juego (`/juegos/[id]`).** Crear `app/juegos/[id]/page.tsx`, portado de `detalle.jsx`: portada, tags, descripción, stat-strip, leaderboard (`seededScores`), botones "JUGAR AHORA" (→ `/juegos/[id]/jugar`) y "VOLVER AL VAULT" (→ `/`). Manejar `id` inexistente con `notFound()`.

6. **Autenticación falsa (`/login`).** Crear `app/login/page.tsx`, portado de `auth.jsx`: tabs iniciar/crear cuenta, formulario sin validación real, botón "jugar como invitado", botones sociales decorativos. Al enviar, guarda `{ name }` en `localStorage` (`av_user`) y redirige a `/`. El botón de sesión del Nav ya refleja el nombre logueado.

7. **Reproductor (`/juegos/[id]/jugar`).** Crear `app/juegos/[id]/jugar/page.tsx`, portado de `reproductor.jsx`: HUD (jugador, puntaje, vidas, nivel), arena CSS estática con sprites, pantalla CRT, controles pausa/fin/salir, puntaje autoincremental simulado (`setInterval`), modal de fin de partida con input de iniciales y guardado en `localStorage` (`av_scores`).

8. **Salón de la fama (`/salon-de-la-fama`).** Crear `app/salon-de-la-fama/page.tsx`, portado de `salon.jsx`: tabs por juego, podio top 3, tabla completa, fila "tu mejor marca" si hay sesión activa (`av_user`).

9. **Verificación final.** `npm run lint` y `npm run build` sin errores; recorrer manualmente las 5 pantallas y sus transiciones (biblioteca → detalle → reproductor → fin de partida → vault; login → sesión reflejada en Nav y salón de la fama; menú móvil) en desktop y mobile viewport.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] `/` renderiza la biblioteca con hero, buscador funcional (filtra por texto), chips de categoría funcionales (filtran por `cat`) y grid de tarjetas con datos de `GAMES`.
- [ ] Buscar un término sin resultados muestra el estado "NO HAY RESULTADOS".
- [ ] Cada tarjeta de juego navega a `/juegos/[id]` al hacer click en la tarjeta o en "JUGAR".
- [ ] `/juegos/[id]` muestra portada, tags, descripción, stat-strip y una tabla de mejores puntuaciones generada con `seededScores`.
- [ ] `/juegos/[id]` con un `id` que no existe en `GAMES` responde con 404 (`notFound()`).
- [ ] El botón "JUGAR AHORA" navega a `/juegos/[id]/jugar`; "VOLVER AL VAULT" navega a `/`.
- [ ] `/juegos/[id]/jugar` muestra HUD (jugador, puntaje, vidas, nivel) y el puntaje sube solo automáticamente mientras no está en pausa ni terminado.
- [ ] El botón "PAUSA" detiene el incremento de puntaje y cambia a "REANUDAR"; "FIN" abre el modal de fin de partida con el puntaje final.
- [ ] En el modal de fin de partida, ingresar iniciales y pulsar "GUARDAR PUNTUACIÓN" persiste una entrada en `localStorage` bajo `av_scores` y muestra el mensaje de confirmación.
- [ ] "JUGAR DE NUEVO" reinicia puntaje/vidas/nivel; "VOLVER AL VAULT" navega a `/`.
- [ ] `/login` permite alternar entre tabs "INICIAR SESIÓN" / "CREAR CUENTA"; enviar el formulario (con cualquier valor) o pulsar "JUGAR COMO INVITADO" guarda/limpia `av_user` en `localStorage` y redirige a `/`.
- [ ] El Nav refleja el estado de sesión: botón "Iniciar Sesión" si no hay `av_user`, o el nombre del usuario con opción de cerrar sesión si lo hay, en todas las rutas.
- [ ] `/salon-de-la-fama` muestra tabs por juego, podio (top 3) y tabla completa con datos de `seededScores`, actualizándose al cambiar de tab.
- [ ] Si hay sesión activa, `/salon-de-la-fama` muestra la fila "tu mejor marca" para el juego seleccionado; si no hay sesión, la fila no aparece.
- [ ] El menú móvil (hamburguesa) abre/cierra un panel lateral con los mismos links de navegación en viewports angostos.
- [ ] Las tipografías (Press Start 2P, Courier Prime, JetBrains Mono) cargan vía `next/font/google` sin requests a `fonts.googleapis.com` en runtime.
- [ ] El look retro/neón (colores, fondo, scanlines/noise, glow) es visualmente equivalente al template HTML original en `references/resources/templates/`.

## Decisiones tomadas y descartadas

- **Rutas reales de App Router en vez de hash routing.** Se descartó mantener el router propio del template (`location.hash` + estado único) porque no aprovecha el App Router de Next.js, no genera URLs limpias/compartibles y contradice la arquitectura del proyecto (`AGENTS.md`/`CLAUDE.md`). Se optó por rutas de archivo (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon-de-la-fama`).

- **Portar `styles.css` casi tal cual en vez de reescribir todo en Tailwind.** Reescribir el diseño retro/neón completo en utilidades Tailwind implicaba mucho más esfuerzo y riesgo de perder fidelidad visual frente al template ya validado. Se decidió portar la hoja de estilos a `app/globals.css`, dejando Tailwind disponible pero no obligatorio para el look principal.

- **`next/font/google` en vez de `<link>` a Google Fonts.** Next 16 recomienda self-hosting de fuentes vía `next/font` (mejor rendimiento, sin llamada externa en runtime); se descartó replicar las etiquetas `<link>` del HTML original.

- **Mock interactivo con `localStorage` en vez de pantallas puramente estáticas.** Se decidió conservar el comportamiento del template (sesión falsa, puntaje simulado, guardado de puntuaciones) porque da sensación de app funcional sin requerir backend ni lógica de juego real, cumpliendo el objetivo "solo la parte visual, sin implementar el juego".

- **Client Components solo donde hay interactividad.** Biblioteca, Auth, Reproductor y Salón de la Fama (y Nav) son `"use client"` por su estado/localStorage/eventos; el layout raíz permanece server-side donde es posible, siguiendo la convención estándar de App Router.

- **Auth completamente falsa, sin validación de formulario.** Se descartó agregar validación de credenciales/email porque no hay backend real detrás; añadir validación daría una falsa sensación de seguridad/funcionalidad no acorde al alcance del MVP visual.

- **Puntaje autoincremental simulado en el reproductor (`setInterval`).** Se descartó dejar el puntaje estático porque el template ya resuelve bien la tensión "mostrar una partida en curso sin implementar el juego"; mantener el auto-incremento conserva esa sensación sin escribir lógica de juego.

- **Créditos, botones sociales y contador de monedas quedan decorativos.** Se descartó implementarles funcionalidad real porque no están dentro del alcance de "portar las pantallas visuales" y no tienen contraparte de backend definida.

## Riesgos identificados

- **Desajuste entre el reset/base de Tailwind v4 y el CSS del template.** Tailwind's preflight puede resetear estilos (fuentes, márgenes, `box-sizing`) que `styles.css` asume por defecto, causando pequeñas diferencias visuales frente al template original. Mitigación: revisar visualmente cada pantalla tras portar los estilos y ajustar puntualmente donde el preflight interfiera.

- **Hidratación con `localStorage`.** Leer `av_user`/`av_scores` durante el render inicial de un Client Component puede causar mismatch de hidratación (el servidor no tiene `localStorage`). Mitigación: leer el storage dentro de `useEffect` y no en el render inicial, como ya evita problemas similares el patrón usado en el template.

- **`Press Start 2P` solo tiene peso 400.** Si algún estilo portado pide `font-weight: 700` sobre esta familia, el navegador puede sustituir por una fuente por defecto rompiendo el look pixel. Mitigación: verificar en el CSS portado que `Press Start 2P` siempre se use en peso 400.

- **Datos "aleatorios" con semilla (`seededScores`) dependientes del `id`/longitud de string.** Un cambio accidental en los ids de `GAMES` al portar los datos alteraría los rankings mostrados de forma silenciosa. Mitigación: portar `data.jsx` sin modificar ids, valores ni el algoritmo de `seededScores`.

- **Simulación de puntaje corriendo en segundo plano sin cleanup.** Si el `setInterval` del reproductor no se limpia correctamente al desmontar (navegación fuera de `/juegos/[id]/jugar`), podría seguir corriendo o generar warnings de React. Mitigación: mantener el `return () => clearInterval(t)` del efecto, igual que en el template.
