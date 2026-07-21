"use client";

import { useSyncExternalStore } from "react";

export interface StoredUser {
  name: string;
}

const CHANGE_EVENT = "av_user-change";

// useSyncExternalStore requires a stable reference when the underlying data
// hasn't changed, or it re-renders forever. Cache by the raw string so we
// only parse (and return a new object) when localStorage actually changes.
let cachedRaw: string | null = null;
let cachedUser: StoredUser | null = null;

function readAvUser(): StoredUser | null {
  const raw = localStorage.getItem("av_user");
  if (raw === cachedRaw) return cachedUser;
  cachedRaw = raw;
  try {
    cachedUser = raw ? JSON.parse(raw) : null;
  } catch {
    cachedUser = null;
  }
  return cachedUser;
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function getServerSnapshot(): StoredUser | null {
  return null;
}

export function useAvUser(): StoredUser | null {
  return useSyncExternalStore(subscribe, readAvUser, getServerSnapshot);
}

export function setAvUser(user: StoredUser | null) {
  if (user) {
    localStorage.setItem("av_user", JSON.stringify(user));
  } else {
    localStorage.removeItem("av_user");
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
