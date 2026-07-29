"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import type { GameAction } from "@/components/games/gamepad/actions";
import {
  createArkanoidEngine,
  type ArkanoidCallbacks,
  type ArkanoidHandle,
} from "./engine";
/** Controles que `GamePlayer` usa para pausar/reanudar, forzar fin y reiniciar la partida. */
export interface ArkanoidCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  pressAction(action: GameAction, pressed: boolean): void;
}
// Aspecto fijo del canvas (equivalente al 800x600 del original), responsive al contenedor.
const ASPECT_W = 4;
const ASPECT_H = 3;
/** Canvas real de Bloque Buster, responsive con aspecto fijo 4:3, sin HUD propio. */
export default function BloqueBusterCanvas({
  ref,
  callbacks,
}: {
  ref: React.Ref<ArkanoidCanvasHandle>;
  callbacks: ArkanoidCallbacks;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ArkanoidHandle | null>(null);
  // Ref para poder llamar siempre a la versión más reciente de `callbacks` sin
  // tener que reiniciar el motor (y la partida en curso) si su identidad cambia.
  const callbacksRef = useRef(callbacks);
  useEffect(() => {
    callbacksRef.current = callbacks;
  });
  useImperativeHandle(
    ref,
    () => ({
      setPaused: (paused) => engineRef.current?.setPaused(paused),
      forceGameOver: () => engineRef.current?.forceGameOver(),
      restart: () => engineRef.current?.restart(),
      pressAction: (action, pressed) =>
        engineRef.current?.pressAction(action, pressed),
    }),
    [],
  );
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    function sizeFromWidth(width: number) {
      const w = Math.max(1, Math.round(width));
      const h = Math.round((w * ASPECT_H) / ASPECT_W);
      return { w, h };
    }
    // Backing store en píxeles físicos (tope DPR 2), tamaño CSS sin cambios:
    // así el canvas se ve nítido en pantallas de alta densidad.
    const layout = (cssW: number, cssH: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    };
    const { w, h } = sizeFromWidth(container.clientWidth);
    layout(w, h);
    const stableCallbacks: ArkanoidCallbacks = {
      onScoreChange: (score) => callbacksRef.current.onScoreChange(score),
      onLivesChange: (lives) => callbacksRef.current.onLivesChange(lives),
      onLevelChange: (level) => callbacksRef.current.onLevelChange(level),
      onPauseChange: (paused) => callbacksRef.current.onPauseChange(paused),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    };
    const engine = createArkanoidEngine(canvas, stableCallbacks);
    engineRef.current = engine;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { w: cssW, h: cssH } = sizeFromWidth(entry.contentRect.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.round(cssW * dpr);
      const nh = Math.round(cssH * dpr);
      if (nw === canvas.width && nh === canvas.height) return;
      layout(cssW, cssH);
      engine.resize(nw, nh);
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);
  return (
    <div ref={containerRef} style={{ position: "absolute", inset: 0 }}>
      <canvas ref={canvasRef} style={{ display: "block" }} />
    </div>
  );
}
