---
name: spec-juego
description: Genera una spec para portar un juego vanilla JS de references/started-games/ al patrón React/Next de la plataforma (engine desacoplado → canvas adapter → integración en GamePlayer), pre-cargada con el patrón de la spec 06 y dependiente del leaderboard genérico (spec 07). Deja el .md en Borrador para implementarlo luego con /spec-impl. Úsalo antes de hacer jugable un juego del catálogo que hoy es mock.
disable-model-invocation: true
argument-hint: <carpeta-de-referencia o id-del-juego>
allowed-tools: Bash(ls:*), Bash(cat:*)
---

# /spec-juego — Generador de specs para portar juegos jugables

## Contexto de sesión

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No existe references/started-games/"`

Specs existentes (para determinar el próximo número):
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Juegos ya portados a React (motor real):
!`ls components/games/ 2>/dev/null || echo "components/games/ no existe todavía — ningún juego portado"`

---

Este skill **no escribe código de juego**. Solo produce un archivo `.md` en `specs/` (estado
`Borrador`) listo para que el usuario lo apruebe y lo implemente con `/spec-impl`. Es una
variante especializada de `/spec` para un tipo de feature muy repetible en este repo: portar un
juego vanilla JS de `references/started-games/` a un componente jugable real.

## Por qué existe este skill (no reinventar en cada spec)

Arcade Vault ya resolvió este problema una vez en **spec 06** (Asteroids) y generalizó la
persistencia/leaderboard en **spec 07**. Como resultado:

- **La persistencia y los leaderboards ya son genéricos por `game.id`** (`lib/scores.ts`:
  `saveScore`, `getTopScores`, `formatScoreDate`; tabla `scores` en Supabase; consumidores en
  `app/juegos/[id]/page.tsx` y `app/salon-de-la-fama/page.tsx`). **Ninguna spec nueva de porteo
  debe tocar estas piezas ni proponer migraciones nuevas.**
- **Lo único que varía por juego es el motor y su integración**, siguiendo el patrón de tres
  capas de spec 06 (ver más abajo). Cada spec generada por este skill declara depender de
  `specs/05-supabase-conexion-base.md`, `specs/06-asteroids-jugable.md` y
  `specs/07-leaderboard-global-tabla-juegos.md`, y su alcance se limita a portar el motor.

Antes de generar la spec, lee `specs/06-asteroides-jugable.md`... si el nombre exacto difiere,
usa `ls specs/` de arriba para encontrar la spec de Asteroids (título "Asteroids jugable") y la
de leaderboard ("Leaderboard global"), y léelas completas. Son la referencia canónica del patrón
y del vocabulario (Estado/Depende de/Objetivo, Alcance In/Out, Modelo de datos, Plan de
implementación, Criterios de aceptación, Decisiones, Riesgos) que esta spec nueva debe imitar.

## El patrón de tres capas (pre-cárgalo en el plan de implementación de la spec)

1. **`components/games/<slug>/engine.ts`** — factory `create<Nombre>Engine(canvas, callbacks): <Nombre>Handle`.
   - Sin variables globales de módulo: todo el estado de la partida vive en el closure de la
     función (una instancia por llamada, sin bleed entre montajes de React).
   - Solo toca el `canvas` recibido y sus propios listeners de `window`/teclado, añadidos y
     removidos en el mismo scope (`destroy()` los remueve).
   - **No dibuja HUD ni overlays** (nada de score/vidas/nivel/"GAME OVER" pintado): solo la
     escena de juego. El HUD y los modales son responsabilidad de React (`GamePlayer`).
   - Todo estado observable sale por un objeto de callbacks (`onScoreChange`, `onLivesChange`,
     `onGameOver`, y los que sean específicos del juego — p. ej. `onLinesChange` en un tetris).
   - Expone controles imperativos: `setPaused(paused)`, `forceGameOver()`, `restart()`,
     `resize(width, height)`, `destroy()`.
   - Independiente de resolución: define un tamaño base fijo (ej. 800×600) y un `scale` derivado
     del tamaño renderizado; `resize()` reescala posiciones/radios/velocidades de las entidades
     vivas, no solo el `<canvas>`, para no descompensar el juego ni romper una partida en curso.
