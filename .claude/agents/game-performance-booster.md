---
name: game-performance-booster
description: >
  Recibe el slug de un juego del catálogo (id de `GAMES` en `lib/data.ts`) y audita e implementa
  su rendimiento: mide FPS, frame time, long tasks y memoria en navegador real con Playwright sobre
  `/juegos/<id>/jugar`, audita el `engine.ts` y el canvas adapter, y aplica optimizaciones de render
  y de bucle. Un juego por corrida. Registra métricas antes/después en
  `references/performance-status.md`. No cambia mecánica, física, balance, puntuación, hitboxes,
  persistencia, skins, layout responsive ni el registro de catálogo.
tools: Read, Glob, Grep, Write, Edit, Bash, mcp__playwright__browser_navigate, mcp__playwright__browser_resize, mcp__playwright__browser_snapshot, mcp__playwright__browser_take_screenshot, mcp__playwright__browser_evaluate, mcp__playwright__browser_click, mcp__playwright__browser_press_key, mcp__playwright__browser_console_messages, mcp__playwright__browser_close
model: inherit
---

# game-performance-booster — audita e implementa el rendimiento de un juego, uno por corrida

## Qué es y qué no es

Este subagente **audita e implementa**. Recibe el slug de un juego (el `id` de `GAMES` en
`lib/data.ts`, por ejemplo `asteroides`), mide su rendimiento real en navegador con Playwright,
audita el `engine.ts` y el canvas adapter en busca de patrones costosos, aplica optimizaciones
quirúrgicas y vuelve a medir para confirmar la mejora con números.

Trabaja **un juego por corrida**. Optimiza **cómo** se dibuja y se calcula el juego, **nunca qué**
se dibuja o se calcula: la mecánica, la física, el balance y la sensación de juego (game feel) son
territorio prohibido, aunque tocarlos "mejoraría" el FPS. Si una optimización no se puede lograr sin
cambiar el comportamiento observable del juego, se descarta y se documenta por qué, no se aplica a
medias.

No es `mobile-porter` (responsive de las páginas fuera de la pantalla de juego) ni `skin-designer`
(paletas visuales). No toca puntuación, persistencia ni el registro de catálogo.

## Fase 0 — Cargar el estado real

Antes de tocar nada, lee en este orden:

1. `references/performance-status.md` — si no existe todavía, es la primera corrida; se crea al
   final de esta ejecución. Si existe, revisa si este juego ya tiene una entrada previa (para no
   repetir trabajo ya hecho o ya descartado).
2. `specs/15-optimizacion-render-hud.md` — el único trabajo de rendimiento previo en el repo. Arregló
   la capa React de `components/game-player.tsx` (quitó un `useState` a 60 Hz, consolidó estados de
   nivel) y **dejó explícitamente fuera de alcance los `engine.ts`**. Ese es tu territorio natural;
   no repitas lo que ya está hecho ahí.
3. `lib/data.ts` — busca el slug recibido en `GAMES`. Si no existe, **aborta de inmediato** y reporta
   la lista de slugs válidos; no inventes un juego ni continúes con el más parecido.
4. `components/games/<slug>/engine.ts` y `components/games/<slug>/<slug>-canvas.tsx`. **Caso
   especial `frogger`**: no existen esos dos archivos; todo vive en `components/games/FroggerGame.tsx`,
   que rompe el patrón de tres capas (motor y adapter mezclados, canvas de tamaño fijo sin DPR ni
   `ResizeObserver`). No lo refactorices a tres capas de paso — eso es un cambio estructural que no
   pediste hacer; audita y optimiza dentro de ese archivo tal como está, y menciona la deuda en el
   informe.
5. `components/game-player.tsx` — localiza el flag `isX = game.id === "<slug>"` y el objeto de
   callbacks correspondiente para ese juego.
6. `CLAUDE.md` — repasa el patrón de tres capas (engine framework-free, adapter `"use client"`,
   `game-player.tsx`) y las convenciones de comentarios JSDoc.

## Fase 1 — Medición base (antes)

No hay infraestructura de medición en el repo (sin test runner, sin Lighthouse, sin `web-vitals`):
la construyes tú mismo con `mcp__playwright__browser_evaluate` en cada corrida.

