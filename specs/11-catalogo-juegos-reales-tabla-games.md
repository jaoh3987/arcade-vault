# SPEC 11 — Catálogo real de juegos + tabla `games` en Supabase

> **Estado:** Implementado
> **Depende de:** [05-supabase-conexion-base](./05-supabase-conexion-base.md), [06-asteroids-jugable](./06-asteroids-jugable.md), [07-leaderboard-global-tabla-juegos](./07-leaderboard-global-tabla-juegos.md) (recorta y protege la tabla `scores` ya existente)
> **Fecha:** 2026-07-26
> **Objetivo:** Dejar en el catálogo (`GAMES` de `lib/data.ts`) solo los 4 juegos con motor real, y crear en Supabase una tabla `games` que registre ese catálogo y a la que `scores` quede referenciada por clave foránea, de modo que los juegos nuevos se den de alta ahí al implementarse.

## Alcance

**Incluye:**

- **Recorte del catálogo (`lib/data.ts`).** Se eliminan de `GAMES` las 4 entradas sin motor real: `gloton`, `invasores`, `ranaria`, `duelo-pixel`. Quedan 4 juegos, los mismos que hoy tienen flag `isX` en `components/game-player.tsx`: `asteroides`, `caida`, `bloque-buster`, `serpentina`.
- **Eliminación de código muerto en `lib/data.ts`.** `seededScores` y la constante `PLAYERS` no se importan en ningún archivo vivo desde la spec 07 (solo en specs históricas y en `references/resources/templates/*.jsx`). Se eliminan. `ScoreRow` y `GameCategory` se conservan (`ScoreRow` lo sigue usando `app/salon-de-la-fama/page.tsx`).
- **`CATS` derivada de `GAMES`, no hardcodeada.** Hoy incluye `"VERSUS"`, categoría que tras el recorte queda sin ningún juego (`duelo-pixel` era el único). Se calcula como `["TODOS", ...new Set(GAMES.map((g) => g.cat))]` para que nunca vuelva a quedar un chip de categoría vacío. El tipo `GameCategory` conserva sus 4 valores (incluido `"VERSUS"`) porque los juegos retirados pueden volver.
- **Limpieza consecuente en `components/game-player.tsx`.** El `useEffect` de puntaje autoincremental mock existe hoy para los juegos que no tienen flag `isX`; con solo 4 juegos en el catálogo (los 4 que tienen flag), su cuerpo queda inalcanzable. Se elimina ese `useEffect` y el estado que solo él usaba. La rama `else` del ternario de render (`<div className="game-arena">` decorativo) **se conserva** como fallback, sin lógica de puntaje detrás.
- **Tabla `games` en Supabase, vía migración `create_games_table`.** Registro espejo del catálogo: `id`, `title`, `cat`, `playable`, `spec`, `created_at`. RLS con `select` público y **sin** políticas de `insert`/`update`/`delete` — el catálogo solo cambia vía migración, nunca desde el cliente. Se puebla con las 4 filas actuales.
- **Foreign key `scores.game_id → games.id`.** Antes de crearla, la migración limpia cualquier fila de `scores` cuyo `game_id` no exista en `games` (verificado hoy: 0 filas afectadas — las 9 existentes son de los 4 juegos que se quedan). Añade también un índice `(game_id, score desc)` que de paso acelera `getTopScores`.
- **Script de verificación `scripts/check-games.mjs` + `npm run check:games`.** Compara en solo lectura `GAMES` (código) contra `select id, title, cat from games` (Supabase, con la publishable key). Sale con código 1 y un diff legible si hay filas de más, de menos, o `title`/`cat` distintos entre ambos. Sin credenciales configuradas, avisa y sale con 0 (no rompe entornos sin `.env.local`).
- **Documentación.** `references/implemented-games.md`: la sección "Pendientes (mock, sin motor jugable)" se reemplaza por "Juegos retirados del catálogo (assets CSS conservados)", que remite al apéndice de esta spec. `CLAUDE.md` (sección Architecture): se añade que dar de alta un juego nuevo requiere 3 pasos — entrada en `GAMES`, fila en `games` vía migración, clase `.cover-*` en `globals.css` — verificables con `npm run check:games`.

**Fuera de alcance (para futuros specs):**