2. **`components/games/<slug>/<slug>-canvas.tsx`** — adapter `"use client"` con props `{ ref, callbacks }`.
   - Refs de `container`, `canvas` y `engine`.
   - **Truco de `callbacksRef`**: mantener los callbacks recibidos frescos en un ref actualizado
     en cada render, y pasar al engine un objeto de callbacks "estable" que reenvía a
     `callbacksRef.current.*`. Así cambios de identidad en `callbacks` desde el padre no
     recrean/reinician el engine.
   - `useImperativeHandle` expone un **subconjunto** del handle del engine (típicamente
     `setPaused`/`forceGameOver`/`restart`; **no** `resize`/`destroy`, que son de ciclo de vida
     interno del adapter).
   - Un efecto de montaje único (`[]`): calcula el tamaño en píxeles del canvas a partir del
     contenedor manteniendo el aspecto fijo elegido para este juego, instancia el engine, conecta
     un `ResizeObserver` que llama `engine.resize(w, h)` en cada cambio, y en el cleanup
     desconecta el observer y llama `engine.destroy()`.
3. **`components/game-player.tsx`** — un flag booleano por juego, siguiendo el patrón ya presente
   `const isAsteroides = game.id === "asteroides"`. Para un juego nuevo: `const isReal = game.id === "<slug>"`.
   - Deshabilita el scoring/arena mock cuando `isReal` es verdadero.
   - Intercambia el arena de divs (`.game-arena`) por `<XCanvas ref={canvasRef} callbacks={...} />`.
   - Conecta los botones existentes PAUSA/FIN/JUGAR DE NUEVO a
     `canvasRef.current?.{setPaused,forceGameOver,restart}`.
   - Conecta los callbacks del engine a estado React que ya alimenta el HUD (score/vidas/nivel).
   - **No toca el guardado de puntuación**: `saveScore(createClient(), game.id, name, score)` en
     el modal de fin de partida ya es genérico desde spec 07 — la spec nueva no debe modificarlo.

Infraestructura compartida que la spec **declara como dependencia, sin rediseñar**: la tabla
`scores` de Supabase, `lib/scores.ts` (`ScoreEntry`, `saveScore`, `getTopScores`,
`formatScoreDate`), `lib/supabase/{client,server}.ts`, y los dos consumidores de leaderboard
(`app/juegos/[id]/page.tsx`, `app/salon-de-la-fama/page.tsx`). El único dato nuevo que un juego
agrega es su entrada en `GAMES` (`lib/data.ts`), con `id` igual al `<slug>` usado en el port.

## Checklist de caracterización del fuente (complétalo leyendo el código real antes de escribir la spec)

Para la carpeta de referencia identificada en la Fase 1, lee sus archivos y responde:

- **Archivos y globals compartidos.** ¿Es un solo JS o varios que comparten estado global vía
  `<script>` tags (sin módulos)? Si son varios, ¿qué símbolos comparten (funciones, constantes,
  datos de niveles)?
- **HUD.** ¿Se dibuja dentro del `<canvas>` (score/vidas/nivel pintados a mano) o vive en
  elementos DOM aparte (`#score`, overlays, botones)? Si es DOM, ¿usa `localStorage`,
  `getComputedStyle`, o cualquier otro acceso a `document`/`window` fuera del propio loop de
  juego que deba convertirse en estado/JSX de React y volverse SSR-safe?
- **Assets.** ¿Carga imágenes (spritesheets) o audio con rutas relativas? ¿El arranque del loop
  depende de que un asset termine de cargar (arranque asíncrono/gated) o arranca sincrónicamente
  al cargar el script?
- **Input.** ¿Usa `e.code` o `e.key` para teclado? ¿Usa mouse (`mousemove`/`click` con
  `getBoundingClientRect()`, botones dibujados en el canvas)? El input por mouse escalado es
  frágil bajo un canvas responsive — anótalo como riesgo si aplica.
- **Dimensiones y aspecto.** ¿Qué tamaño fijo usa el original (ej. 800×600, o derivado de una
  grilla como `COLS*BLOCK × ROWS*BLOCK`)? Ese es el aspecto fijo que el adapter debe mantener al
  escalar (no asumas 4:3 si el original no lo es).
- **Entidades y máquina de estados.** ¿Usa clases (`update`/`draw`/`dead`) o objetos planos +
  funciones libres? ¿El estado de partida es un string (`'playing'|'dead'|'gameover'`) o
  booleans separados (`paused`, `gameOver`)? No asumas una única forma al describir el motor
  portado — documenta la que realmente tiene el original.

## Fase 1 — Identificar el juego y su id de catálogo

