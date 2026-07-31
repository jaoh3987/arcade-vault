---
name: spec-impl-game
description: Implementa un spec de juego aprobado igual que /spec-impl y, al terminar, encadena en secuencia los subagentes skin-designer y luego mobile-porter (nunca en paralelo).
disable-model-invocation: true
argument-hint: <NN-spec-name | game-jam/<slug>/NN-...>
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(cat:*), Bash(ls:*), Task
---

<!--
  NOTA DE MANTENIMIENTO: las Fases 1-4 de este skill son una copia deliberada de
  .claude/skills/spec-impl/SKILL.md. Se copian en vez de invocarse porque spec-impl tiene
  `disable-model-invocation: true` (no se puede llamar desde otro skill con la herramienta Skill).
  Si editas el comportamiento base de /spec-impl (mensajes de error, reglas de estado, flujo de
  branch, ritmo de implementación), replica el cambio aquí también.
-->

# /spec-impl-game — Implementador de specs de juego + acabado encadenado

## Contexto de sesión

Estado actual del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles en la raíz:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Specs de game-jam (diseños originales, en subcarpetas por juego):
!`ls -R specs/game-jam/ 2>/dev/null || echo "No hay specs/game-jam/"`

Configuración de creación de rama:
!`cat specs/.spec-config.yml 2>/dev/null || echo "AutoCreateBranch: true (default, sin archivo de config)"`

---

## Instrucciones

Sigue estas cinco fases en orden estricto. **No avances a la siguiente fase si la anterior no se
completó correctamente.**

---

### Fase 1 — Identificar el spec

El argumento recibido es: `$ARGUMENTS`

Si `$ARGUMENTS` está vacío:

- Lista los specs disponibles en `specs/` y en `specs/game-jam/` (ya los tienes arriba).
- Pide al usuario que especifique el nombre exacto del spec.
- Detente y espera respuesta. No continúes.

Si `$ARGUMENTS` tiene un valor:

- Busca el archivo primero en `specs/`. El usuario puede haber escrito el nombre completo
  (`01-mvp-arkanoid`), solo el número (`01`) o solo el slug (`mvp-arkanoid`). Intenta encontrar el
  archivo correcto en cualquiera de esos formatos.
- Si no lo encuentras en la raíz, búscalo dentro de `specs/game-jam/<carpeta>/`. El argumento puede
  venir como el nombre de la carpeta de game-jam (`frogger`), como ruta parcial
  (`game-jam/frogger/01-frogger-core`) o como slug del archivo (`01-frogger-core`).
  - Si el argumento identifica una **carpeta** de game-jam con varios specs dentro (típicamente
    `NN-<slug>-motor.md` y `NN-<slug>-integracion.md`), lista los específicos de esa carpeta y
    pregunta cuál implementar. No asumas cuál.
- Si no encuentras el archivo en ningún lado, muestra los specs disponibles (raíz + game-jam) y pide
  al usuario que corrija el nombre.
- Si lo encuentras, continúa a la Fase 2.

---

### Fase 2 — Validar el estado del spec

Lee el archivo de spec localizado en la Fase 1 con la herramienta Read o `cat`.

En el contenido del archivo, busca la línea que contiene el estado del spec. La etiqueta típica es
`**Status:**` (inglés) o `**Estado:**` (español), pero puede estar en cualquier idioma. Ubícala por
posición (línea de estado cerca del inicio del spec) y por la máquina de estados circundante, no por
la etiqueta exacta.

**Regla absoluta:** solo puedes continuar si el estado **significa "Aprobado"** — sin importar el
idioma usado.

Trata cualquiera de los siguientes (y sus equivalentes en otros idiomas) como estado **Aprobado** y
continúa:

- Español: `Aprobado`
- Inglés: `Approved`
- Portugués: `Aprovado`
- Francés: `Approuvé`
- Alemán: `Genehmigt`
- Italiano: `Approvato`
- …o cualquier otra palabra en otro idioma que claramente signifique "aprobado"

Cualquier otro valor (Borrador/Draft, En revisión/In review, Implementado/Implemented,
Obsoleto/Obsolete, o cualquier valor no reconocido) significa **detenerse** y mostrar el mensaje de
error de abajo.