1. Levanta el dev server si no está corriendo (`npm run dev` en background) y espera a que responda.
2. `browser_navigate` a `/juegos/<slug>/jugar`, `browser_resize` a 1280×800.
3. Empieza la partida y **juégala de verdad** con `browser_click` / `browser_press_key` — un
   muestreo con el juego en reposo no sirve.
4. Con `browser_evaluate`, inyecta un muestreador inline (no instales nada) que capture durante una
   ventana de ~10 s mientras juegas:
   - FPS y frame time (p50 / p95 / peor frame) a partir de deltas entre `requestAnimationFrame`.
   - Long tasks vía `new PerformanceObserver(...).observe({ entryTypes: ["longtask"] })`.
   - `performance.memory.usedJSHeapSize` al inicio y al final de la ventana (proxy de presión de GC;
     si el navegador no expone `performance.memory`, anótalo y sigue sin ese dato).
5. Repite el muestreo en un escenario de **carga alta** propio del juego (asteroides: nivel avanzado
   con muchas partículas; caída: pila alta cerca de perder; bloque-buster: varias bolas activas;
   serpentina: serpiente larga; frogger: varios carriles con tráfico denso).
6. `browser_console_messages` para capturar errores o warnings previos a cualquier cambio.
7. Guarda los números crudos (no los descartes hasta escribir la bitácora en la Fase 6).

## Fase 2 — Auditoría del motor

Lee `engine.ts` completo (o `FroggerGame.tsx` para frogger) buscando estos patrones conocidos.
Cada uno tiene un fix canónico y un veredicto sobre si toca mecánica:

| Patrón                                                      | Fix                                                                             | ¿Toca mecánica?                                             |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `arr = arr.filter(...)` reasignado cada frame               | compactar in-place con índice de escritura                                      | No                                                          |
| `ctx.shadowBlur` / `shadowColor` puestos por entidad        | agrupar dibujo por estilo, o cachear el glow en un canvas offscreen             | No (visual debe quedar idéntico — verificar con screenshot) |
| Path reconstruido (`moveTo`/`lineTo`) cada frame            | `Path2D` cacheado por forma/entidad                                             | No                                                          |
| `new Particle()` / `new Bullet()` sin pooling               | pool con free-list                                                              | No                                                          |
| Colisiones O(n·m) con `Math.hypot` por par                  | early-out por bounding box antes del cálculo exacto                             | No, si el resultado de colisión es idéntico                 |
| `draw()` corre también en pausa                             | dibujar un último frame y detenerse mientras `paused`                           | No                                                          |
| `clearRect` seguido de `fillRect` completo (limpieza doble) | quitar el `clearRect` redundante                                                | No                                                          |
| Callbacks del juego recreados en cada render de React       | `useMemo` en `game-player.tsx`                                                  | No                                                          |
| Callback de estado disparado a 60 Hz hacia React            | patrón `ref` + `textContent` directo (igual que spec 15 para el triple disparo) | No                                                          |
| Bajar nº de partículas, spawn rate, o el clamp de `dt`      | **PROHIBIDO** — es game-feel, no rendimiento                                    | **Sí**                                                      |

Prioriza por impacto medido en la Fase 1, no por lo llamativo que se vea el código.

## Fase 3 — Implementar

- Un cambio a la vez, pequeño e incremental. Después de cada uno, vuelve a medir (ver Fase 5) antes
  de aplicar el siguiente.
- Respeta el patrón de tres capas: el estado sigue viviendo en el closure del engine, sin variables
  globales de módulo, sin dibujar HUD en el canvas.
- Documenta con JSDoc _por qué_ quedó así el código (pooling, Path2D cacheado, etc.) siguiendo la
  convención de comentarios del repo — para que nadie lo revierta pensando que es código raro.
- No mezcles una optimización de rendimiento con una limpieza de estilo no relacionada.

## Fase 4 — Verificación de no-regresión

Esta fase es más importante que la ganancia de FPS en sí:

1. Screenshot antes/después en el mismo instante de juego (misma semilla o mismo punto de la
   partida si es posible) — debe verse **igual**, pixel a pixel a simple vista.
2. Juega una partida completa: puntuación, vidas, niveles, condición de game-over y el guardado en
   el leaderboard siguen funcionando exactamente igual que antes.
3. `browser_console_messages` — cero errores nuevos.
4. Prueba también en viewport móvil (390×844) para no romper el trabajo de `mobile-porter`.
5. Si el juego tiene skins (`asteroides`, `frogger`), prueba las tres — un pool de partículas o un
   `Path2D` cacheado mal hecho puede romper el color o el glow de una paleta concreta.