El argumento recibido es: `$ARGUMENTS`

- Puede venir como carpeta de referencia (`03-tetris`) o como `id` de catálogo (`caida`). Usa
  este mapa conocido para resolver entre ambos (ajústalo si `ls references/started-games/` de
  arriba muestra otras carpetas):
  - `02-asteroids` ↔ `asteroides` (ya portado — motor real existe).
  - `03-tetris` ↔ `caida`.
  - `04-arkanoid` ↔ `bloque-buster`.
- Si `$ARGUMENTS` viene vacío, muestra las carpetas de `references/started-games/` listadas
  arriba y pregunta cuál portar.
- Verifica en `components/games/` (listado arriba) si `components/games/<slug>/` ya existe. Si
  existe, ese juego **ya está portado**: dilo al usuario y detente — no generes una spec
  duplicada. Sugiere revisar la spec original si quiere extenderlo.
- Confirma si el `id` propuesto ya tiene entrada en `lib/data.ts` (`GAMES`). Si no la tiene, la
  spec debe incluir agregarla como parte del plan de implementación (Fase 3).

## Fase 2 — Caracterizar el fuente y preguntar lo ambiguo

1. Lee el/los archivos de la carpeta de referencia identificada y completa mentalmente el
   **checklist de caracterización** de arriba.
2. Con eso resuelto, haz **un solo bloque de 3 a 5 preguntas** (no una por una) sobre lo que de
   verdad requiere una decisión del usuario, por ejemplo:
   - Confirmar el `id`/slug de catálogo y el título/categoría/color para su entrada en `GAMES`
     (si no existe todavía).
   - Confirmar el aspecto fijo detectado para el canvas responsive.
   - Cómo tratar las piezas "hostiles" detectadas (HUD en DOM → React, `localStorage`, input por
     mouse escalado, audio/autoplay) — usualmente la respuesta por defecto es "se convierte a
     estado/JSX de React, sin cambiar el balance del juego", pero confírmalo si hay ambigüedad
     real (p. ej. si el theme-toggle de un juego debería sobrevivir el port o no).
   - Alcance de assets: si hay spritesheet/audio, confirmar que se moverán a
     `public/games/<slug>/` y ajustar rutas, o si conviene diferir assets a un spec posterior.
3. Espera la respuesta antes de continuar a la Fase 3.

## Fase 3 — Redactar la spec sección por sección

Sigue el orden y el formato de `.claude/skills/spec/template.md` (mismo archivo que usa `/spec`).
Muestra cada sección y espera confirmación del usuario antes de pasar a la siguiente — no generes
la spec completa de una sola vez.

Pre-carga cada sección así (ajusta al juego real, no copies literal):

1. **Encabezado:**

   ```markdown
   # SPEC NN — <Juego> jugable

   > **Estado:** Borrador
   > **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md), [06-asteroids-jugable](./06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](./07-leaderboard-global-tabla-juegos.md) (reutiliza la tabla `scores` y `lib/scores.ts` ya existentes)
   > **Fecha:** <fecha de hoy>
   > **Objetivo:** Portar <juego> de `references/started-games/<carpeta>/` a un componente jugable real en `/juegos/<slug>/jugar`, integrado con el HUD y leaderboard existentes.
   ```

   `NN` es el siguiente número disponible según el listado de `specs/` de arriba.

2. **Alcance:**
   - **In:** motor portado sin cambios de balance/físicas respecto al original; encapsulado como
     factory sin globals ni listeners fuera de su ciclo de vida; sin HUD/overlays propios; canvas
     responsive al aspecto fijo detectado; integración en `GamePlayer` vía el flag `isReal`;
     entrada en `GAMES` si falta; tratamiento de las piezas hostiles identificadas en Fase 2.
   - **Out (para futuros specs):** cualquier otro juego del catálogo; controles táctiles/móviles;
     autenticación real; **cualquier cambio a persistencia/leaderboard** (ya genérico desde spec
     07 — explicítalo para que quede claro que no se toca); `game.best` sigue mock; anti-cheat.
3. **Modelo de datos:** las interfaces `<Nombre>Callbacks` / `<Nombre>Handle` del motor (con las
   firmas reales según lo que el juego necesite reportar) y el handle expuesto por el adapter.
   Incluye una línea explícita: _"Reutiliza `ScoreEntry`/`saveScore`/`getTopScores` de
   `lib/scores.ts` sin cambios — esta spec no introduce estructuras de persistencia nuevas."_
