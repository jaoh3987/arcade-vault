"use client";
import { useEffect, useRef, useState } from "react";
import { SKIN_IDS, SKIN_LABELS, type SkinId } from "@/lib/skins";
/**
 * Selector compacto de la skin visual del juego actual (clásico / neón /
 * retro). Es un listbox propio (no un `<select>` nativo): Chromium en
 * Windows ignora el fondo oscuro de `<option>` en el popup nativo y siempre
 * lo pinta blanco, así que un menú propio es la única forma de garantizar
 * legibilidad en esta app dark-only. Puramente controlado: no lee ni escribe
 * `localStorage` — quien lo monta (`GamePlayer`) decide de dónde viene
 * `value` y qué hacer con `onChange` (normalmente `setGameSkin`).
 */
export default function SkinPicker({
  value,
  onChange,
}: {
  value: SkinId;
  onChange: (skin: SkinId) => void;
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
    <div className={`skin-picker ${value}`} ref={rootRef}>
      <span className="skin-picker-label">SKIN</span>
      <button
        type="button"
        className="skin-picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {SKIN_LABELS[value]}
        <span className="skin-picker-caret" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <ul
          className="skin-picker-menu"
          role="listbox"
          aria-label="Skin del juego"
        >
          {SKIN_IDS.map((id) => (
            <li
              key={id}
              role="option"
              aria-selected={id === value}
              className={`skin-picker-option ${id}${id === value ? " active" : ""}`}
              onClick={() => {
                onChange(id);
                setOpen(false);
              }}
            >
              {SKIN_LABELS[id]}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
