"use client";
import { useEffect, useRef, useState } from "react";
/**
 * Menú de cuenta del nav (escritorio): muestra el `username` con un caret y,
 * al abrirse, el email de la cuenta activa + la opción de cerrar sesión. Es
 * un listbox propio en vez de un `<select>`/popup nativo por el mismo motivo
 * que `SkinPicker`: Chromium en Windows ignora el fondo oscuro de los popups
 * nativos, y esta app es dark-only. Puramente controlado (prop-driven): no
 * conoce Supabase, solo recibe los datos y el callback de logout.
 */
export default function AccountMenu({
  username,
  email,
  onSignOut,
}: {
  username: string;
  email: string;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Cierra el menú al hacer click fuera o al presionar Escape.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  return (
    <div className="account-menu auth-btn" ref={rootRef}>
      <button
        type="button"
        className="btn ghost account-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {username}
        <span className="account-menu-caret" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className="account-menu-panel" role="menu" aria-label="Cuenta">
          <div className="account-menu-email">{email}</div>
          <button
            type="button"
            role="menuitem"
            className="account-menu-signout"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            CERRAR SESIÓN
          </button>
        </div>
      )}
    </div>
  );
}