4. **Plan de implementación:** pasos numerados, cada uno commitable y dejando el sistema
   funcional, siguiendo el orden de spec 06: (1) entrada en `GAMES` si falta; (2) motor
   (`engine.ts`), portando la lógica constante por constante sin re-balancear; (3) adapter React
   (`<slug>-canvas.tsx`); (4) integración en `GamePlayer` (flag `isReal`, swap de arena, wiring de
   HUD/botones); (5) manejo de assets si aplica (mover a `public/games/<slug>/`, rutas, autoplay);
   (6) verificación final (lint, build, prueba manual).
5. **Criterios de aceptación:** checklist boolean, siguiendo el estilo de spec 06 — build/lint
   sin errores; el canvas real reemplaza el arena mock solo para este `id`; controles y mecánicas
   específicas del juego (menciona las detectadas en la caracterización); pausa/reanudar exactos;
   "FIN" fuerza game over; el modal de fin guarda en `scores` (ya genérico, solo verificar que
   funciona para este `id`); el leaderboard de detalle y Salón de la Fama muestran datos reales
   para este `id` sin cambios de código adicionales; canvas responsive sin romper colisiones;
   desmontaje limpio (sin rAF ni listeners colgados) al salir de la pantalla de juego.
6. **Decisiones tomadas y descartadas:** motor propio vs. cargar el script original tal cual
   (mismo argumento que spec 06: estado a nivel de módulo y globals de `window` no se limpian
   entre montajes de React); HUD/overlays 100% en React; aspecto fijo elegido y por qué; cómo se
   resolvieron las piezas hostiles de Fase 2.
7. **Riesgos:** re-balanceo accidental al portar la física; recálculo de constantes en `resize()`
   no proporcional en ambos ejes; `ResizeObserver`/`requestAnimationFrame` sin limpieza correcta
   al desmontar; y cualquier riesgo específico de las piezas hostiles detectadas (rutas de assets
   rotas, autoplay de audio bloqueado por el navegador, escalado de mouse impreciso, lecturas de
   `document`/`localStorage` no SSR-safe).

## Fase 4 — Guardar la spec

1. Determina el número siguiente a partir del listado de `specs/` mostrado arriba.
2. Genera un slug corto y descriptivo (ej. `tetris-caida-jugable`).
3. Confirma el nombre de archivo propuesto con el usuario antes de escribirlo.
4. Crea `specs/NN-slug.md` con todas las secciones aprobadas. Estado `Borrador`.
5. No toques `specs/.spec-config.yml` — ya existe en este repo desde specs anteriores.
6. Confirma al usuario:
   - Ruta del archivo creado.
   - Recordatorio: la spec queda en `Borrador`; debe cambiarla a `Aprobado` tras revisarla.
   - Próximo paso: correr `/spec-impl NN-slug` para implementarla.
   - **Detente ahí.** No propongas implementar la spec ni escribir código de juego en este skill.

## Reglas duras

- **Nunca escribas código de juego en este skill.** Solo el `.md` de la spec al final.
- **Nunca propongas implementar la spec tras guardarla.** Eso es trabajo de `/spec-impl`.
- **Nunca rediseñes persistencia/leaderboard.** Si detectas que algo de eso parece faltar,
  señálalo como una posible spec aparte, no lo metas en el plan de esta.
- **No generes la spec completa de un solo golpe.** Sección por sección, con confirmación.
- **No asumas el aspecto del canvas ni la forma del HUD.** Verifícalos leyendo el código fuente
  real en Fase 2, no por analogía con Asteroids.

## Resumen del comportamiento esperado

```
/spec-juego 03-tetris

  Fase 1  →  Resuelve carpeta 03-tetris ↔ id "caida"; confirma que components/games/caida/
             no existe todavía (no portado); confirma si "caida" ya está en GAMES.
  Fase 2  →  Lee references/started-games/03-tetris/*; detecta HUD en DOM, localStorage,
             getComputedStyle, aspecto 300×600 (1:2); pregunta en un bloque de 3-5 preguntas.
  Fase 3  →  Redacta encabezado → alcance → modelo de datos → plan → criterios → decisiones →
             riesgos, sección por sección, esperando confirmación en cada una.
  Fase 4  →  Guarda specs/08-tetris-caida-jugable.md en Borrador.
             Recuerda aprobarla y correr /spec-impl 08-tetris-caida-jugable.
```
