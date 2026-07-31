# SPEC 14 — Corrección de velocidad y HUD interno en Frogger

> **Estado:** implementado
> **Depende de:** specs/game-jam/frogger/01-frogger-core.md (implementado en la rama spec-game-jam-frogger-01-frogger-core)
> **Fecha:** 2026-07-31
> **Objetivo:** Corregir el bug de unidades que hace que coches, camiones, troncos, tortugas y el arrastre de la rana en Frogger se muevan decenas de veces más rápido de lo previsto, y eliminar la superposición visual entre el HUD interno del canvas (score/nivel/vidas) y la fila de bocas destino, dejando solo la barra de tiempo dentro del área de juego.

---

## Scope

**In:**

- Corregir la generación de velocidades en `buildLanes(level)` (`components/games/FroggerGame.tsx`): las velocidades base a nivel 1 pasan a expresarse en **celdas/segundo**, no en el valor arbitrario actual:
  - Carriles de carretera: `randRange(2, 4)` celdas/segundo (antes `randRange(1.5, 4)`).
  - Carriles de río: `randRange(1, 2.5)` celdas/segundo (antes `randRange(1, 3)`).
  - Se mantiene el multiplicador `levelFactor = 1 + (level - 1) * 0.15` sin cambios.
- Corregir la fórmula de movimiento de entidades en `update()`: cambiar `entity.col += (lane.speed * lane.dir * dt) / 16` por `entity.col += (lane.speed * lane.dir * dt) / 1000` (`dt` en ms, `speed` en celdas/segundo → celdas avanzadas en este frame).
- Corregir la misma fórmula en el arrastre de la rana sobre el tronco/tortuga de soporte (línea ~446): `frog.col += (lane.speed * lane.dir * dt) / 16` → `/ 1000`.
- Eliminar del HUD interno del canvas (`draw()`) el texto `SCORE {score}`, el texto `NIVEL {level}` y los 3 iconos de vidas (círculos). Queda únicamente la barra de tiempo de ronda en el borde inferior de la fila 0.
- Verificación manual jugando una partida completa (los 3 skins) para confirmar velocidad jugable y ausencia de superposición visual en la fila 0.

**Fuera de alcance:**

- El HUD React de la plataforma (ya muestra score/nivel/vidas en tiempo real desde spec 01) — no se toca.
- El tamaño del canvas (640×560 se mantiene; no se agrega ninguna franja nueva).
- Los skins (`clasico`/`neon`/`retro`) y sus paletas — la barra de tiempo sigue usando los mismos colores por umbral ya definidos.
- El ciclo de inmersión de tortugas (3s/1.5s) — ya usa milisegundos reales, no está afectado por este bug.
- El temporizador de ronda (`roundTime`) y su fórmula de decremento por nivel.
- Responsive móvil y skins — ya se cerraron encadenados en la implementación de spec 01; no se re-auditan aquí.

---

## Data model

Este spec no introduce ni modifica estructuras de datos (tipos, tablas, interfaces) — solo corrige constantes numéricas (rangos de velocidad) y una fórmula aritmética, y elimina líneas de dibujo en `draw()`.

---

## Implementation plan

1. **Corregir rangos de velocidad en `buildLanes(level)`** (`components/games/FroggerGame.tsx`):
   - Carriles de carretera: `randRange(1.5, 4)` → `randRange(2, 4)`.
   - Carriles de río: `randRange(1, 3)` → `randRange(1, 2.5)`.
     Verificación: los valores generados caen dentro del nuevo rango (celdas/segundo).

2. **Corregir la fórmula de movimiento de entidades en `update()`**: `entity.col += (lane.speed * lane.dir * dt) / 16` → `entity.col += (lane.speed * lane.dir * dt) / 1000`.
   Verificación: jugando, coches/camiones/troncos/tortugas cruzan las 16 celdas del tablero en varios segundos, no en una fracción de segundo.

3. **Corregir la misma fórmula en el arrastre de la rana** sobre el tronco/tortuga de soporte (línea ~446): mismo cambio `/ 16` → `/ 1000`.
   Verificación: al pararse la rana sobre un tronco, se desplaza junto con él a una velocidad visualmente consistente con la del tronco.

