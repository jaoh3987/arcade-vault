"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
/** Traduce el error de colisión de `username` único a un mensaje en español. */
function translateProfileError(message: string): string {
  if (/duplicate key value|already exists/i.test(message)) {
    return "Ese nombre de usuario ya está en uso. Elige otro.";
  }
  return message;
}
/**
 * Pantalla que fija el `username` una sola vez para cuentas OAuth nuevas
 * (Google/GitHub) cuyo `username` fue derivado automáticamente por el
 * trigger `handle_new_user`. El callback OAuth redirige aquí mientras
 * `profiles.username_confirmed` sea `false`.
 */
export default function CompletarPerfil() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, username_confirmed")
        .eq("user_id", user.id)
        .single();
      if (!active) return;
      if (!profile || profile.username_confirmed) {
        router.replace("/biblioteca");
        return;
      }
      setUsername(profile.username);
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, [router]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!username.trim()) {
      setError("El nombre de usuario es obligatorio.");
      return;
    }
    setSending(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login");
      return;
    }
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ username: username.trim(), username_confirmed: true })
      .eq("user_id", user.id);
    setSending(false);
    if (updateError) {
      setError(translateProfileError(updateError.message));
      return;
    }
    router.push("/biblioteca");
  };
  if (checking) return null;
  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            COMPLETAR PERFIL
          </div>
        </div>
        <p
          className="mono"
          style={{
            fontSize: 12,
            color: "var(--ink-faint)",
            marginBottom: 14,
          }}
        >
          Elige el nombre de usuario que verán los demás jugadores.
        </p>
        <form onSubmit={submit}>
          <div className="field">
            <label>Usuario</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="px_kai"
            />
          </div>
          <button
            className="btn lg"
            type="submit"
            style={{ width: "100%", marginTop: 8 }}
            disabled={sending}
          >
            {sending ? "GUARDANDO…" : "CONFIRMAR USUARIO"}
          </button>
          {error && (
            <div
              className="mono"
              style={{ color: "var(--magenta)", fontSize: 12, marginTop: 12 }}
            >
              [FAIL] {error}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
