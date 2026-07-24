# SPEC 07 — Leaderboard real para todos los juegos + vista de tabla en Biblioteca

> **Estado:** Implementado
> **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md), [06-asteroids-jugable](./06-asteroids-jugable.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes)
> **Fecha:** 2026-07-23
> **Objetivo:** Generalizar el guardado y los leaderboards reales de Supabase (hoy exclusivos de ASTEROIDES) a todos los juegos del catálogo, y añadir una vista de tabla ordenable como alternativa a la grilla de tarjetas en `/biblioteca`.

## Alcance

**Incluye:**

- **Guardado real generalizado.** En `components/game-player.tsx`, el botón "GUARDAR PUNTUACIÓN" del modal de fin de partida llama a `saveScore(gameId, name, score)` para **cualquier** `game.id`, no solo `"asteroides"`. Se elimina la rama que escribe en `localStorage` (`av_scores`). Los juegos que no sean ASTEROIDES siguen siendo mock en cuanto a jugabilidad (arena de divs, score autoincremental) — solo cambia qué pasa al guardar la puntuación final.
- **Leaderboard real generalizado en el detalle de juego.** En `app/juegos/[id]/page.tsx`, se reemplaza `seededScores(...)` por `getTopScores(id, 10)` para cualquier `id`, no solo `"asteroides"`.
- **Leaderboard real generalizado en Salón de la Fama.** En `app/salon-de-la-fama/page.tsx`, cada pestaña consulta `getTopScores(tab, 12)` en vez de `seededScores`, para cualquier pestaña.
- **Fila "TU MEJOR MARCA" oculta en todas las pestañas.** Se generaliza el comportamiento que ya existía solo para ASTEROIDES: sin autenticación real no hay forma fiable de saber "tu" marca, así que esa fila se oculta para todos los juegos, no solo ASTEROIDES.
- **Vista de tabla en `/biblioteca`.** Un control (toggle) permite alternar entre la grilla de tarjetas actual y una vista de tabla ordenable (columnas: título, categoría, mejor puntuación, jugadas). Click en el header de una columna ordena por esa columna (ascendente/descendente al alternar). La tabla respeta el filtro de búsqueda y categoría ya existentes en la página. Selección de fila lleva al detalle del juego, igual que la tarjeta.

**Fuera de alcance (para futuros specs):**

- `game.best` (stat "Mejor global"/"MEJOR PUNTUACIÓN" en tarjetas, tabla y detalle) sigue siendo el número mock fijo de `lib/data.ts` — no se conecta al MAX real de `scores`.
- Migrar el catálogo de juegos (`GAMES`) a una tabla de Supabase — sigue viviendo en código.
- Hacer jugables de verdad los demás juegos (Bloque Buster, Caída, Serpentina, Glotón, Invasores) — siguen siendo mock en la jugabilidad; solo cambia la persistencia del puntaje final.
- Anti-cheat, rate limiting o cualquier protección adicional sobre `scores` más allá de los `CHECK` constraints ya existentes de spec 06.
- Migración/backfill de puntuaciones ya guardadas en `localStorage` (`av_scores`) hacia Supabase — quedan huérfanas en el navegador del usuario, sin migrarse.

## Modelo de datos

Este spec no introduce estructuras de datos nuevas. Reutiliza la tabla `scores` y las firmas de `lib/scores.ts` (`saveScore`, `getTopScores`, `ScoreEntry`) creadas en [06-asteroids-jugable](./06-asteroids-jugable.md), simplemente ampliando su uso a todos los `game.id` del catálogo en vez de solo `"asteroides"`.

Para la vista de tabla en `/biblioteca`, se añade únicamente estado local de UI (no persistido):

```ts
type BibliotecaView = "grid" | "table";
type SortKey = "title" | "cat" | "best" | "plays";
type SortDir = "asc" | "desc";
```

`plays` (ej. `"12.4K"`) se ordena por su valor numérico interpretado (`12.4K` → `12400`), no alfabéticamente.

## Plan de implementación

1. **Generalizar guardado en `game-player.tsx`.** En `handleSaveScore`, eliminar la rama `if (isAsteroides)` / `else` con `localStorage`: llamar siempre a `saveScoreRemote(createClient(), game.id, name, score)` y en `.then`/`.catch` hacer lo mismo que hoy hace la rama de ASTEROIDES (`setSaved(true)` / error silenciado). Quitar el `localStorage.getItem("av_scores")`/`setItem` ya no usado. El sistema sigue funcional: todos los juegos guardan en Supabase al terminar la partida.