| Categoría de estado                                 | Ejemplos (cualquier idioma)                       | Acción                                                             |
| --------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| Aprobado                                            | `Aprobado`, `Approved`, `Aprovado`, `Approuvé`, … | Continúa a la Fase 3.                                              |
| Borrador                                            | `Borrador`, `Draft`, …                            | Detente. Muestra el mensaje de error de abajo.                     |
| En revisión                                         | `En revisión`, `In review`, …                     | Detente. Muestra el mensaje de error de abajo.                     |
| Implementado                                        | `Implementado`, `Implemented`, …                  | Detente. Muestra el mensaje de error de abajo.                     |
| Obsoleto                                            | `Obsoleto`, `Obsolete`, …                         | Detente. Muestra el mensaje de error de abajo.                     |
| Línea de estado no encontrada / valor no reconocido | —                                                 | Detente. El archivo no sigue el formato esperado. Dilo al usuario. |

Si no estás seguro de si un valor significa "aprobado", **no asumas**. Detente y pide al usuario que
lo aclare o actualice el spec con la redacción canónica.

**Mensaje de error estándar cuando el estado no significa Aprobado:**

```
❌ No puedo implementar este spec.

Estado actual: [ESTADO ENCONTRADO]
Solo trabajo con specs cuyo estado signifique "Aprobado" (p. ej. `Aprobado`, `Approved`,
o el equivalente en otro idioma).

Para continuar tienes dos opciones:
  1. Si el spec está listo para implementarse, ábrelo y cambia el estado
     a "Aprobado" (o el término equivalente que use tu equipo) manualmente.
     Ese cambio lo hace el humano, no el agente.
  2. Si el spec todavía necesita trabajo, usa /spec [nombre] para retomarlo.
```

No ofrezcas alternativas, no sugieras "puedo empezar igual si quieres". El bloqueo es intencional.

---

### Fase 3 — Crear la rama de git y cambiar a ella

Una vez confirmado que el estado significa `Aprobado`:

1. Deriva el nombre de rama a partir del nombre completo del archivo de spec, sin la extensión.
   - Si el spec está en la raíz de `specs/`: formato `spec-NN-slug`. Ejemplos:
     - `01-mvp-arkanoid.md` → rama `spec-01-mvp-arkanoid`
     - `02-powerups.md` → rama `spec-02-powerups`
   - Si el spec está dentro de `specs/game-jam/<carpeta>/`: formato
     `spec-game-jam-<carpeta>-<slug-del-archivo>`, para no colisionar con la numeración de la raíz.
     Ejemplo: `specs/game-jam/frogger/01-frogger-core.md` → rama
     `spec-game-jam-frogger-01-frogger-core`.

2. Lee el flag `AutoCreateBranch` de la **configuración de creación de rama** mostrada arriba en el
   contexto de sesión.

   - Si el archivo de config no existe, el valor falta, o el valor no se reconoce → trátalo como
     `true` (el default).
   - Solo un `false` explícito (en cualquier capitalización) desactiva la creación automática de
     rama.

   **Si `AutoCreateBranch` es `true` (default):** procede sin preguntar.

   - Si la rama **no existe**: créala con `git checkout -b <rama>`.
   - Si **ya existe**: informa al usuario que la rama ya existía (puede significar que se está
     retomando trabajo previo).
   - En ambos casos: cambia a la rama con `git checkout <rama>` y confirma que el cambio fue exitoso
     antes de continuar.

   **Si `AutoCreateBranch` es `false`:** pregunta antes de tocar git. Muestra:

   ```
   AutoCreateBranch está configurado en false.
   ¿Crear y cambiar a la rama <rama>? [y/N]
   ```

   - Si el usuario responde **sí**: crea/cambia a la rama exactamente como en el caso `true` de
     arriba.
   - Si el usuario responde **no** o deja vacío: **no crees ninguna rama.** Dile al usuario que
     implementarás en la rama actual (la mostrada en el contexto de sesión arriba) y pide
     confirmación explícita para continuar ahí. No improvises — espera la respuesta.

