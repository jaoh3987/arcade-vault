---
candidato: pajaro-neon
titulo: PÁJARO NEÓN
categoria: ARCADE
fecha: 2026-07-27
estado: propuesto
---

**Propuesta:** Basado en Flappy Bird. Un solo input (tap/space) para mantener un objeto en vuelo
contra la gravedad, esquivando pares de obstáculos con hueco fijo, scroll horizontal infinito;
puntuación = número de obstáculos superados.

**Encaje:** perfil de sesión muy corto y de reflejos puros, complementa a `serpentina`/`asteroides`
que son de sesión más larga; llena un hueco de "curva de dificultad casi nula pero altísima
rejugabilidad por streaks".

**Viabilidad:** la más alta de los 20 candidatos — un solo estado físico (velocidad Y), colisión
AABB simple, ideal para el patrón de tres capas (estado cabe en 3-4 variables de closure).

**Riesgo:** mecánica muy simple puede verse como "menor valor" pese a bajo coste; posible percepción
de baja originalidad frente al resto del catálogo (que son todos clásicos de arcade reconocidos,
mientras Flappy Bird es de 2013, no "retro" en sentido estricto de máquina arcade).

**Mock previo:** no existía como entrada mock antes de spec 11. Sin cover art reservada.

**Veredicto del usuario:** pendiente (listado como una de 20 opciones en esta sesión).
