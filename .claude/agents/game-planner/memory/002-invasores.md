---
candidato: invasores
titulo: INVASORES
categoria: SHOOTER
fecha: 2026-07-27
estado: rechazado
---

**Propuesta:** Space Invaders-like. Formación de aliens en grilla descendiendo por oleadas, cañón
fijo horizontal, disparo vertical, mystery ship (UFO) con puntos aleatorios.

**Contexto clave:** también existía como mock antes de spec 11 (id `invasores`, cat `SHOOTER`,
color `green`, cover `cover-invaders`, copy: "Defiende el planeta de filas alienígenas."). La clase
CSS `.cover-invaders` sigue sin usar en `app/globals.css` (líneas 783–801).

**Puntuación (confirmada por investigación):** filas inferiores 10 pts/alien, filas medias 20
pts/alien, fila superior 30 pts/alien (990 pts por pantalla completa), UFO 50-300 pts aleatorios.
Mecánica clara, encaja bien en score numérico creciente.

**Razón de descarte (no como recomendación principal):** aunque tiene arte listo y bajo coste de
implementación, la categoría `SHOOTER` **ya tiene representante** (`asteroides`) y, aunque el
subtipo de disparo es distinto (formación fija vs. física inercial libre), el valor de catálogo es
menor que el de `gloton`, que abre una categoría de mecánica totalmente nueva (laberinto + IA de
persecución) en vez de una variante de shooter. Queda como alternativa fuerte de segunda ronda si
se prioriza bajo esfuerzo de porteo sobre variedad de mecánica.

**Puntuación de rúbrica:** temático 5, viabilidad 5, patrón 3 capas 5, leaderboard 5, coste 4,
valor catálogo 3.
