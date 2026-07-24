"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import {
  createAsteroidsEngine,
  type AsteroidsCallbacks,
  type AsteroidsHandle,
} from "./engine";
/** Controles que `GamePlayer` usa para pausar/reanudar, forzar fin y reiniciar la partida. */
export interface AsteroidsCanvasHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
}
// Aspecto fijo del canvas (equivalente al 800x600 del original), responsive al contenedor.
const ASPECT_W = 4;
const ASPECT_H = 3;
/** Canvas real de Asteroids, responsive con aspecto fijo 4:3, sin HUD propio. */
export default function AsteroidsCanvas({
  ref,
  callbacks,
}: {
  ref: React.Ref<AsteroidsCanvasHandle>;
  callbacks: AsteroidsCallbacks;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsHandle | null>(null);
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
    const { w, h } = sizeFromWidth(container.clientWidth);
    canvas.width = w;
    canvas.height = h;
    const stableCallbacks: AsteroidsCallbacks = {
      onScoreChange: (score) => callbacksRef.current.onScoreChange(score),
      onLivesChange: (lives) => callbacksRef.current.onLivesChange(lives),
      onLevelChange: (level) => callbacksRef.current.onLevelChange(level),
      onTripleShotChange: (secondsLeft) =>
        callbacksRef.current.onTripleShotChange(secondsLeft),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    };
    const engine = createAsteroidsEngine(canvas, stableCallbacks);
    engineRef.current = engine;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { w: nw, h: nh } = sizeFromWidth(entry.contentRect.width);
      if (nw === canvas.width && nh === canvas.height) return;
      canvas.width = nw;
      canvas.height = nh;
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
      style={{ width: "100%", aspectRatio: `${ASPECT_W} / ${ASPECT_H}` }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
    </div>
  );
}
