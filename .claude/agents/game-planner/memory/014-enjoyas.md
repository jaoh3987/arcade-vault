---
candidato: enjoyas
titulo: ENJOYAS
categoria: PUZZLE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Bejeweled. Intercambiar gemas adyacentes en una grilla para formar líneas
de 3+; cascadas al caer nuevas gemas.

**Encaje:** llena el hueco PUZZLE con una mecánica nueva (swap + match), distinta a "caída de
piezas" (`caida`/Tetris). Estética retro-neón encaja bien (gemas = cristales luminosos).

**Scoring:** natural y creciente — score = suma de valores de matches + multiplicador por cascada
(ej. Bejeweled Twist: base × bonus de línea × bonus de cascada). Compatible 100% con leaderboard
single-player sin rediseño.

**Viabilidad:** alta. Grilla estática + detección de matches + gravedad de caída es manejable sin
librerías; el reto es el detector de cascadas/combos, pero es lógica pura, no requiere físicas.

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión; junto con
`numerix` y `comando-misiles`, de los de mejor relación esfuerzo/valor sin fricción de leaderboard).
