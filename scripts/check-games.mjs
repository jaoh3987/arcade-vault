#!/usr/bin/env node
// Compara el catálogo en código (lib/data.ts, GAMES) contra el registro espejo
// en Supabase (tabla `games`). Solo lectura: no modifica ni el código ni la BD.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
function loadEnvLocal() {
  const path = join(rootDir, ".env.local");
  let contents;
  try {
    contents = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of contents.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}
/** Extrae {id, title, cat} de cada entrada del array GAMES en lib/data.ts sin transpilar TS. */
function readGamesFromCode() {
  const src = readFileSync(join(rootDir, "lib", "data.ts"), "utf8");
  const start = src.indexOf("export const GAMES");
  const arrayStart = src.indexOf("[", start);
  const arrayEnd = src.indexOf("];", arrayStart);
  if (start === -1 || arrayStart === -1 || arrayEnd === -1) {
    throw new Error("No se pudo localizar el array GAMES en lib/data.ts");
  }
  const arraySrc = src.slice(arrayStart, arrayEnd);
  const entries = [];
  for (const match of arraySrc.matchAll(/\{([^{}]*)\}/gs)) {
    const block = match[1];
    const id = block.match(/id:\s*"([^"]+)"/)?.[1];
    const title = block.match(/title:\s*"([^"]+)"/)?.[1];
    const cat = block.match(/cat:\s*"([^"]+)"/)?.[1];
    if (!id || !title || !cat) {
      throw new Error(`Entrada de GAMES incompleta: ${block.slice(0, 60)}...`);
    }
    entries.push({ id, title, cat });
  }
  return entries;
}
/** Devuelve el código de salida (0/1) en vez de llamar a process.exit(), para
 * dejar que Node cierre solo los sockets del cliente HTTP de Supabase — una
 * salida forzada mientras el fetch aún cierra su conexión puede disparar un
 * assertion crash de libuv en Windows. */
async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.warn(
      "⚠️  check:games — faltan NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (.env.local); se omite la verificación.",
    );
    return 0;
  }
  const codeGames = readGamesFromCode();
  const supabase = createClient(url, key);
  const { data: dbGames, error } = await supabase
    .from("games")
    .select("id, title, cat");
  if (error) {
    console.error(
      "❌ check:games — error consultando la tabla games:",
      error.message,
    );
    return 1;
  }
  const codeById = new Map(codeGames.map((g) => [g.id, g]));
  const dbById = new Map((dbGames ?? []).map((g) => [g.id, g]));
  const problems = [];
  for (const [id, game] of codeById) {
    const row = dbById.get(id);
    if (!row) {
      problems.push(
        `- "${id}" está en GAMES (lib/data.ts) pero no existe en la tabla games.`,
      );
      continue;
    }
    if (row.title !== game.title || row.cat !== game.cat) {
      problems.push(
        `- "${id}" no coincide: código={title:"${game.title}",cat:"${game.cat}"} vs BD={title:"${row.title}",cat:"${row.cat}"}`,
      );
    }
  }
  for (const id of dbById.keys()) {
    if (!codeById.has(id)) {
      problems.push(
        `- "${id}" está en la tabla games pero no existe en GAMES (lib/data.ts).`,
      );
    }
  }
  if (problems.length > 0) {
    console.error(
      "❌ check:games — el catálogo en código y la tabla games no coinciden:\n",
    );
    console.error(problems.join("\n"));
    return 1;
  }
  console.log(
    `✅ check:games — GAMES (lib/data.ts) y la tabla games coinciden (${codeGames.length} juegos).`,
  );
  return 0;
}
main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error("❌ check:games — error inesperado:", err.message);
    process.exitCode = 1;
  });
