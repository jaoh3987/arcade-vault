# SPEC 18 — Puntuaciones vinculadas a la cuenta del jugador

> **Estado:** Implementado
> **Depende de:** SPEC 07 (Leaderboard global — tabla `scores`), SPEC 16 (Autenticación real con Supabase Auth — núcleo)
> **Fecha:** 2026-08-02
> **Objetivo:** Añadir `user_id` a la tabla `scores` para que las puntuaciones de un jugador autenticado queden ligadas a su cuenta (nombre no editable y protegido por RLS), manteniendo intactas las puntuaciones anónimas ya existentes y las de invitados.

---

## Scope

**In:**

- **Columna `user_id uuid null` en `scores`**, con FK a `auth.users(id) on delete set null`. `null` = puntuación de invitado o histórica; no nulo = puntuación de una cuenta.
- **RLS en `scores`**: lectura pública (los leaderboards son públicos); inserción permitida si `user_id` es `null` **o** si `user_id = auth.uid()` — un usuario no puede insertar puntuaciones a nombre de otro. Sin `update` ni `delete` desde el cliente.
- **`lib/scores.ts`**: `saveScore` acepta un `userId: string | null` y lo incluye en el `insert`. `getTopScores` sigue devolviendo `ScoreEntry`, ampliado con `userId: string | null` para que la UI pueda distinguir cuentas de invitados.
- **`components/game-player.tsx`**: si hay sesión activa, el nombre con el que se guarda el score es el `username` del perfil y el campo se muestra **de solo lectura** (ya no es un input libre); sin sesión, sigue siendo un input editable como hoy y guarda con `user_id = null`.
- **Distintivo visual de cuenta verificada en los leaderboards** (`/juegos/[id]` y `/salon-de-la-fama`): las filas con `user_id` no nulo muestran un indicador (p. ej. `◆` antes del nombre) que las diferencia de las de invitado.
- **Las filas existentes de `scores` quedan con `user_id = null`** — no hay migración de datos ni intento de adivinar a qué cuenta pertenecen.

**Fuera de alcance (para specs futuras):**

- Página "mis puntuaciones" o perfil público de un jugador.
- Reclamar puntuaciones antiguas creadas como invitado.
- Deduplicar: un usuario puede seguir teniendo varias entradas en el mismo leaderboard.
- Exigir sesión para guardar puntuación — el modo invitado se mantiene.
- Ranking por usuario acumulado entre juegos.
- Moderación o borrado de puntuaciones.

---

## Data model

**Migración sobre `scores`** (vía `apply_migration`):

```sql
alter table public.scores
  add column user_id uuid references auth.users(id) on delete set null;

create index scores_user_id_idx on public.scores (user_id);

alter table public.scores enable row level security;

create policy "scores are publicly readable"
  on public.scores for select
  using (true);

create policy "insert own or anonymous score"
  on public.scores for insert
  with check (user_id is null or user_id = auth.uid());
```

**`lib/scores.ts`** — firmas resultantes:

```ts
export interface ScoreEntry {
  name: string;
  score: number;
  createdAt: string; // ISO
  userId: string | null; // null = invitado o puntuación histórica
}

export async function saveScore(
  client: SupabaseClient,
  gameId: string,
  name: string,
  score: number,
  userId: string | null,
): Promise<void>;
```

`getTopScores` mantiene su firma y solo añade `user_id` al `select` y al mapeo.

---

## Implementation plan

1. **Migración**: añadir `user_id`, índice y políticas RLS a `scores`.
   Verificación: `list_tables` muestra la columna; un insert anónimo funciona y un insert con un `user_id` ajeno es rechazado por RLS.

2. **`lib/scores.ts`**: añadir el parámetro `userId` a `saveScore` y el campo `userId` a `ScoreEntry`/`getTopScores`.
   Verificación: `npm run build` señala los llamadores que faltan por actualizar (TypeScript estricto).

3. **`components/game-player.tsx`**: pasar `sessionUser?.id ?? null` a `saveScore`; cuando hay sesión, el campo de nombre pasa a solo lectura con el `username` del perfil.
   Verificación: guardar un score con sesión (el nombre no se puede editar y la fila queda con `user_id`) y otro sin sesión (input editable, `user_id = null`).

4. **Indicador de cuenta en los leaderboards** de `/juegos/[id]` y `/salon-de-la-fama`.
   Verificación: en una tabla con ambos tipos de fila, solo las de cuenta muestran el distintivo.

5. **Verificación final**: `npm run lint` y `npm run build` sin errores; partida completa guardando score con y sin sesión, y ambos leaderboards mostrándolos correctamente.

---

## Acceptance criteria

- [x] La tabla `scores` tiene la columna `user_id uuid` con FK a `auth.users(id)` y RLS activo.
- [x] Guardar una puntuación con sesión activa crea una fila con `user_id` igual al id del usuario y `name` igual a su `username`.
- [x] Con sesión activa, el campo de nombre al guardar puntuación es de solo lectura y muestra el `username` del perfil.
- [x] Guardar una puntuación sin sesión sigue funcionando: campo editable y fila con `user_id = null`.
- [x] Un cliente no puede insertar una puntuación con un `user_id` distinto al suyo (RLS lo rechaza).
- [x] Las puntuaciones existentes antes de esta spec siguen visibles en los leaderboards, con `user_id = null`.
- [x] `/juegos/[id]` y `/salon-de-la-fama` muestran un distintivo solo en las filas con `user_id` no nulo.
- [x] `ScoreEntry` incluye `userId: string | null` y ningún llamador de `saveScore`/`getTopScores` queda sin actualizar.
- [x] Ningún `engine.ts` de los juegos se modifica.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisions

- **Sí: `user_id` nullable** en vez de una tabla separada para scores de cuenta — mantiene una sola consulta por leaderboard y no rompe las filas históricas ni el modo invitado.
- **Sí: conservar la columna `name` aunque haya `user_id`** — es un snapshot del nombre en el momento de la puntuación; si el usuario cambia su `username` después, el leaderboard histórico no se reescribe solo, y las filas de invitado siguen necesitando un nombre.
- **Sí: nombre de solo lectura cuando hay sesión** — si la puntuación se atribuye a una cuenta, permitir escribir un nombre arbitrario haría el vínculo engañoso.
- **Sí: RLS con `insert` restringido a `auth.uid()`** — sin ella, cualquiera con la clave pública podría insertar puntuaciones a nombre de otra cuenta.
- **No: migrar puntuaciones antiguas a cuentas** — no hay forma fiable de saber quién las hizo; adivinar por coincidencia de nombre atribuiría puntuaciones equivocadas.
- **No: exigir sesión para guardar puntuación** — el modo invitado se mantiene por decisión explícita en SPEC 16.
- **No: deduplicar entradas por usuario** — es una decisión de producto sobre cómo se ve el ranking, no parte de vincular la identidad.

---

## Risks

| Riesgo                                                                               | Mitigación                                                                                                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Activar RLS en `scores` rompe las lecturas actuales si falta la política de `select` | La migración crea la política de lectura pública en el mismo paso en que activa RLS; verificar los dos leaderboards inmediatamente después. |
| Un usuario cambia su `username` y el leaderboard queda con el nombre viejo           | Es el comportamiento elegido a propósito (`name` es un snapshot); queda documentado en Decisions.                                           |
| Llamadores de `saveScore` sin actualizar tras cambiar la firma                       | TypeScript en modo estricto falla el build; el paso 2 del plan usa justamente eso como verificación.                                        |