2. **Generalizar leaderboard de detalle (`app/juegos/[id]/page.tsx`).** Reemplazar el condicional `id === "asteroides" ? getTopScores(...) : seededScores(...)` por una llamada única `getTopScores(await createClient(), id, 10)` mapeada igual que hoy. Quitar el import de `seededScores`. El detalle de cualquier juego muestra su leaderboard real (probablemente vacío al principio para juegos nunca guardados).

3. **Generalizar leaderboard y estado "tu mejor marca" en Salón de la Fama (`app/salon-de-la-fama/page.tsx`).** Quitar `isAsteroides`, `mockRows` y el import de `seededScores`. El `useEffect` de carga (`getTopScores(createClient(), tab, 12)`) corre para cualquier `tab`, no solo `"asteroides"`. `rows` pasa a ser siempre `realRows ?? []`. `showPodium` pasa a ser `rows.length >= 3`. `showYouRow` pasa a ser siempre `false` (se elimina el bloque "TU MEJOR MARCA" y sus variables `youRank`/`youScore`/`user` ya no usadas). El bloque de "cargando/aún no hay puntuaciones" pasa a mostrarse para cualquier pestaña (antes solo para ASTEROIDES) cuando `rows.length === 0`.

4. **Toggle grilla/tabla en `/biblioteca` — estado y control.** En `app/biblioteca/page.tsx`, agregar estado `view: "grid" | "table"` (default `"grid"`) y dos botones/chips ("GRILLA" / "TABLA") que lo alternan, reutilizando la barra de filtros existente. Sin cambios visuales aún en el render de resultados (sigue mostrando siempre la grilla).

5. **Componente de tabla ordenable.** Crear `components/games-table.tsx`: recibe `games: Game[]` y `onSelect: (game: Game) => void`; mantiene estado interno `sortKey`/`sortDir`; renderiza filas (título, categoría, mejor puntuación, jugadas) con headers clicables que alternan orden; usa una función `parsePlays("12.4K") => 12400` para ordenar `plays` numéricamente. Reutiliza clases de tabla ya existentes en `globals.css` (`.hall-table`-like) o añade las suyas propias siguiendo el mismo lenguaje visual (pixel/mono, bordes neón). Componente aislado, aún no usado.

6. **Conectar la tabla en `/biblioteca`.** Cuando `view === "table"`, renderizar `<GamesTable games={filtered} onSelect={...} />` en vez de la grilla de `GameCard`; cuando `view === "grid"`, se mantiene el render actual. El `onSelect` reutiliza la misma función que ya navega al detalle desde `GameCard`.

