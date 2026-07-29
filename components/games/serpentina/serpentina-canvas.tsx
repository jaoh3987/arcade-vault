"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import type { GameAction } from "@/components/games/gamepad/actions";
import {
  createSnakeEngine,
  type SnakeCallbacks,
  type SnakeHandle,
} from "./engine";
/** Controles que `GamePlayer` usa para pausar/reanudar, forzar fin y reiniciar la partida. */
export interface SnakeCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  pressAction(action: GameAction, pressed: boolean): void;
}
// Aspecto fijo del tablero (equivalente al 630x630 del original). `.crt-screen` (el
// marco compartido por todos los juegos) es 4:3, así que el tablero se letterboxea
// centrado dentro del espacio disponible en vez de estirarse a un rectángulo.
const ASPECT_W = 1;
const ASPECT_H = 1;
/** Canvas real de Serpentina (SNAKE), responsive con aspecto fijo 1:1, sin HUD propio. */
export default function SerpentinaCanvas({
  ref,
  callbacks,
}: {
  ref: React.Ref<SnakeCanvasHandle>;
  callbacks: SnakeCallbacks;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SnakeHandle | null>(null);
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
    // Mayor cuadrado que cabe dentro del espacio disponible.
    const fitBoard = (availW: number, availH: number) => {
      let w = availW;
      let h = (w * ASPECT_H) / ASPECT_W;
      if (h > availH) {
        h = availH;
        w = (h * ASPECT_W) / ASPECT_H;
      }
      return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
    };
    // Backing store en píxeles físicos (tope DPR 2), tamaño CSS sin cambios:
    // así el tablero y la rejilla se ven nítidos en pantallas de alta densidad.
    const layout = (availW: number, availH: number) => {
      const { w, h } = fitBoard(availW, availH);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      return { w: canvas.width, h: canvas.height };
    };
    layout(container.clientWidth, container.clientHeight);
    const stableCallbacks: SnakeCallbacks = {
      onScoreChange: (score) => callbacksRef.current.onScoreChange(score),
      onLivesChange: (lives) => callbacksRef.current.onLivesChange(lives),
      onLevelChange: (level) => callbacksRef.current.onLevelChange(level),
      onPauseChange: (paused) => callbacksRef.current.onPauseChange(paused),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    };
    const engine = createSnakeEngine(canvas, stableCallbacks);
    engineRef.current = engine;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { w: cssW, h: cssH } = fitBoard(
        entry.contentRect.width,
        entry.contentRect.height,
      );
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.round(cssW * dpr);
      const nh = Math.round(cssH * dpr);
      if (nw === canvas.width && nh === canvas.height) return;
      layout(entry.contentRect.width, entry.contentRect.height);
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
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          border: "1px solid rgba(255, 255, 255, 0.15)",
        }}
      />
    </div>
  );
}
