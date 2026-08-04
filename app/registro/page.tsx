"use client";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getPasswordError } from "@/lib/validation";
/** Proveedores OAuth soportados por los botones sociales. */
type OAuthProvider = "google" | "github";
/** Traduce errores comunes de `signUp` a mensajes en español para el usuario. */
function translateSignUpError(message: string): string {
  if (/duplicate key value|already registered|already exists/i.test(message)) {
    if (/username|profiles/i.test(message)) {
      return "Ese nombre de usuario ya está en uso. Elige otro.";
    }
    return "Ya existe una cuenta con ese correo electrónico.";
  }
  return message;
}
export default function Registro() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<OAuthProvider | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!username || !email || !pass) {
      setError("Todos los campos son obligatorios.");
      return;
    }
    if (pass !== confirmPass) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    const passwordError = getPasswordError(pass);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setSending(true);
    const supabase = createClient();
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { username },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    setSending(false);
    if (signUpError) {
      setError(translateSignUpError(signUpError.message));
      return;
    }
    setSent(true);
  };
  const signInWithOAuth = async (provider: OAuthProvider) => {
    setError(null);
    setOauthLoading(provider);
    const supabase = createClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (oauthError) {
      setOauthLoading(null);
      setError("No se pudo iniciar sesión con ese proveedor.");
    }
  };
  if (sent) {
    return (
      <div className="av-auth-wrap fade-in">
        <div className="auth-card">
          <div className="terminal-success">
            <div className="term-bar">
              <span className="dot r" />
              <span className="dot y" />
              <span className="dot g" />
              <span className="term-title">VAULT-OS // TERMINAL</span>
            </div>
            <div className="term-body">
              <div className="line">
                <span className="prompt">vault@arcade:~$</span> ./signup --user=
                {username}
              </div>
              <div className="line dim">[OK] Cuenta creada…</div>
              <div className="line dim">
                [OK] Enviando correo de verificación…
              </div>
              <div className="line success">
                &gt; REVISA TU CORREO PARA CONFIRMAR TU CUENTA.
                <span className="caret">_</span>
              </div>
              <div style={{ marginTop: 18 }}>
                <Link className="btn ghost" href="/login">
                  IR A INICIAR SESIÓN
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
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
            CREAR CUENTA
          </div>
        </div>
        <form onSubmit={submit}>
          <div className="field">
            <label>Usuario</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="px_kai"
            />
          </div>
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
          <div className="field">
            <label>Confirmar contraseña</label>
            <input
              type="password"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <button
            className="btn lg"
            type="submit"
            style={{ width: "100%", marginTop: 8 }}
            disabled={sending}
          >
            {sending ? "CREANDO…" : "CREAR CUENTA"}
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
        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <button
            className="btn ghost"
            type="button"
            onClick={() => signInWithOAuth("google")}
            disabled={oauthLoading !== null}
          >
            {oauthLoading === "google" ? "CONECTANDO…" : "◆ GOOGLE"}
          </button>
          <button
            className="btn ghost"
            type="button"
            onClick={() => signInWithOAuth("github")}
            disabled={oauthLoading !== null}
          >
            {oauthLoading === "github" ? "CONECTANDO…" : "▣ GITHUB"}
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
          ¿YA TIENES CUENTA? <Link href="/login">INICIA SESIÓN</Link>
        </div>
      </div>
    </div>
  );
}
