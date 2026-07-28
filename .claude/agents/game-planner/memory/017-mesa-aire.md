---
candidato: mesa-aire
titulo: MESA DE AIRE
categoria: VERSUS
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Air Hockey. Dos mazos que golpean un disco sin fricción hacia la portería
contraria; modo solitario vs CPU (formato estándar: primero a 7 o 15).

**Encaje:** mismo hueco VERSUS (hoy vacía) que `duelo-pixel` (ver `004-duelo-pixel.md`, rechazado),
pero con física distinta (disco con inercia/rebote en 2 ejes libres vs. paleta+pelota 1 eje) —
algo más de variedad mecánica que Pong, aunque conceptualmente sigue siendo "objeto rebota entre
dos jugadores".

**Scoring:** **misma fricción que Pong** — "primero a N goles" no es puntuación creciente;
necesitaría el mismo rediseño a modo supervivencia (score = goles anotados antes de perder por
diferencia, o ronda cronometrada) para ser compatible con `lib/scores.ts`.

**Viabilidad:** media-alta — requiere física de colisión disco-mazo-paredes en 2D con vectores
libres (más complejo que Pong, comparable a Asteroids en física, pero sin rotación).

**Mock previo:** no existía como entrada mock antes de spec 11 (a diferencia de `duelo-pixel`, no
tiene cover art reservada).

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión; junto con
`duelo-pixel`, único par de candidatos que llenarían VERSUS, ambos requieren rediseño de scoring).
