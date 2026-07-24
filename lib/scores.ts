import type { SupabaseClient } from "@supabase/supabase-js";
/** Fila de la tabla `scores`, tal como se muestra en los leaderboards. */
export interface ScoreEntry {
  name: string;
  score: number;
  createdAt: string; // ISO
}
/** Inserta una puntuación anónima para un juego en la tabla `scores`. */
export async function saveScore(
  client: SupabaseClient,
  gameId: string,
  name: string,
  score: number,
): Promise<void> {
  const { error } = await client
    .from("scores")
    .insert({ game_id: gameId, name, score });
  if (error) throw error;
}
/** Trae el top N de puntuaciones de un juego, ordenadas por score descendente. */
export async function getTopScores(
  client: SupabaseClient,
  gameId: string,
  limit: number,
): Promise<ScoreEntry[]> {
  const { data, error } = await client
    .from("scores")
    .select("name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    name: row.name,
    score: row.score,
    createdAt: row.created_at,
  }));
}
