---
candidato: ciempies
titulo: CIEMPIÉS
categoria: SHOOTER
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Centipede (Atari, 1981). Cañón fijo en la parte inferior dispara
verticalmente contra un ciempiés que serpentea bajando por un campo de champiñones; al impactar un
segmento se parte en dos ciempiés más cortos y aparece un champiñón nuevo. Arañas, pulgas y
escorpiones cruzan el campo y envenenan champiñones.

**Encaje:** mecánica de disparo pero distinta de la física inercial libre de `asteroides` (cañón
fijo horizontal + campo obstáculo destructible que se regenera). Aporta variedad dentro de SHOOTER
sin duplicar la mecánica existente.

**Scoring:** puntos por segmento de ciempiés destruido, por champiñón destruido/regenerado, extra
vida cada 12.000 pts. Puntuación única creciente, compatible con `lib/scores.ts` sin cambios.

**Viabilidad:** canvas 2D, grilla + IA de movimiento simple (sin pathfinding complejo). Coste medio.

**Mock previo:** no existía como entrada mock antes de spec 11 (verificado con
`git show d48b871^:lib/data.ts`). Sin cover art reservada — requeriría clase `.cover-*` nueva.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión, sin
recomendación única).
