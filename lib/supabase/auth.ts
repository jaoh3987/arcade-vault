"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
/** Usuario con sesión activa, combinando `auth.users` con `profiles`. */
export interface SessionUser {
  id: string;
  email: string;
  username: string;
  /** `false` para cuentas OAuth que aún no pasaron por `/completar-perfil`. */
  usernameConfirmed: boolean;
}
async function toSessionUser(
  supabase: ReturnType<typeof createClient>,
  authUser: User,
): Promise<SessionUser> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, username_confirmed")
    .eq("user_id", authUser.id)
    .single();
  return {
    id: authUser.id,
    email: authUser.email ?? "",
    username: profile?.username ?? "",
    usernameConfirmed: profile?.username_confirmed ?? true,
  };
}
/**
 * Expone el usuario autenticado (con su `username` de `profiles`) y se
 * mantiene sincronizado vía `onAuthStateChange`. Reemplaza a `useAvUser`.
 */
export function useSessionUser(): SessionUser | null {
  const [user, setUser] = useState<SessionUser | null>(null);
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    supabase.auth.getUser().then(({ data: { user: authUser } }) => {
      if (!active) return;
      if (authUser) {
        toSessionUser(supabase, authUser).then((sessionUser) => {
          if (active) setUser(sessionUser);
        });
      } else {
        setUser(null);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        toSessionUser(supabase, session.user).then((sessionUser) => {
          if (active) setUser(sessionUser);
        });
      } else {
        setUser(null);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  return user;
}
