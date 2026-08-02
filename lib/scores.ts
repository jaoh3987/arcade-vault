import type { SupabaseClient } from "@supabase/supabase-js";
/** Fila de la tabla `scores`, tal como se muestra en los leaderboards. */
export interface ScoreEntry {
  name: string;
  score: number;
  createdAt: string; // ISO
  userId: string | null; // null = invitado o puntuación histórica
}
/** Inserta una puntuación para un juego en la tabla `scores`, vinculada a una cuenta si `userId` no es null. */
export async function saveScore(
  client: SupabaseClient,
  gameId: string,
  name: string,
  score: number,
  userId: string | null,
): Promise<void> {
  const { error } = await client
    .from("scores")
    .insert({ game_id: gameId, name, score, user_id: userId });
  if (error) throw error;
}
/** Trae el top N de puntuaciones de un juego, ordenadas por score descendente. */
/** Formatea una fecha ISO como dd/mm/aaaa. */
export function formatScoreDate(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}
export async function getTopScores(
  client: SupabaseClient,
  gameId: string,
  limit: number,
): Promise<ScoreEntry[]> {
  const { data, error } = await client
    .from("scores")
    .select("name, score, created_at, user_id")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    name: row.name,
    score: row.score,
    createdAt: row.created_at,
    userId: row.user_id,
  }));
}
