"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import type { SkinId } from "@/lib/skins";
import type { GameAction } from "@/components/games/gamepad/actions";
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
  pressAction(action: GameAction, pressed: boolean): void;
}
// Aspecto fijo del canvas (equivalente al 800x600 del original), responsive al contenedor.
const ASPECT_W = 4;
const ASPECT_H = 3;
/** Canvas real de Asteroids, responsive con aspecto fijo 4:3, sin HUD propio. */
export default function AsteroidsCanvas({
  ref,
  callbacks,
  skin,
}: {
  ref: React.Ref<AsteroidsCanvasHandle>;
  callbacks: AsteroidsCallbacks;
  skin: SkinId;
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
  // Igual que callbacksRef: mantiene el valor fresco para usarlo como skin
  // inicial dentro del efecto de montaje sin forzar a ese efecto a
  // re-ejecutarse (el cambio de skin post-montaje va por su propio efecto).
  const skinRef = useRef(skin);
  useEffect(() => {
    skinRef.current = skin;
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
    const stableCallbacks: AsteroidsCallbacks = {
      onScoreChange: (score) => callbacksRef.current.onScoreChange(score),
      onLivesChange: (lives) => callbacksRef.current.onLivesChange(lives),
      onLevelChange: (level) => callbacksRef.current.onLevelChange(level),
      onTripleShotChange: (secondsLeft) =>
        callbacksRef.current.onTripleShotChange(secondsLeft),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    };
    const engine = createAsteroidsEngine(
      canvas,
      stableCallbacks,
      skinRef.current,
    );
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
  // Efecto separado: repinta la paleta activa sin remontar el canvas ni
  // reiniciar la partida en curso.
  useEffect(() => {
    engineRef.current?.setSkin(skin);
  }, [skin]);
  return (
    <div ref={containerRef} style={{ position: "absolute", inset: 0 }}>
      <canvas ref={canvasRef} style={{ display: "block" }} />
    </div>
  );
}