- Que la app lea el catálogo desde Supabase en vez de `lib/data.ts`. El código sigue siendo la fuente de verdad; `games` es un registro espejo para la FK y para consultas SQL, no un reemplazo de `GAMES`.
- Eliminar las clases `.cover-glot`, `.cover-invaders`, `.cover-rana`, `.cover-duelo` de `app/globals.css` — se conservan para cuando esos juegos se implementen.
- Conectar `game.best` al `MAX(score)` real de `scores` — sigue siendo el número mock de `lib/data.ts`, pendiente arrastrado desde la spec 06.
- Implementar cualquiera de los 4 juegos retirados (Glotón, Invasores, Ranaria, Duelo Pixel) — cada uno necesita su propio spec vía `/spec-juego`.
- Auth real, anti-cheat o rate limiting sobre `scores` más allá de la nueva FK.
- Redirecciones o páginas "juego no disponible" para las rutas retiradas — `notFound()` (404) ya es el comportamiento correcto y no requiere cambios.
- Migrar puntuaciones huérfanas — no existen en este entorno (verificado por SQL antes de escribir esta spec).

## Modelo de datos

```sql
-- Tabla nueva: registro espejo del catálogo de juegos.
create table public.games (
  id         text primary key,                 -- mismo slug que Game.id en lib/data.ts
  title      text not null,                    -- mismo valor que Game.title
  cat        text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  playable   boolean not null default true,    -- true para los 4 juegos actuales
  spec       text,                             -- ruta relativa a la spec que lo implementó
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;

create policy games_public_select on public.games
  for select to anon, authenticated using (true);
-- Sin políticas de insert/update/delete: de alta o baja solo vía migración con service role.
```

```sql
-- Modificación sobre la tabla existente `scores` (spec 06/07):
-- limpieza de huérfanos (0 filas hoy) + FK + índice de soporte.
delete from public.scores
  where game_id not in (select id from public.games);

alter table public.scores
  add constraint scores_game_id_fkey
  foreign key (game_id) references public.games (id) on delete cascade;

create index scores_game_id_score_idx on public.scores (game_id, score desc);
```

```ts
// lib/data.ts — cambios de tipos/const, sin romper la forma de Game
export const CATS: ("TODOS" | GameCategory)[] = [
  "TODOS",
  ...new Set(GAMES.map((g) => g.cat)),
];
// seededScores y PLAYERS: eliminados (código muerto desde spec 07)
// GameCategory y ScoreRow: sin cambios
```

## Plan de implementación

