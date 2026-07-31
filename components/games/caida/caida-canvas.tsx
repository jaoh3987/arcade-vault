"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import type { GameAction } from "@/components/games/gamepad/actions";
import {
  createTetrisEngine,
  type TetrisCallbacks,
  type TetrisHandle,
} from "./engine";
/** Controles que `GamePlayer` usa para pausar/reanudar, forzar fin y reiniciar la partida. */
export interface TetrisCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  pressAction(action: GameAction, pressed: boolean): void;
}
// Aspecto fijo del tablero (equivalente al 300x600 del original). `.crt-screen`
// (el marco compartido por todos los juegos) es 4:3, así que el tablero se
// letterboxea centrado dentro del espacio disponible en vez de estirarse.
const ASPECT_W = 1;
const ASPECT_H = 2;
// Tamaño del preview NEXT, relativo al ancho del tablero ya calculado.
const NEXT_RATIO = 0.32;
/** Canvas real de Tetris (CAÍDA): tablero + preview NEXT, responsive, sin HUD propio. */
export default function CaidaCanvas({
  ref,
  callbacks,
}: {
  ref: React.Ref<TetrisCanvasHandle>;
  callbacks: TetrisCallbacks;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const boardCanvasRef = useRef<HTMLCanvasElement>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<TetrisHandle | null>(null);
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
    const boardCanvas = boardCanvasRef.current;
    const nextCanvas = nextCanvasRef.current;
    if (!container || !boardCanvas || !nextCanvas) return;
    // Mayor rectángulo de aspecto 1:2 que cabe dentro del espacio disponible.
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
    // así el tablero y el preview se ven nítidos en pantallas de alta densidad.
    const layout = (availW: number, availH: number) => {
      const { w, h } = fitBoard(availW, availH);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      boardCanvas.width = Math.round(w * dpr);
      boardCanvas.height = Math.round(h * dpr);
      boardCanvas.style.width = `${w}px`;
      boardCanvas.style.height = `${h}px`;
      const nextSize = Math.max(1, Math.round(w * NEXT_RATIO));
      nextCanvas.width = Math.round(nextSize * dpr);
      nextCanvas.height = Math.round(nextSize * dpr);
      nextCanvas.style.width = `${nextSize}px`;
      nextCanvas.style.height = `${nextSize}px`;
      return { w: boardCanvas.width, h: boardCanvas.height };
    };
    layout(container.clientWidth, container.clientHeight);
    const stableCallbacks: TetrisCallbacks = {
      onScoreChange: (score) => callbacksRef.current.onScoreChange(score),
      onLinesChange: (lines) => callbacksRef.current.onLinesChange(lines),
      onLevelChange: (level) => callbacksRef.current.onLevelChange(level),
      onPauseChange: (paused) => callbacksRef.current.onPauseChange(paused),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    };
    const engine = createTetrisEngine(boardCanvas, nextCanvas, stableCallbacks);
    engineRef.current = engine;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      // Comparar antes de escribir en canvas.width/height: asignarlos limpia el
      // bitmap incluso con el mismo valor, y el preview NEXT solo se redibuja
      // bajo demanda (a diferencia del tablero, que se repinta cada frame).
      const { w: cssW, h: cssH } = fitBoard(
        entry.contentRect.width,
        entry.contentRect.height,
      );
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.round(cssW * dpr);
      const nh = Math.round(cssH * dpr);
      if (nw === boardCanvas.width && nh === boardCanvas.height) return;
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
        ref={boardCanvasRef}
        style={{
          display: "block",
          border: "1px solid rgba(255, 255, 255, 0.15)",
        }}
      />
      <canvas
        ref={nextCanvasRef}
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          display: "block",
          border: "1px solid rgba(255, 255, 255, 0.15)",
          background: "rgba(0, 0, 0, 0.45)",
        }}
      />
    </div>
  );
}
