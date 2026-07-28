---
candidato: derrape-neon
titulo: DERRAPE NEÓN
categoria: ARCADE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Racing top-down tipo Pole Position/Out Run vista cenital: el coche se mueve
lateralmente sobre una pista con scroll vertical infinito, esquivando tráfico y obstáculos, con
velocidad creciente.

**Encaje:** llena un hueco real de mecánica (hoy no hay "scroll infinito de obstáculos", solo
grilla discreta en Snake/Tetris y física libre en Asteroids).

**Scoring:** natural — distancia recorrida + esquives, encaja perfecto con leaderboard (score único
creciente, single-player).

**Viabilidad:** alta, canvas 2D puro — carriles + rects/sprites simples, sin física compleja.

**Mock previo:** no existía como entrada mock antes de spec 11 (ninguna entrada de carreras en el
mock pre-spec-11, verificado con `git show d48b871^:lib/data.ts`). Sin cover art reservada, habría
que crear una clase `.cover-*` nueva.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión; de mejor
relación esfuerzo/valor sin fricción de leaderboard).