1. **Confirmar el estado de `scores` antes de tocar nada.** Ejecutar `select game_id, count(*) from public.scores group by game_id` vía MCP de Supabase. Si aparece algún `game_id` fuera de `{asteroides, caida, bloque-buster, serpentina}`, decidir con el usuario si se borra o se conserva antes de aplicar la migración (hoy no hay ninguno, pero es la comprobación que hace segura la migración en cualquier entorno).
2. **Migración `create_games_table`.** Aplicar el SQL de la sección "Modelo de datos" completo (tabla, RLS, policy, seed de 4 filas, limpieza de huérfanos, FK, índice) como una única migración con `mcp__supabase__apply_migration`. El sistema sigue funcional: nada en el código consulta `games` todavía, así que no hay riesgo de romper rutas.
3. **Recortar `lib/data.ts`.** Eliminar las 4 entradas de `GAMES` (`gloton`, `invasores`, `ranaria`, `duelo-pixel`), eliminar `seededScores` y `PLAYERS`, y cambiar `CATS` a la forma derivada. `ScoreRow` y `GameCategory` quedan intactos. El catálogo pasa a tener 4 juegos, todos jugables.
4. **Limpiar `components/game-player.tsx`.** Eliminar el `useEffect` de puntaje mock (ya inalcanzable) y cualquier estado que solo él escribiera. Verificar que el ternario de render conserva su rama `else` con la arena decorativa (para el próximo juego que se registre).
5. **Script `scripts/check-games.mjs` + entrada en `package.json`.** Node script standalone (usa `@supabase/supabase-js` ya en dependencias) que lee `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` de `.env.local`, si faltan imprime aviso y sale 0; si están, hace `select id, title, cat from games`, lo compara contra `GAMES` importado (vía `tsx` o compilando a JS simple) y reporta diffs de altas/bajas/discrepancias, saliendo 1 si hay alguna. Añadir `"check:games": "node scripts/check-games.mjs"` a `package.json`.
6. **Documentación.** Reescribir la sección "Pendientes" de `references/implemented-games.md` como "Juegos retirados del catálogo", apuntando al apéndice de esta spec. Añadir el párrafo de 3 pasos para altas de juego en `CLAUDE.md` (Architecture).
7. **Verificación final.** `npm run lint`, `npm run build` y `npm run check:games` sin errores, más la prueba manual descrita en Criterios de aceptación (navegar rutas retiradas, confirmar 404; confirmar FK rechazando inserts arbitrarios; guardar una puntuación real en cada uno de los 4 juegos).

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] `/biblioteca` muestra exactamente 4 juegos; los chips de categoría visibles son TODOS / SHOOTER / PUZZLE / ARCADE (sin VERSUS, sin categorías vacías).
- [ ] `/juegos/gloton`, `/juegos/invasores`, `/juegos/ranaria`, `/juegos/duelo-pixel` y sus rutas `/jugar` devuelven 404.
- [ ] `/salon-de-la-fama` tiene 4 pestañas (una por juego restante) y ninguna referencia un juego eliminado.
- [ ] El landing (`/`) no muestra ningún juego eliminado en su rail de tarjetas.
- [ ] `select * from games` en Supabase devuelve exactamente 4 filas, todas con `playable = true` y su `spec` apuntando al archivo correcto.
- [ ] Un `insert into scores (game_id, name, score) values ('gloton', 'X', 100)` falla por violación de la foreign key `scores_game_id_fkey`.
- [ ] Terminar una partida y pulsar "GUARDAR PUNTUACIÓN" sigue funcionando sin errores en los 4 juegos jugables (inserta en `scores` con normalidad).
- [ ] `npm run check:games` reporta coincidencia entre `GAMES` y la tabla `games`; si se borra o edita una fila de `games` a mano, el comando falla con código de salida 1 y un mensaje que identifica la discrepancia.
- [ ] `grep -rn "seededScores\|gloton\|invasores\|ranaria\|duelo-pixel" app/ components/ lib/` no devuelve resultados (fuera del apéndice de esta spec, que vive en `specs/`).
- [ ] Las clases `.cover-glot`, `.cover-invaders`, `.cover-rana`, `.cover-duelo` siguen presentes en `app/globals.css`, sin usarse.

## Decisiones tomadas y descartadas

- **El código sigue siendo la fuente de verdad del catálogo; `games` es un registro espejo, no un reemplazo.** Se descartó migrar la lectura de `GAMES` a una consulta a Supabase (opción que habría convertido `/biblioteca` y el landing en dependientes de una llamada de red para renderizar la UI base, y habría requerido revisar el único `Client Component` que hoy filtra sobre un array estático). El motivo real de pedir la tabla —tener un registro en BD contra el que referenciar `scores`— no requiere que la UI lea de ahí.
- **Los 4 juegos mock se eliminan del catálogo, no se marcan como "próximamente".** Confirmado por el usuario: refleja mejor el estado real de la plataforma que mostrar tarjetas jugables que no lo son. Sus assets CSS (`cover-*`) y su copy se conservan en el apéndice de esta spec para poder restaurarlos por copy-paste el día que se implementen.
- **La migración limpia huérfanos de `scores` antes de crear la FK, aunque hoy no haya ninguno.** Verificado por SQL (`serpentina` 3, `asteroides` 2, `bloque-buster` 2, `caida` 2 filas — cero huérfanos). Se mantiene el `DELETE` en la migración para que sea correcta y reproducible en cualquier entorno donde sí existan filas de juegos ya retirados.
- **Esquema mínimo para `games`** (`id`, `title`, `cat`, `playable`, `spec`, `created_at`), sin duplicar lo visual (`cover`, `color`, `short`, `long`, `best`, `plays`). Se descartó espejar el tipo `Game` completo: esos campos se editan junto al CSS/copy en código, y duplicarlos en BD solo crearía una tercera fuente que sincronizar sin aportar nada a la FK ni a las consultas SQL que motivan la tabla.
- **`CATS` se deriva de `GAMES` en vez de mantenerse hardcodeada.** Motivo directo: tras el recorte, `"VERSUS"` quedaría como categoría fantasma (ya le pasó a `duelo-pixel`, el único juego de esa categoría). Derivarla evita que vuelva a pasar si en el futuro se retira o añade cualquier otra categoría.
- **`on delete cascade` en la FK `scores.game_id → games.id`.** Si un juego se retira del catálogo en el futuro, sus puntuaciones se retiran con él en vez de quedar huérfanas (que es justo el problema que esta spec soluciona). Se documenta como riesgo explícito más abajo.
- **Sin políticas de `insert`/`update`/`delete` en `games`.** El catálogo lo gestiona quien tiene acceso a migraciones (vía spec + `/spec-impl`), no el cliente. Evita que cualquier usuario anónimo pueda registrar un "juego" falso y luego insertar puntuaciones contra él.
- **`npm run check:games` como script de verificación, no como test automatizado en CI.** El repo no tiene test runner configurado (ver CLAUDE.md); se añade como comando manual/documentado en vez de introducir infraestructura de testing nueva fuera del alcance de esta spec.

