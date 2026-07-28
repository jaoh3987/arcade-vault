---
candidato: null
titulo: Línea base
categoria: null
fecha: 2026-07-27
estado: n/a
---

Entrada semilla, no es una sugerencia. Fija el punto de partida que toda ejecución del agente
`game-planner` debe conocer antes de proponer nada.

**Catálogo al momento de crear este agente (4/4 jugables, ver `references/implemented-games.md`):**

| id              | Título UI  | Categoría | Mecánica central                        |
| --------------- | ---------- | --------- | --------------------------------------- |
| `asteroides`    | ASTEROIDES | SHOOTER   | Disparo inercial, nave con física libre |
| `caida`         | TETRIX     | PUZZLE    | Caída y encaje de piezas en rejilla     |
| `bloque-buster` | ARKANOID   | ARCADE    | Rebote de bola con paleta               |
| `serpentina`    | SNAKE      | ARCADE    | Crecimiento en rejilla, autocolisión    |

Categoría `VERSUS` está declarada en `GameCategory` (`lib/data.ts`) pero **sin ningún juego**.

**Restricción de plataforma que condiciona toda propuesta:** el leaderboard (`lib/scores.ts`,
tabla `scores` en Supabase) es genérico por `game.id` pero asume **una sola puntuación numérica
creciente, de una sola persona por partida**. Un candidato pensado como multijugador simultáneo,
sin score acumulable, o con múltiples métricas a la vez, no encaja sin trabajo de plataforma
adicional — hay que señalarlo como riesgo, no descartarlo automáticamente.

**Rúbrica (1–5 cada uno, usada en la Fase 4 del agente):**

1. Encaje temático con la estética retro-neón y el tono del catálogo.
2. Viabilidad en canvas 2D sin librerías externas ni assets pesados.
3. Ajuste al patrón de tres capas (`engine.ts` → `<slug>-canvas.tsx` → `game-player.tsx`).
4. Compatibilidad con el leaderboard (puntuación numérica única, single-player).
5. Coste (assets, complejidad de bucle, esfuerzo de porteo).
6. Valor para el catálogo (cuánto hueco de categoría/mecánica llena).

**Formato de entrada que debe seguir cada `NNN-<slug>.md` nuevo:**

```markdown
---
candidato: <slug>
titulo: <TÍTULO UI>
categoria: ARCADE | PUZZLE | SHOOTER | VERSUS
fecha: AAAA-MM-DD
estado: propuesto | aceptado | implementado | rechazado
---

**Propuesta:** …
**Razón principal:** …
**Puntuación de rúbrica:** …
**Veredicto del usuario:** …
**Alternativas descartadas en esa sesión:** …
```
