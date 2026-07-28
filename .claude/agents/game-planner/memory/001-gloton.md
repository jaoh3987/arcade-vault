---
candidato: gloton
titulo: GLOTÓN
categoria: ARCADE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Maze-chase estilo Pac-Man. Un círculo glotón recorre un laberinto fijo comiendo
píldoras (pellets) mientras cuatro fantasmas lo persiguen con IA simple (pathfinding tipo BFS
hacia la posición del jugador, con modo "frightened" tras comer una píldora grande). Introduce una
mecánica central que **no existe hoy** en el catálogo: navegación en laberinto + persecución/huida
por IA enemiga, distinta de disparo inercial (`asteroides`), caída de piezas (`caida`), rebote de
bola (`bloque-buster`) y crecimiento en rejilla con autocolisión (`serpentina`).

**Contexto clave descubierto en Fase 1:** este candidato **ya existía como mock** en el catálogo
antes de spec 11 (id `gloton`, título "GLOTÓN", cat `ARCADE`, color `yellow`, cover `cover-glot`,
copy: "Devora puntos y escapa de los fantasmas." / "Un círculo glotón patrulla un laberinto
coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una
píldora que invierte los papeles.") — ver `git show d48b871^:lib/data.ts`. Se eliminó en el commit
`d48b871` (trim a solo jugables), pero su clase CSS `.cover-glot` (con estilo Pac-Man completo:
gradiente radial, boca recortada con `clip-path`, pellets) **sigue presente y sin usar** en
`app/globals.css` (líneas 748–781). Esto reduce sensiblemente el coste de porteo: no hace falta
diseñar cover art nueva, solo reactivar la clase existente.

**Razón principal:** es el hueco de mecánica más claro del catálogo (Fase 2: ninguna mecánica
actual usa laberinto ni IA de persecución/huida), tiene el mayor encaje temático retro-neón, ya
tiene arte de portada listo y sin usar, y mapea limpio al patrón de tres capas (estado del
laberinto + posiciones de fantasmas en el closure del engine; HUD de score/vidas fuera del canvas;
`onScoreChange` en cada pellet/fantasma comido; `onGameOver` cuando el jugador pierde su última
vida). Puntuación única y creciente — 100% compatible con el leaderboard genérico existente.

**Esquema de puntuación propuesto:** pellet pequeño = 10 pts, píldora grande = 50 pts, fantasma
comido en modo frightened = 200/400/800/1600 pts encadenados (reinicia la cadena en cada píldora
nueva), bonus por completar el laberinto. 3 vidas; game over cuando se agotan.

**Controles:** flechas / WASD, cuatro direcciones sobre grilla.

**Riesgos:**

- Requiere una estructura de datos de laberinto (grilla fija) y un pathfinding simple para 4
  fantasmas — es la parte de mayor esfuerzo de implementación de los candidatos evaluados, aunque
  manejable (BFS/A* básico en grilla pequeña, sin librerías externas).
- Diseñar un laberinto único y legible en canvas 2D a distintos tamaños de pantalla (responsive)
  exige cuidado con el `resize` del engine.
- El campo `color: "yellow"` coincide con `asteroides` (también yellow) — no es un conflicto real:
  el propio catálogo mock original ya tenía `gloton` y `asteroides` compartiendo yellow
  simultáneamente, así que el color no se trata como clave única en este sistema.

**Recordatorio de registro (3 pasos, no ejecutados por este agente):**

1. Entrada en `GAMES` (`lib/data.ts`) con `cover: "cover-glot"` (ya existe en CSS, no crear una
   nueva).
2. Fila correspondiente en la tabla `games` de Supabase (migración, ver spec 11 como referencia).
3. Confirmar que `.cover-glot` en `app/globals.css` sigue vigente (ya existe — no requiere cambio,
   solo verificación con `npm run check:games` tras el registro).

**Veredicto del usuario:** pendiente (propuesto en esta sesión, aún no evaluado por el usuario).

**Alternativas descartadas en esa sesión:** ver `002-invasores.md`, `003-ranaria.md`,
`004-duelo-pixel.md`.