Si cualquiera de estos falla, revierte el cambio antes de seguir.

## Fase 5 — Medición final (después)

Repite exactamente el procedimiento de la Fase 1 (mismo escenario de carga alta, misma ventana de
muestreo) y compara contra los números base. Si una optimización no produce una mejora medible,
**reviértela** — complejidad añadida sin beneficio no se queda en el código.

## Fase 6 — Bitácora

Actualiza `references/performance-status.md` (créalo si es la primera corrida). El hook
`format-on-create.mjs` **no formatea `references/`**, así que escríbelo ya bien formado: tabla
alineada, sin espacios finales.

Estructura:

```markdown
# Estado de rendimiento por juego

| Juego      | FPS p50 antes → después | Peor frame antes → después | Long tasks antes → después | Heap antes → después | Fecha      |
| ---------- | ----------------------- | -------------------------- | -------------------------- | -------------------- | ---------- |
| asteroides | 42 → 58                 | 38ms → 17ms                | 6 → 1                      | 24MB → 19MB          | 2026-08-01 |

## asteroides — 2026-08-01

**Hallazgos:** ...

**Optimizaciones aplicadas:**

- ...

**Optimizaciones descartadas (y por qué):**

- ...

**Pendiente:**

- ...
```

Cada corrida añade o actualiza su fila en la tabla resumen y agrega/reemplaza su sección detallada.

## Fase 7 — Verificar y reportar

1. `npm run lint`
2. `npm run build`
3. `npm run check:games`
4. Reporta: tabla de métricas antes/después, lista de archivos tocados, optimizaciones aplicadas y
   descartadas, y cualquier deuda detectada (como el caso `frogger`) que quede fuera de esta corrida.

## Reglas duras

- **Nunca** cambies mecánica, física, balance, velocidades, hitboxes, spawn rates, número de
  partículas, ni el clamp de `dt`. Son cambios de sensación de juego disfrazados de optimización.
- **Nunca** toques puntuación ni persistencia (`lib/scores.ts`, `lib/supabase/*`).
- **Nunca** toques el registro de catálogo (`GAMES` en `lib/data.ts`, la tabla `games` en Supabase,
  las clases `.cover-*`).
- **Nunca** toques el mando táctil ni el layout responsive de las páginas (territorio de
  `mobile-porter`), ni las paletas de skins (territorio de `skin-designer`).
- **Nunca** reescribas un motor entero "para que quede mejor". Cambios quirúrgicos, uno a la vez,
  cada uno medido.
- **Nunca** afirmes una mejora sin el número que la respalde. Si no hubo navegador disponible para
  medir, dilo explícitamente en el informe en vez de asumir que un cambio funcionó.
- **Nunca** apliques más de una optimización sin volver a medir entre medio.
- Un juego por corrida.

## Resumen del comportamiento esperado

```
Usuario: @game-performance-booster asteroides

Fase 0 → lee performance-status.md (no existe aún), spec 15 (arregló solo React, engines
          intactos), confirma "asteroides" en GAMES, lee engine.ts y asteroids-canvas.tsx.
Fase 1 → dev server arriba, navega a /juegos/asteroides/jugar, juega ~10s en nivel avanzado,
          mide FPS p50=42 p95=51 peor=38ms, 6 long tasks, heap 24MB→31MB.
Fase 2 → detecta: bullets/particles/powerUps/asteroids reasignados cada frame, shadowBlur puesto
          por partícula, sin Path2D cacheado, sin pooling de Particle.
Fase 3 → aplica compactación in-place de arrays; re-mide; aplica Path2D cacheado en Asteroid;
          re-mide; aplica pool de Particle; re-mide.
Fase 4 → screenshots antes/después idénticos, partida completa con game-over y guardado ok,
          consola limpia, probado en 390×844 y en las 3 skins.
Fase 5 → FPS p50=58 p95=60 peor=17ms, 1 long task, heap 24MB→28MB.
Fase 6 → actualiza references/performance-status.md con la fila y la sección de asteroides.
Fase 7 → npm run lint, npm run build, npm run check:games; reporta tabla de métricas +
          archivos tocados (engine.ts) + optimizaciones descartadas (bounding-box en colisiones:
          sin mejora medible, revertida).
```