3. Confirma visualmente al usuario que el spec está listo y qué rama está activa:

   ```
   ✅ Listo para implementar.

   Spec:   <ruta al archivo>
   Rama:   <rama>  (activa)   (← o la rama actual, si no se creó una nueva)
   Estado: Aprobado   (← repite el valor real encontrado en el spec)
   ```

4. **No empieces a implementar todavía.** Primero muestra el resumen del spec al usuario para que lo
   tenga fresco. Extrae y muestra:
   - El **objetivo** (la línea después de `**Objetivo:**` / `**Objective:**` / equivalente).
   - El **alcance** (la sección `## Alcance` / `## Scope` / equivalente).
   - El **plan de implementación** (la sección con los pasos numerados — `## Plan de
implementación` / `## Implementation plan` / equivalente).
   - Los **criterios de aceptación** (el checklist — `## Criterios de aceptación` / `## Acceptance
criteria` / equivalente).

Empareja los encabezados de sección por significado, no por redacción exacta — el spec puede estar
escrito en cualquier idioma.

---

### Fase 4 — Implementar paso a paso

Después de mostrar el resumen del spec, dile al usuario:

```
Voy a implementar el spec siguiendo el plan de implementación exactamente.
Haré una pausa después de cada paso para que revises el diff.

¿Empezamos con el Paso 1?
```

Espera confirmación explícita ("sí", "adelante", "go", o equivalente). No empieces sin ella.

Una vez confirmado, sigue estas reglas durante toda la implementación:

**Una regla por encima de todas:** implementa lo que dice el spec. Si algo del spec te parece
subóptimo, menciónalo como observación pero implementa lo acordado. Los cambios al spec van al spec,
no al código por sorpresa.

**Ritmo de trabajo:**

- Implementa un paso del plan.
- Muestra un resumen de qué archivos tocaste y qué hiciste.
- Di: `Paso N completado. ¿Puedes revisar el diff y avisarme si continúo con el Paso N+1?`
- Espera confirmación antes de continuar.

**Si durante la implementación encuentras una ambigüedad** que el spec no resuelve:

- Detente.
- Describe la ambigüedad exactamente.
- Presenta dos o tres opciones concretas.
- Espera la decisión del usuario.
- No improvises.

**Si el usuario pide algo que está fuera del alcance del spec:**

- Recuérdale que está fuera del alcance de este spec.
- Sugiere anotarlo para el siguiente spec.
- No lo implementes en esta rama.

**Al terminar el último paso:**

```
✅ Todos los pasos del plan están implementados.

Siguiente: verificar los criterios de aceptación del spec uno por uno, y luego el
acabado encadenado (skin-designer → mobile-porter). Ver Fase 5.
```

No cierres aquí con el mensaje de `/spec-impl` original de "actualiza el estado a Implementado" —
ese cierre se reemplaza por la Fase 5 de este comando.

---

### Fase 5 — Acabado encadenado: skin-designer → mobile-porter (secuencial, nunca en paralelo)

Esta fase es exclusiva de `/spec-impl-game` (no existe en `/spec-impl`).

1. **Verificar criterios de aceptación y build.** Revisa uno por uno los criterios de aceptación del
   spec contra lo implementado. Ejecuta `npm run lint`, `npm run build` y `npm run check:games`.
   - Si algo falla o algún criterio no se cumple: **no lances ningún agente.** Reporta exactamente
     qué falló y detente. El usuario decide cómo seguir.

2. **Resolver el `<slug>` del juego.** Es el `id` de catálogo que este spec registró (o ya tenía) en
   `GAMES` (`lib/data.ts`). Verifica que exista esa entrada.
   - Si el spec no registra ni toca ningún juego jugable (por ejemplo, es un spec de plataforma sin
     `id` de catálogo asociado), dilo explícitamente y **omite el resto de la Fase 5** —
     `/spec-impl-game` no inventa un juego sobre el que lanzar skin-designer/mobile-porter.

