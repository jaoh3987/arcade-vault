---
candidato: ranaria
titulo: RANARIA
categoria: ARCADE
fecha: 2026-07-27
estado: rechazado
---

**Propuesta:** Frogger-like. Cruce de carriles de tráfico y troncos flotantes en un río, contra
reloj, hasta llegar a nenúfares/refugios.

**Contexto clave:** también existía como mock antes de spec 11 (id `ranaria`, cat `ARCADE`, color
`green`, cover `cover-rana`, copy: "Cruza la autopista de pixeles."). La clase CSS `.cover-rana`
sigue sin usar en `app/globals.css` (líneas 828–843).

**Investigación:** el arcade original premia llegar a cada refugio dentro del límite de tiempo, con
bonus por "lady frog" y moscas recogidas en el camino; no se encontraron valores exactos de puntos
por acción (fuentes coinciden en la estructura pero no en las cifras precisas de la versión de
1981).

**Razón de descarte (no como recomendación principal):** buen encaje temático y llena un perfil de
sesión distinto (reflejos + timing, partidas cortas), pero su mecánica central (esquivar obstáculos
en carriles con temporizador) se solapa parcialmente con el perfil de reflejos puros que ya cubre
`serpentina` en menor medida, y su valor de catálogo es menor que el de `gloton`, que no comparte
ningún elemento mecánico con lo ya implementado. Buena candidata para una **próxima** ronda tras
`gloton`, cuando se quiera cubrir explícitamente el perfil de "reflejos puros contra el reloj".

**Puntuación de rúbrica:** temático 4, viabilidad 5, patrón 3 capas 5, leaderboard 5, coste 4,
valor catálogo 4.
