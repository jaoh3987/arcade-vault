"use client";

import { useSyncExternalStore } from "react";

export interface StoredUser {
  name: string;
}

const CHANGE_EVENT = "av_user-change";

function readAvUser(): StoredUser | null {
  try {
    return JSON.parse(localStorage.getItem("av_user") || "null");
  } catch {
    return null;
  }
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
