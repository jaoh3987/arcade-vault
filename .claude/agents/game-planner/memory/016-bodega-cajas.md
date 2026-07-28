---
candidato: bodega-cajas
titulo: BODEGA
categoria: PUZZLE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Sokoban. Empujar cajas sobre objetivos en una grilla, sin poder tirar de
ellas ni atravesar paredes/cajas.

**Encaje:** mecánica de planificación pura (sin reflejos), único candidato "sin timer" del lote —
cubre el hueco de perfil de sesión "puzzle de razonamiento lento", distinto a todo lo actual.

**Scoring:** **fricción con el leaderboard**. El original puntúa por menos movimientos/empujes
(score descendente, par por nivel), lo opuesto al patrón "creciente" de `lib/scores.ts`; requeriría
rediseño (ej. score = niveles completados × bonificación por eficiencia) para encajar sin tocar la
plataforma.

**Viabilidad:** alta en canvas (grilla + colisiones simples), pero el diseño de niveles (contenido)
es el verdadero costo, no el motor — necesitaría un set de niveles curado o generador procedural,
trabajo adicional no trivial.

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión; requiere
rediseño de reglas de puntuación antes de spec).