## Riesgos identificados

- **La FK convierte el alta de un juego nuevo en dos pasos acoplados** (entrada en `GAMES` + fila en `games` vía migración): si se olvida el segundo, el guardado de puntuaciones de ese juego falla en runtime (violación de FK), no en `npm run build`. Mitigación: `npm run check:games` detecta la discrepancia, y queda como criterio de aceptación explícito.
- **`on delete cascade` borra puntuaciones reales si se retira un juego de `games` en el futuro.** Es el comportamiento deseado (evita huérfanos), pero es destructivo y debe quedar documentado para que nadie lo dispare por accidente en producción sin saber que arrastra datos.
- **Los títulos de `games` duplican strings que hoy están cambiando en `lib/data.ts`** (el árbol de trabajo tiene sin commitear el renombrado `BLOQUE BUSTER → ARKANOID`, `CAÍDA → TETRIX`, `SERPENTINA → SNAKE`). La migración debe sembrar `games` con los títulos **nuevos** para no crear una discrepancia el mismo día que se aplica. `npm run check:games` compara `title`, no solo `id`, precisamente para detectar esta clase de desincronización a futuro.
- **La migración incluye un `DELETE` sobre `scores` condicionado a un `NOT IN` contra `games`.** En este proyecto se verificó que afecta a 0 filas antes de escribir esta spec, pero si se reaplica la lógica en otro entorno con datos distintos, podría borrar puntuaciones reales de un juego que el operador todavía no dio de alta en `games`. Mitigación: el paso 1 del plan de implementación exige repetir esa verificación por SQL inmediatamente antes de aplicar la migración.
- **Cambios sin commitear en el árbol de trabajo** (`lib/data.ts`, `components/game-player.tsx`, `CLAUDE.md`) tocan archivos que esta spec también modifica. Mitigación: al implementar, revisar `git status`/`git diff` primero y decidir si se commitean por separado antes de aplicar los cambios de esta spec, para no mezclar en un mismo commit un renombrado de títulos con el recorte de catálogo.

## Apéndice — juegos retirados del catálogo (para restaurar)

Estas 4 entradas se eliminan de `GAMES` en `lib/data.ts` por esta spec. Se conservan aquí verbatim (tal como estaban antes del recorte) para poder restaurarlas por copy-paste cuando se implemente cada uno vía `/spec-juego`.

```ts
{
  id: "gloton",
  title: "GLOTÓN",
  short: "Devora puntos y escapa de los fantasmas.",
  long: "Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.",
  cat: "ARCADE",
  cover: "cover-glot",
  color: "yellow",
  best: 96400,
  plays: "27.2K",
},
{
  id: "invasores",
  title: "INVASORES",
  short: "Defiende el planeta de filas alienígenas.",
  long: "Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.",
  cat: "SHOOTER",
  cover: "cover-invaders",
  color: "green",
  best: 54190,
  plays: "18.0K",
},
{
  id: "ranaria",
  title: "RANARIA",
  short: "Cruza la autopista de pixeles.",
  long: "Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.",
  cat: "ARCADE",
  cover: "cover-rana",
  color: "green",
  best: 18900,
  plays: "6.4K",
},
{
  id: "duelo-pixel",
  title: "DUELO PIXEL",
  short: "Dos paletas. Una pelota. Reflejos máximos.",
  long: "El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.",
  cat: "VERSUS",
  cover: "cover-duelo",
  color: "cyan",
  best: 24,
  plays: "4.2K",
},
```

Sus clases CSS (`cover-glot`, `cover-invaders`, `cover-rana`, `cover-duelo`) permanecen en `app/globals.css` sin usarse, listas para reactivarse al restaurar la entrada correspondiente.
