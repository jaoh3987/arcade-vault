# Sugerencias de juegos — TODO

Bitácora mantenida por el subagente `game-planner` (`.claude/agents/game-planner.md`). Una fila
por candidato propuesto en cualquier ejecución, incluidos los descartados — nunca se borran filas
históricas, solo se actualizan en sitio. El detalle completo de cada sugerencia vive en
`.claude/agents/game-planner/memory/`.

| Fecha | Candidato (slug) | Título UI | Categoría | Estado | Motivo / nota | Detalle |
| ----- | ----------------- | --------- | --------- | ------ | -------------- | ------- |

## Leyenda de estados

- `propuesto` — recomendado por el agente, pendiente de decisión del usuario.
- `aceptado` — aprobado por el usuario, pendiente de `/spec-juego`.
- `implementado` — ya registrado en `GAMES`, tabla `games` y `.cover-*` (ver
  `references/implemented-games.md`).
- `descartado` — evaluado y no elegido; el motivo queda en la columna "Motivo / nota".
