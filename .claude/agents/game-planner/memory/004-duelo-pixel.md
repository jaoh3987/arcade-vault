---
candidato: duelo-pixel
titulo: DUELO PIXEL
categoria: VERSUS
fecha: 2026-07-27
estado: rechazado
---

**Propuesta:** Pong-like. Dos paletas verticales, una pelota, modo solitario contra CPU (y
potencialmente local a dos jugadores).

**Contexto clave:** también existía como mock antes de spec 11 (id `duelo-pixel`, cat `VERSUS`,
color `cyan`, cover `cover-duelo`, copy: "Dos paletas. Una pelota. Reflejos máximos." /
"Modo solitario contra la CPU o partida local a dos jugadores."). La clase CSS `.cover-duelo` sigue
sin usar en `app/globals.css` (líneas 845–858). Es, además, el **único candidato que llenaría la
categoría `VERSUS`**, hoy completamente vacía en `GameCategory`.

**Investigación:** el Pong arcade original puntúa 1 punto por cada vez que la pelota pasa al
oponente; el primero en llegar a 11 gana la partida (no es un "high score" acumulable de forma
natural).

**Razón de descarte (no como recomendación principal, pese a llenar la única categoría vacía):**

1. **Solape mecánico**: su mecánica central es rebote de bola con paleta, la misma que ya cubre
   `bloque-buster` (Arkanoid) — no añade una mecánica nueva al catálogo, solo la variante "sin
   ladrillos, contra un rival".
2. **Fricción con el leaderboard**: el formato original ("primero a 11") no genera una puntuación
   creciente natural; para encajar con `lib/scores.ts` habría que rediseñarlo como modo de
   supervivencia en solitario contra una CPU cada vez más rápida (score = golpes devueltos antes de
   fallar), lo que se aleja del Pong clásico y añade trabajo de diseño extra no trivial.
3. Si se implementa como VERSUS local a dos jugadores (fiel al original), el leaderboard de una
   sola puntuación por partida no tiene forma clara de atribuir un ganador a una fila del ranking
   sin trabajo de plataforma adicional (ver restricción en `000-linea-base.md`).

Sigue siendo la vía más directa para cubrir la categoría `VERSUS` y su arte ya está listo; queda
como buen candidato de una ronda futura si se decide invertir en el rediseño de puntuación
necesario, o si se relaja la restricción de "una sola puntuación creciente" del leaderboard.

**Puntuación de rúbrica:** temático 4, viabilidad 5, patrón 3 capas 3, leaderboard 3, coste 5,
valor catálogo 5 (por llenar la categoría vacía, pese al solape de mecánica).