4. **Eliminar del HUD interno (`draw()`)** las líneas que dibujan `SCORE {score}`, `NIVEL {level}` y los 3 iconos de vidas; conservar solo la barra de tiempo en el borde inferior de la fila 0.
   Verificación: la fila 0 del canvas muestra únicamente las 5 bocas destino y la barra de tiempo, sin texto ni iconos superpuestos.

5. **Verificación final**: jugar una partida completa en cada uno de los 3 skins (clasico/neon/retro) confirmando velocidad jugable y ausencia de superposición visual; `npm run build`, `npm run lint` y `npm run check:games` sin errores.

---

## Acceptance criteria

- [ ] `buildLanes(level)` genera velocidades de carretera en el rango `randRange(2, 4)` celdas/segundo (antes de aplicar `levelFactor`).
- [ ] `buildLanes(level)` genera velocidades de río en el rango `randRange(1, 2.5)` celdas/segundo (antes de aplicar `levelFactor`).
- [ ] A nivel 1, un vehículo/camión cruza las 16 celdas del tablero en aproximadamente 4-8 segundos (medible con cronómetro durante una partida).
- [ ] A nivel 1, un tronco/grupo de tortugas cruza las 16 celdas del tablero en aproximadamente 6.4-16 segundos.
- [ ] La rana, al pararse sobre un tronco o tortuga visible, se arrastra junto con él a una velocidad visualmente consistente con la de la entidad (ni instantánea ni desfasada).
- [ ] El HUD interno del canvas ya NO dibuja el texto `SCORE`, el texto `NIVEL` ni los iconos de vidas.
- [ ] El HUD interno del canvas conserva la barra de tiempo de ronda, visible en el borde inferior de la fila 0, sin superponerse visualmente con las 5 bocas destino.
- [ ] El HUD React de la plataforma sigue mostrando score/vidas/nivel en tiempo real sin cambios (no se tocó `game-player.tsx` ni los callbacks).
- [ ] La velocidad de las entidades sigue aumentando ~15% por nivel (`levelFactor` sin cambios).
- [ ] El ciclo de inmersión de tortugas (3s visible / 1.5s sumergida) no cambia de comportamiento.
- [ ] El temporizador de ronda (15s nivel 1, decreciente por nivel) no cambia de comportamiento.
- [ ] La partida es jugable de principio a fin en los 3 skins (clasico/neon/retro) sin regresiones visuales nuevas.
- [ ] `npm run build`, `npm run lint` y `npm run check:games` terminan sin errores.

---

## Decisions

- **Sí: expresar la velocidad en celdas/segundo y dividir `dt/1000`** — `dt` llega de `requestAnimationFrame` en milisegundos reales; celdas/segundo es la unidad más directa de razonar y depurar. Elimina el `/16` mágico que asumía 60fps fijos y mezclaba unidades (el valor se pensó como "px/frame" pero se aplicaba a `entity.col`, que está en celdas).
- **Sí: rango carretera 2-4 cel/s, río 1-2.5 cel/s** — mantiene la carretera más rápida que el río (fiel al Frogger clásico) dando un tiempo de cruce legible (~4-8s carretera, ~6.4-16s río a nivel 1).
- **Sí: eliminar SCORE/NIVEL/vidas del HUD interno, dejar solo la barra de tiempo** — el HUD React ya duplica esa información de forma legible y estable; el HUD interno competía visualmente con las bocas destino en la misma fila 0, causando la confusión reportada. La barra de tiempo no tiene equivalente fuera del canvas, así que se conserva.
- **No: agrandar el canvas para dar una franja de HUD dedicada** — se prefirió eliminar la redundancia en vez de agregar espacio nuevo; mantiene el tamaño 640×560 ya validado en spec 01 (build, responsive, skins).
- **No: revisar el ciclo de inmersión de tortugas o el temporizador de ronda** — ya usan milisegundos reales sin el bug de unidades; no están afectados.
- **No: dividir en dos specs (velocidad vs HUD)** — ambos bugs se detectaron en la misma sesión de juego, son cambios pequeños acotados al mismo archivo (`FroggerGame.tsx`), y arreglarlos juntos evita una segunda ronda de verificación manual redundante.
