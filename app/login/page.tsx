"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [sending, setSending] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setUnverified(false);
    setResent(false);
    setSending(true);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: pass,
    });
    setSending(false);
    if (signInError) {
      if (signInError.code === "email_not_confirmed") {
        setUnverified(true);
        setError("Debes confirmar tu correo antes de iniciar sesión.");
      } else {
        setError("Correo o contraseña incorrectos.");
      }
      return;
    }
    router.push("/biblioteca");
  };
  const resendVerification = async () => {
    setResending(true);
    const supabase = createClient();
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email,
    });
    setResending(false);
    if (!resendError) setResent(true);
  };
  const playAsGuest = () => {
    router.push("/biblioteca");
  };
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
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>
        <form onSubmit={submit}>
          <div className="field">
            <label>Correo electrónico</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@vault.gg"
            />
          </div>
          <div className="field">
            <label>Contraseña</label>
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <div style={{ textAlign: "right", marginTop: -4, marginBottom: 8 }}>
            <Link
              href="/login/recuperar"
              className="mono"
              style={{ fontSize: 11, color: "var(--ink-faint)" }}
            >
              ¿OLVIDASTE TU CONTRASEÑA?
            </Link>
          </div>
          <button
            className="btn lg"
            type="submit"
            style={{ width: "100%", marginTop: 8 }}
            disabled={sending}
          >
            {sending ? "ENTRANDO…" : "ENTRAR AL VAULT"}
          </button>
          {error && (
            <div
              className="mono"
              style={{ color: "var(--magenta)", fontSize: 12, marginTop: 12 }}
            >
              [FAIL] {error}
            </div>
          )}
          {unverified && (
            <button
              className="btn ghost"
              type="button"
              style={{ width: "100%", marginTop: 10 }}
              onClick={resendVerification}
              disabled={resending || resent}
            >
              {resent
                ? "CORREO REENVIADO"
                : resending
                  ? "REENVIANDO…"
                  : "REENVIAR CORREO DE VERIFICACIÓN"}
            </button>
          )}
        </form>
        <button
          className="btn ghost"
          style={{ width: "100%", marginTop: 10 }}
          onClick={playAsGuest}
        >
          JUGAR COMO INVITADO
        </button>
        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <button className="btn ghost" type="button">
            ◆ GOOGLE
          </button>
          <button className="btn ghost" type="button">
            ▣ GITHUB
          </button>
        </div>
        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          ¿NO TIENES CUENTA? <Link href="/registro">CREAR CUENTA</Link>
        </div>
      </div>
    </div>
  );
}