7. **Verificación final.** `npm run lint` y `npm run build` sin errores. Probar manualmente: terminar una partida en un juego mock (ej. Bloque Buster) y confirmar que "GUARDAR PUNTUACIÓN" inserta en `scores` (verificable recargando `/juegos/bloque-buster` o la pestaña correspondiente en Salón de la Fama) y que ya no escribe en `localStorage` (`av_scores`); revisar que todas las pestañas de Salón de la Fama muestran datos reales (o el estado vacío/cargando) sin la fila "TU MEJOR MARCA"; alternar grilla/tabla en `/biblioteca`, ordenar por cada columna en ambos sentidos, y confirmar que el filtro de búsqueda/categoría sigue aplicando en ambas vistas.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` pasan sin errores.
- [x] Al terminar cualquier partida (ASTEROIDES o cualquier juego mock) y pulsar "GUARDAR PUNTUACIÓN", se inserta una fila nueva en la tabla `scores` de Supabase con el `game_id` correspondiente.
- [x] Ningún juego escribe puntuaciones en `localStorage` (`av_scores`) tras este spec; el código que lo hacía fue eliminado de `game-player.tsx`.
- [x] `/juegos/[id]` (detalle) muestra hasta 10 filas del leaderboard real (`getTopScores`) para cualquier `id` del catálogo, no solo `"asteroides"`.
- [x] Cada pestaña de `/salon-de-la-fama` (no solo ASTEROIDES) muestra podio y tabla con datos reales de `scores` (hasta 12 filas), con un estado "CARGANDO PUNTUACIONES…" mientras carga y "AÚN NO HAY PUNTUACIONES GUARDADAS" cuando el resultado es vacío.
- [x] La fila "TU MEJOR MARCA" ya no aparece en ninguna pestaña de `/salon-de-la-fama`.
- [x] `/biblioteca` tiene un control visible para alternar entre vista de grilla (actual) y vista de tabla.
- [x] La vista de tabla muestra columnas título, categoría, mejor puntuación y jugadas, y clicar un header ordena por esa columna, alternando ascendente/descendente en clicks sucesivos.
- [x] La columna "jugadas" ordena por su valor numérico real (ej. `9.1K` antes que `12.4K`), no alfabéticamente.
- [x] El filtro de búsqueda por texto y el filtro de categoría de `/biblioteca` siguen aplicando correctamente tanto en la vista de grilla como en la de tabla.
- [x] Seleccionar una fila de la tabla navega al detalle del juego, igual que hacer click en su tarjeta en la vista de grilla.
- [x] `game.best` ("MEJOR PUNTUACIÓN"/"Mejor global") sigue mostrando el valor mock de `lib/data.ts` en tarjetas, tabla y detalle — no se conecta al máximo real de `scores`.

## Decisiones tomadas y descartadas

- **Generalizar el guardado/leaderboard real a todos los juegos, aunque sigan siendo mock en la jugabilidad.** Se descartó limitar el leaderboard real a una nueva vista global aparte (opción B considerada) porque hubiera dejado el resto de la app en un estado inconsistente: `/juegos/[id]` y Salón de la Fama seguirían mostrando datos falsos (`seededScores`) para casi todos los juegos, contradiciendo el propósito de "competir por high scores" del README. Generalizar `saveScore`/`getTopScores` (ya genéricos por `gameId` desde spec 06) es además el cambio de menor esfuerzo, ya que solo requiere quitar condicionales `isAsteroides`.

- **`seededScores` se elimina de los tres call-sites (`game-player.tsx`, detalle, Salón de la Fama) en vez de mantenerse como fallback si `scores` está vacía.** Mostrar datos inventados cuando un juego mock no tiene puntuaciones reales aún sería confuso e indistinguible de datos reales; se prefiere un estado vacío explícito ("AÚN NO HAY PUNTUACIONES GUARDADAS"), igual que ya se decidió para ASTEROIDES en spec 06.

- **"TU MEJOR MARCA" se oculta en todas las pestañas, no solo ASTEROIDES.** Es la misma razón que llevó a ocultarla para ASTEROIDES en spec 06 (sin auth real no hay una "marca del usuario" fiable que mostrar junto a datos reales); generalizar el leaderboard sin generalizar esta decisión dejaría una inconsistencia entre pestañas.

- **`game.best` permanece mock, sin conectarse al MAX real.** Ya estaba documentado como fuera de alcance en spec 06 y sigue siéndolo aquí: conectar ese stat requiere una consulta adicional (agregación por juego) que no es necesaria para tener leaderboards funcionales, y puede hacerse en un spec posterior sin bloquear esta entrega.

- **Vista de tabla como toggle sobre la grilla existente, en vez de reemplazarla o ser una tabla real de Supabase (catálogo `games`).** Se descartó migrar el catálogo `GAMES` a Supabase (opción considerada para "tabla de juegos") porque el usuario aclaró que se refiere a una vista de tabla en la UI, no a persistencia; reemplazar la grilla por completo se descartó porque la grilla con tarjetas/tilt ya es una pieza visual trabajada que vale la pena conservar como opción.

- **Orden por click en headers, sin persistir la preferencia de orden/vista entre sesiones.** Mantiene el alcance acotado a la interacción dentro de la página; persistir la vista preferida (localStorage) es una mejora menor que puede añadirse después si se pide explícitamente.

- **No se migran las puntuaciones ya guardadas en `localStorage` (`av_scores`) hacia Supabase.** Son datos mock previos sin garantías de formato consistente entre juegos ni usuario real asociado; migrarlas no aporta valor real y complicaría el spec sin necesidad.

## Riesgos identificados

- **La RLS pública de `insert`/`select` en `scores` (definida en spec 05/06) ahora se ejercita desde todos los juegos, no solo ASTEROIDES**, ampliando la superficie donde alguien podría insertar puntuaciones falsas para cualquier `game_id` arbitrario (no solo los del catálogo, ya que no hay foreign key a `GAMES`). Mitigación: sin cambios respecto a spec 06 — los `CHECK` constraints existentes (rango de score, longitud de nombre) siguen siendo la única protección; el riesgo de spam "creíble" sigue documentado como abierto para un spec futuro de anti-abuso.

- **`parsePlays` debe interpretar correctamente todos los formatos presentes en `lib/data.ts`** (ej. `"12.4K"`, `"9.1K"`, `"31.8K"`). Mitigación: escribir la función contra los valores reales existentes en `GAMES` y verificar manualmente el orden resultante en el criterio de aceptación correspondiente, en vez de asumir un único formato.

- **Salón de la Fama pasa a hacer una consulta a Supabase por cada cambio de pestaña (antes solo para ASTEROIDES), aumentando el número de requests al cambiar de juego rápidamente.** Mitigación: no es un problema funcional (el `useEffect` ya cancela consultas obsoletas vía `cancelled`), pero si se nota lentitud percibida al cambiar de pestaña, cachear resultados por `tab` en memoria queda como mejora posible fuera de este spec.
