"use client";
import { useSyncExternalStore } from "react";
/**
 * Capa de plataforma para la preferencia de "skin" (paleta visual) de cada
 * juego. Sigue el mismo patrón de `lib/av-user.ts`: un solo evento custom
 * global, caché por string crudo para no romper `useSyncExternalStore`, y
 * `getServerSnapshot` siempre en el valor por defecto (el valor persistido
 * llega en el primer render de cliente vía el store, nunca remontando nada).
 *
 * La clave de `localStorage` es `av_skin:<gameId>` — una preferencia
 * independiente por juego, sin backend.
 */
export const SKIN_IDS = ["clasico", "neon", "retro"] as const;
export type SkinId = (typeof SKIN_IDS)[number];
export const DEFAULT_SKIN: SkinId = "clasico";
export const SKIN_LABELS: Record<SkinId, string> = {
  clasico: "CLÁSICO",
  neon: "NEÓN",
  retro: "RETRO",
};
const CHANGE_EVENT = "av_skin-change";
function storageKey(gameId: string) {
  return `av_skin:${gameId}`;
}
function isSkinId(value: string | null): value is SkinId {
  return !!value && (SKIN_IDS as readonly string[]).includes(value);
}
// Caché por gameId + valor crudo de localStorage, igual que `cachedRaw` en
// av-user.ts: solo se recalcula (y solo se devuelve una referencia nueva)
// cuando el string realmente cambió, evitando loops infinitos de render.
const cache = new Map<string, { raw: string | null; skin: SkinId }>();
function readSkin(gameId: string): SkinId {
  const raw = localStorage.getItem(storageKey(gameId));
  const cached = cache.get(gameId);
  if (cached && cached.raw === raw) return cached.skin;
  const skin = isSkinId(raw) ? raw : DEFAULT_SKIN;
  cache.set(gameId, { raw, skin });
  return skin;
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}
function getServerSnapshot(): SkinId {
  return DEFAULT_SKIN;
}
/** Lee (y suscribe a cambios de) la skin activa de `gameId`. */
export function useGameSkin(gameId: string): SkinId {
  return useSyncExternalStore(
    subscribe,
    () => readSkin(gameId),
    getServerSnapshot,
  );
}
/** Persiste la skin elegida para `gameId` y notifica a los suscriptores. */
export function setGameSkin(gameId: string, skin: SkinId) {
  localStorage.setItem(storageKey(gameId), skin);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