3. **Pedir OK explícito** antes de lanzar nada, mostrando el plan de la cadena:

   ```
   ✅ Implementación completa. Criterios verificados. Lint/build/check:games en verde.

   Acabado pendiente para "<slug>" (se ejecuta en secuencia, nunca en paralelo):
     1. skin-designer  → 3 skins (clasico/neon/retro) para <slug>
     2. mobile-porter  → responsive de /juegos/<slug>

   ¿Lanzo el paso 1 (skin-designer)?
   ```

   Espera confirmación explícita antes de continuar.

4. **Paso 1 — `skin-designer`.** Lanza **una sola** llamada a la herramienta Task con
   `subagent_type: "skin-designer"`. El prompt debe acotar el trabajo explícitamente a este único
   juego: "implementa los 3 skins (clasico/neon/retro) SOLO para el juego `<slug>`, siguiendo tus
   Fases 0–7 tal como están definidas en tu propia definición de agente; actualiza
   `references/game-with-themes.md`". Espera a que termine. Muestra su reporte completo al usuario
   antes de seguir.
   - Si `skin-designer` reporta un bloqueo, un fallo de lint/build, o deja el juego con menos de 3
     skins funcionando: **detente** y pregunta al usuario cómo seguir. No lances `mobile-porter`
     todavía.

5. **Paso 2 — `mobile-porter`.** Solo después de tener el resultado del Paso 1 (no antes, no en
   paralelo), lanza **una sola** llamada a la herramienta Task con `subagent_type: "mobile-porter"`.
   El prompt debe acotar el trabajo explícitamente a una única ruta: "audita e implementa el
   responsive de la ruta `/juegos/<slug>` (respeta tu regla de una ruta por corrida); actualiza
   `references/mobile-status.md`". Espera a que termine. Muestra su reporte completo al usuario.

6. **Reporte final.** Resume: spec implementado, rama activa, resultado del Paso 1
   (skin-designer) y resultado del Paso 2 (mobile-porter). Si el usuario todavía debe marcar el spec
   como "Implementado" manualmente, recuérdaselo.

---

## Reglas duras de la Fase 5

- **Nunca** lances `skin-designer` y `mobile-porter` en el mismo bloque de mensajes ni de forma
  paralela — la llamada a `mobile-porter` solo puede emitirse después de recibir el resultado de
  `skin-designer`.
- **Nunca** lances un tercer agente ni amplíes el alcance de estos dos más allá del `<slug>`/ruta de
  este spec.
- Si `skin-designer` falla o reporta bloqueo, detente antes de continuar con `mobile-porter` — no
  sigas la cadena a ciegas.
- No edites los archivos `.md` de definición de los agentes (`.claude/agents/*.md`) desde este
  skill.

---

## Resumen del comportamiento esperado

```
/spec-impl-game 08-tetris-caida-jugable

  Fase 1  →  Encuentra specs/08-tetris-caida-jugable.md
  Fase 2  →  Lee el estado → "Aprobado" → ✅ continúa
  Fase 3  →  git checkout -b spec-08-tetris-caida-jugable
             Muestra objetivo, alcance, plan y criterios
  Fase 4  →  Implementa paso a paso con pausas
  Fase 5  →  Verifica criterios + lint/build/check:games → resuelve slug "caida" →
             pide OK → lanza skin-designer (espera reporte) → luego lanza
             mobile-porter sobre /juegos/caida (espera reporte) → reporte final

/spec-impl-game frogger

  Fase 1  →  No hay specs/frogger.md en la raíz; busca en specs/game-jam/frogger/,
             encuentra 01-frogger-core.md y 02-frogger-integracion.md, pregunta cuál.

/spec-impl-game 02-powerups  (estado: Borrador)

  Fase 1  →  Encuentra specs/02-powerups.md
  Fase 2  →  Lee el estado → "Borrador" → ❌ se detiene
             Muestra el mensaje de error estándar
             No crea rama, no toca código, no lanza ningún agente
```

**La creación de rama se controla con el flag `AutoCreateBranch`** en `specs/.spec-config.yml`, igual
que en `/spec-impl`. Por default es `true`. Configúralo en `false` para que la Fase 3 pregunte
`[y/N]` antes de crear la rama.
