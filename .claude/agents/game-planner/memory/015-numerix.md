---
candidato: numerix
titulo: NUMERIX
categoria: PUZZLE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en 2048. Deslizar en 4 direcciones, fusionar tiles iguales, aparece un tile
nuevo cada turno.

**Encaje:** PUZZLE puro de planificación (sesión larga, sin reflejos), contrasta bien con `caida`
(Tetris, que sí es reflejos+planificación mixta) — cubre el perfil "solo planificación, sin presión
de tiempo".

**Scoring:** nativo y perfecto para leaderboard — score += valor del tile resultante en cada merge
(regla oficial confirmada). Sin ambigüedad de "primero a X".

**Viabilidad:** muy alta, de las más simples de portar entre los 20 candidatos (grilla 4×4, lógica
de slide+merge, sin animaciones complejas requeridas).

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión; el más simple
de portar de todo el lote).
