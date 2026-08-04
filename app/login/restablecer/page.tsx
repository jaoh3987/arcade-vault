"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getPasswordError } from "@/lib/validation";
export default function RestablecerContrasena() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [pass, setPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    // Supabase deja una sesión de recuperación al llegar desde el enlace del
    // correo (evento PASSWORD_RECOVERY); hasta que no llega, el formulario
    // permanece deshabilitado para no intentar `updateUser` sin sesión.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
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
    const { error: updateError } = await supabase.auth.updateUser({
      password: pass,
    });
    setSending(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setDone(true);
  };
  if (done) {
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
              <div className="line success">
                &gt; CONTRASEÑA ACTUALIZADA.
                <span className="caret">_</span>
              </div>
              <div style={{ marginTop: 18 }}>
                <button
                  className="btn ghost"
                  onClick={() => router.push("/login")}
                >
                  INICIAR SESIÓN
                </button>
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
            NUEVA CONTRASEÑA
          </div>
        </div>
        {ready ? (
          <form onSubmit={submit}>
            <div className="field">
              <label>Nueva contraseña</label>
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
              {sending ? "GUARDANDO…" : "GUARDAR CONTRASEÑA"}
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
        ) : (
          <div
            className="mono"
            style={{
              color: "var(--ink-faint)",
              fontSize: 12,
              textAlign: "center",
            }}
          >
            Verificando enlace de recuperación…
          </div>
        )}
        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          <Link href="/login">VOLVER A INICIAR SESIÓN</Link>
        </div>
      </div>
    </div>
  );
}
