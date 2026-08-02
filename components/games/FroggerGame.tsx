"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import type { SkinId } from "@/lib/skins";
import type { GameAction } from "@/components/games/gamepad/actions";
import { getFroggerPalette, type FroggerPalette } from "./frogger-skins";
/** Props del componente FroggerGame — ver spec 01-frogger-core.md */
interface FroggerGameProps {
  paused: boolean;
  /** Skin visual activa (clasico/neon/retro). Prop-driven: cambiarla nunca reinicia la partida. */
  skin: SkinId;
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}
/** Controles imperativos que `GamePlayer` usa para el botón FIN y "JUGAR DE NUEVO". */
export interface FroggerGameHandle {
  forceGameOver(): void;
  restart(): void;
  pressAction(action: GameAction, pressed: boolean): void;
}
/** Callbacks que `GamePlayer` conecta al HUD React (mismo patrón que los demás juegos). */
export type FroggerCallbacks = Pick<
  FroggerGameProps,
  "onScoreChange" | "onLivesChange" | "onLevelChange" | "onGameOver"
>;
// Cuadrícula: 16 columnas × 14 filas de 40px
const COLS = 16;
const ROWS = 14;
const CELL = 40; // px
const CANVAS_W = COLS * CELL; // 640
const CANVAS_H = ROWS * CELL; // 560
// Zonas del mapa (índice de fila, 0 = arriba)
const ROW_GOALS = 0;
const ROW_RIVER_TOP = 1;
const ROW_RIVER_BOT = 6;
const ROW_SAFE_MID = 7;
const ROW_ROAD_TOP = 8;
const ROW_ROAD_BOT = 12;
const ROW_START = 13;
type Direction = "up" | "down" | "left" | "right";
interface Entity {
  col: number;
  width: number;
  type: "car" | "truck" | "log" | "turtle";
  submerged?: boolean;
  /** Índice fijo en `palette.carColors`, asignado una vez al crear un coche (no recalculado por posición). */
  colorIndex?: number;
}
interface Lane {
  row: number;
  speed: number;
  dir: 1 | -1;
  entities: Entity[];
}
interface Frog {
  col: number;
  row: number;
  animating: boolean;
  animT: number;
  targetCol: number;
  targetRow: number;
}
function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
/** Coches y camiones (1-3 celdas) con huecos atravesables, cubriendo el ancho del carril. */
function layoutRoadEntities(): Entity[] {
  const entities: Entity[] = [];
  let col = Math.floor(Math.random() * 3);
  while (col < COLS) {
    const width = 1 + Math.floor(Math.random() * 3);
    const type: Entity["type"] = Math.random() < 0.6 ? "car" : "truck";
    entities.push({
      col,
      width,
      type,
      colorIndex: type === "car" ? Math.floor(Math.random() * 3) : undefined,
    });
    const gap = 2 + Math.floor(Math.random() * 3);
    col += width + gap;
  }
  if (entities.length < 2) {
    entities.push({
      col: col + 4,
      width: 2,
      type: "car",
      colorIndex: Math.floor(Math.random() * 3),
    });
  }
  return entities;
}
/** Troncos (2-4 celdas) con huecos de al menos 1 celda. */
function layoutLogEntities(): Entity[] {
  const entities: Entity[] = [];
  let col = Math.floor(Math.random() * 3);
  while (col < COLS) {
    const width = 2 + Math.floor(Math.random() * 3);
    entities.push({ col, width, type: "log" });
    const gap = 1 + Math.floor(Math.random() * 2);
    col += width + gap;
  }
  if (entities.length < 2) {
    entities.push({ col: col + 3, width: 3, type: "log" });
  }
  return entities;
}
/** Grupos de tortugas (2-3 celdas); el ciclo de inmersión se resuelve en el game loop (paso 4). */
function layoutTurtleEntities(): Entity[] {
  const entities: Entity[] = [];
  let col = Math.floor(Math.random() * 3);
  while (col < COLS) {
    const width = 2 + Math.floor(Math.random() * 2);
    entities.push({ col, width, type: "turtle", submerged: false });
    const gap = 1 + Math.floor(Math.random() * 2);
    col += width + gap;
  }
  if (entities.length < 2) {
    entities.push({ col: col + 3, width: 2, type: "turtle", submerged: false });
  }
  return entities;
}
/**
 * Genera una velocidad base fija por carril (1.4-2.8 cel/s carretera, 0.7-1.75 cel/s río —
 * 30% más lento que el ritmo original), sin escalar por nivel. Se genera una sola vez por
 * partida para que cada carril mantenga su identidad de velocidad relativa y el aumento por
 * nivel se sienta gradual y predecible, en vez de re-sortearse (y potencialmente saltar) en
 * cada ronda.
 */
function generateBaseSpeeds(): number[] {
  const speeds: number[] = [];
  for (let row = ROW_ROAD_TOP; row <= ROW_ROAD_BOT; row++) {
    speeds.push(randRange(1.4, 2.8));
  }
  for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++) {
    speeds.push(randRange(0.7, 1.75));
  }
  return speeds;
}
/**
 * Construye los carriles de carretera (filas 8-12) y río (filas 1-6) para un nivel dado,
 * escalando las velocidades base fijas (`baseSpeeds`, generadas una vez por partida) por
 * `levelFactor`. Cada nivel incrementa todas las velocidades en un 10% respecto al nivel 1.
 */
function buildLanes(level: number, baseSpeeds: number[]): Lane[] {
  const levelFactor = 1 + (level - 1) * 0.1;
  const lanes: Lane[] = [];
  let i = 0;
  for (let row = ROW_ROAD_TOP; row <= ROW_ROAD_BOT; row++) {
    const dir: 1 | -1 = row % 2 === 0 ? 1 : -1;
    lanes.push({
      row,
      speed: baseSpeeds[i] * levelFactor,
      dir,
      entities: layoutRoadEntities(),
    });
    i++;
  }
  for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++) {
    const dir: 1 | -1 = row % 2 === 0 ? 1 : -1;
    const isLogLane = (row - ROW_RIVER_TOP) % 2 === 0;
    lanes.push({
      row,
      speed: baseSpeeds[i] * levelFactor,
      dir,
      entities: isLogLane ? layoutLogEntities() : layoutTurtleEntities(),
    });
    i++;
  }
  return lanes;
}
// Las 5 bocas destino (columna inicial, columna final) cubren 10 de las 16 columnas;
// las columnas restantes son huecos letales entre bocas.
const GOAL_RANGES: [number, number][] = [
  [1, 2],
  [4, 5],
  [7, 8],
  [10, 11],
  [13, 14],
];
/** Duración de la ronda en ms: 15s en el nivel 1, -1s por nivel, piso de 6s. */
function roundTime(level: number): number {
  return Math.max(6000, 15000 - (level - 1) * 1000);
}
/** Canvas principal de Frogger: game loop, entidades y HUD interno, construido desde cero. */
export default function FroggerGame({
  ref,
  paused,
  skin,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: FroggerGameProps & { ref?: React.Ref<FroggerGameHandle> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  // Mantenido fresco por un efecto, igual que `callbacksRef`; usado como valor
  // inicial dentro del efecto de montaje (que no cambia sus dependencias) y
  // aplicado en caliente vía `apiRef.current.setSkin` en un efecto separado.
  const skinRef = useRef(skin);
  const callbacksRef = useRef({
    onScoreChange,
    onLivesChange,
    onLevelChange,
    onGameOver,
  });
  // `setSkin` es interno (no forma parte de `FroggerGameHandle`, que es lo
  // único expuesto al padre vía `useImperativeHandle`): el skin es prop-driven,
  // no un método imperativo más.
  const apiRef = useRef<
    FroggerGameHandle & { setSkin: (skin: SkinId) => void }
  >({
    forceGameOver: () => {},
    restart: () => {},
    pressAction: () => {},
    setSkin: () => {},
  });
  useImperativeHandle(
    ref,
    () => ({
      forceGameOver: () => apiRef.current.forceGameOver(),
      restart: () => apiRef.current.restart(),
      pressAction: (action, pressed) =>
        apiRef.current.pressAction(action, pressed),
    }),
    [],
  );
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    skinRef.current = skin;
    apiRef.current.setSkin(skin);
  }, [skin]);
  useEffect(() => {
    callbacksRef.current = {
      onScoreChange,
      onLivesChange,
      onLevelChange,
      onGameOver,
    };
  });
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ctx: CanvasRenderingContext2D = context;
    let level = 1;
    let score = 0;
    let lives = 3;
    let laneBaseSpeeds = generateBaseSpeeds();
    let lanes = buildLanes(level, laneBaseSpeeds);
    let goals = new Array(GOAL_RANGES.length).fill(false);
    let minRowReached = ROW_START;
    let timeLeft = roundTime(level);
    let totalElapsed = 0;
    let pendingDir: Direction | null = null;
    let lastTs = 0;
    let ended = false;
    let rafId = 0;
    // Paleta activa; vive en el closure junto al resto del estado de partida
    // (nunca como global de módulo). `setSkin` solo la reasigna.
    let palette: FroggerPalette = getFroggerPalette(skinRef.current);
    const startCol = Math.floor(COLS / 2);
    const frog: Frog = {
      col: startCol,
      row: ROW_START,
      animating: false,
      animT: 0,
      targetCol: startCol,
      targetRow: ROW_START,
    };
    function addScore(delta: number) {
      if (delta === 0) return;
      score += delta;
      callbacksRef.current.onScoreChange(score);
    }
    function resetFrogPosition() {
      frog.col = startCol;
      frog.row = ROW_START;
      frog.animating = false;
      frog.targetCol = startCol;
      frog.targetRow = ROW_START;
      minRowReached = ROW_START;
    }
    function resetRoundTimer() {
      timeLeft = roundTime(level);
    }
    function resetAll() {
      level = 1;
      score = 0;
      lives = 3;
      laneBaseSpeeds = generateBaseSpeeds();
      lanes = buildLanes(level, laneBaseSpeeds);
      goals = new Array(GOAL_RANGES.length).fill(false);
      totalElapsed = 0;
      pendingDir = null;
      ended = false;
      resetFrogPosition();
      resetRoundTimer();
      callbacksRef.current.onScoreChange(score);
      callbacksRef.current.onLivesChange(lives);
      callbacksRef.current.onLevelChange(level);
    }
    apiRef.current.forceGameOver = () => {
      if (ended) return;
      ended = true;
      callbacksRef.current.onLivesChange(0);
      callbacksRef.current.onGameOver(score);
    };
    apiRef.current.restart = () => {
      const wasEnded = ended;
      resetAll();
      lastTs = 0;
      if (wasEnded) {
        rafId = requestAnimationFrame(loop);
      }
    };
    /** Reasigna la paleta activa; nunca reinicia partida, posición, score, vidas ni nivel. */
    apiRef.current.setSkin = (skin: SkinId) => {
      palette = getFroggerPalette(skin);
    };
    /** Mando táctil: un salto por pulsación (comportamiento "tap"), igual que las flechas. */
    apiRef.current.pressAction = (action: GameAction, pressed: boolean) => {
      if (!pressed) return;
      if (
        action === "up" ||
        action === "down" ||
        action === "left" ||
        action === "right"
      ) {
        pendingDir = action;
      }
    };
    function checkRoadCollision(f: Frog, ls: Lane[]): boolean {
      return ls.some(
        (lane) =>
          lane.row === f.row &&
          lane.row >= ROW_ROAD_TOP &&
          lane.row <= ROW_ROAD_BOT &&
          lane.entities.some(
            (entity) =>
              f.col >= entity.col && f.col < entity.col + entity.width,
          ),
      );
    }
    function getSupport(f: Frog, ls: Lane[]): Entity | null {
      const lane = ls.find(
        (l) =>
          l.row === f.row && l.row >= ROW_RIVER_TOP && l.row <= ROW_RIVER_BOT,
      );
      if (!lane) return null;
      const entity = lane.entities.find(
        (e) => f.col >= e.col && f.col < e.col + e.width,
      );
      if (!entity) return null;
      if (entity.type === "turtle" && entity.submerged) return null;
      return entity;
    }
    function checkGoal() {
      const col = Math.round(frog.col);
      const idx = GOAL_RANGES.findIndex(([s, e]) => col >= s && col <= e);
      if (idx === -1 || goals[idx]) {
        killFrog();
        return;
      }
      goals[idx] = true;
      addScore(50);
      addScore(Math.floor(timeLeft / 1000) * 10);
      if (goals.every(Boolean)) {
        addScore(200);
        completeRound();
      } else {
        resetFrogPosition();
        resetRoundTimer();
      }
    }
    function completeRound() {
      level += 1;
      callbacksRef.current.onLevelChange(level);
      goals = new Array(GOAL_RANGES.length).fill(false);
      lanes = buildLanes(level, laneBaseSpeeds);
      resetFrogPosition();
      resetRoundTimer();
    }
    function killFrog() {
      if (ended) return;
      lives -= 1;
      callbacksRef.current.onLivesChange(lives);
      if (lives <= 0) {
        ended = true;
        callbacksRef.current.onGameOver(score);
        return;
      }
      resetFrogPosition();
      resetRoundTimer();
    }
    function awardProgress() {
      if (frog.row < minRowReached) {
        addScore((minRowReached - frog.row) * 10);
        minRowReached = frog.row;
      }
    }
    function resolveCellLogic() {
      if (frog.row === ROW_GOALS) {
        checkGoal();
        return;
      }
      if (
        frog.row >= ROW_ROAD_TOP &&
        frog.row <= ROW_ROAD_BOT &&
        checkRoadCollision(frog, lanes)
      ) {
        killFrog();
        return;
      }
      if (
        frog.row >= ROW_RIVER_TOP &&
        frog.row <= ROW_RIVER_BOT &&
        !getSupport(frog, lanes)
      ) {
        killFrog();
        return;
      }
      awardProgress();
    }
    function keyToDirection(k: string): Direction | null {
      if (k === "ArrowUp") return "up";
      if (k === "ArrowDown") return "down";
      if (k === "ArrowLeft") return "left";
      if (k === "ArrowRight") return "right";
      return null;
    }
    function handleKeyDown(e: KeyboardEvent) {
      const dir = keyToDirection(e.key);
      if (dir) {
        pendingDir = dir;
        e.preventDefault();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    function update(dt: number) {
      // Movimiento de entidades de carretera y río, con reintroducción por el lado opuesto.
      lanes.forEach((lane) => {
        lane.entities.forEach((entity) => {
          entity.col += (lane.speed * lane.dir * dt) / 1000;
          if (lane.dir === 1 && entity.col > COLS) {
            entity.col = -entity.width;
          } else if (lane.dir === -1 && entity.col + entity.width < 0) {
            entity.col = COLS;
          }
        });
      });
      // Ciclo de inmersión de tortugas: 3s visibles / 1.5s bajo el agua, escalonado por índice.
      totalElapsed += dt;
      const cycle = 4500;
      lanes.forEach((lane) => {
        lane.entities.forEach((entity, i) => {
          if (entity.type === "turtle") {
            const phase = (totalElapsed + i * 1500) % cycle;
            entity.submerged = phase >= 3000;
          }
        });
      });
      // Salto de la rana: inicia animación con la dirección pendiente, o la completa.
      if (!frog.animating) {
        if (pendingDir) {
          let targetCol = frog.col;
          let targetRow = frog.row;
          if (pendingDir === "up") targetRow -= 1;
          else if (pendingDir === "down") targetRow += 1;
          else if (pendingDir === "left") targetCol -= 1;
          else targetCol += 1;
          targetCol = Math.min(COLS - 1, Math.max(0, targetCol));
          targetRow = Math.min(ROW_START, Math.max(ROW_GOALS, targetRow));
          if (targetCol !== frog.col || targetRow !== frog.row) {
            frog.animating = true;
            frog.animT = 0;
            frog.targetCol = targetCol;
            frog.targetRow = targetRow;
          }
          pendingDir = null;
        }
      } else {
        frog.animT += dt;
        if (frog.animT >= 120) {
          frog.col = frog.targetCol;
          frog.row = frog.targetRow;
          frog.animating = false;
          resolveCellLogic();
        }
      }
      // Colisión continua: si la rana está quieta en la carretera y un vehículo la
      // alcanza (aunque no acabe de aterrizar ahí), muere igual que al saltar sobre él.
      if (
        !frog.animating &&
        frog.row >= ROW_ROAD_TOP &&
        frog.row <= ROW_ROAD_BOT &&
        checkRoadCollision(frog, lanes)
      ) {
        killFrog();
      }
      // Arrastre con el tronco/tortuga de soporte mientras la rana descansa en el río.
      if (
        !frog.animating &&
        frog.row >= ROW_RIVER_TOP &&
        frog.row <= ROW_RIVER_BOT
      ) {
        const lane = lanes.find((l) => l.row === frog.row);
        const support = getSupport(frog, lanes);
        if (lane && support) {
          frog.col += (lane.speed * lane.dir * dt) / 1000;
          frog.targetCol = frog.col;
          if (frog.col < 0 || frog.col > COLS - 1) {
            killFrog();
          }
        } else if (!support) {
          killFrog();
        }
      }
      // Temporizador de ronda.
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        killFrog();
      }
    }
    function draw() {
      // Red de seguridad: el canvas no aísla `shadowBlur` por llamada, así que
      // un valor que quede puesto en un frame anterior se filtraría al fondo.
      ctx.shadowBlur = 0;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      // Fondo por zonas.
      for (let row = 0; row < ROWS; row++) {
        let color = palette.bgRoad;
        if (row === ROW_GOALS) color = palette.bgGoalRow;
        else if (row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT)
          color = palette.bgRiver;
        else if (row === ROW_SAFE_MID || row === ROW_START)
          color = palette.bgSafeRow;
        ctx.fillStyle = color;
        ctx.fillRect(0, row * CELL, CANVAS_W, CELL);
      }
      // Bocas destino.
      GOAL_RANGES.forEach(([s, e], idx) => {
        const x = s * CELL;
        const w = (e - s + 1) * CELL;
        ctx.fillStyle = goals[idx] ? palette.goalFilled : palette.goalEmpty;
        ctx.fillRect(x, ROW_GOALS * CELL, w, CELL);
        ctx.strokeStyle = palette.goalBorder;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, ROW_GOALS * CELL + 1, w - 2, CELL - 2);
        if (goals[idx]) {
          ctx.fillStyle = palette.goalFlag;
          ctx.shadowColor = palette.goalFlag;
          ctx.shadowBlur = palette.glow;
          ctx.beginPath();
          ctx.ellipse(
            x + w / 2,
            ROW_GOALS * CELL + CELL / 2,
            12,
            10,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });
      // Entidades de carretera y río.
      lanes.forEach((lane) => {
        lane.entities.forEach((entity) => {
          const x = entity.col * CELL;
          const y = lane.row * CELL;
          const w = entity.width * CELL;
          if (entity.type === "car") {
            ctx.fillStyle = palette.carColors[entity.colorIndex ?? 0];
            ctx.fillRect(x + 2, y + 6, w - 4, CELL - 12);
            ctx.fillStyle = palette.carWheel;
            ctx.beginPath();
            ctx.arc(x + 8, y + CELL - 8, 4, 0, Math.PI * 2);
            ctx.arc(x + w - 8, y + CELL - 8, 4, 0, Math.PI * 2);
            ctx.fill();
          } else if (entity.type === "truck") {
            ctx.fillStyle = palette.truckBody;
            ctx.fillRect(x + 2, y + 4, w - 4, CELL - 8);
            ctx.fillStyle = palette.truckCab;
            ctx.fillRect(x + 2, y + 4, Math.min(CELL - 8, w - 4), CELL - 8);
          } else if (entity.type === "log") {
            ctx.fillStyle = palette.logBody;
            ctx.fillRect(x + 2, y + 8, w - 4, CELL - 16);
            ctx.strokeStyle = palette.logGrain;
            for (let i = 0; i < w; i += 10) {
              ctx.beginPath();
              ctx.moveTo(x + i, y + 8);
              ctx.lineTo(x + i, y + CELL - 8);
              ctx.stroke();
            }
          } else if (entity.type === "turtle") {
            if (entity.submerged) {
              ctx.strokeStyle = palette.turtleSubmerged;
              ctx.lineWidth = 1;
              ctx.strokeRect(x + 2, y + 8, w - 4, CELL - 16);
            } else {
              ctx.fillStyle = palette.turtleBody;
              for (let i = 0; i < entity.width; i++) {
                ctx.beginPath();
                ctx.arc(
                  x + i * CELL + CELL / 2,
                  y + CELL / 2,
                  14,
                  0,
                  Math.PI * 2,
                );
                ctx.fill();
              }
            }
          }
        });
      });
      // Rana, interpolada durante la animación de salto.
      const t = frog.animating ? Math.min(1, frog.animT / 120) : 1;
      const drawCol = frog.animating
        ? frog.col + (frog.targetCol - frog.col) * t
        : frog.col;
      const drawRow = frog.animating
        ? frog.row + (frog.targetRow - frog.row) * t
        : frog.row;
      const fx = drawCol * CELL + CELL / 2;
      const fy = drawRow * CELL + CELL / 2;
      ctx.fillStyle = palette.frogBody;
      ctx.shadowColor = palette.frogBody;
      ctx.shadowBlur = palette.glow;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 14, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette.frogEyeWhite;
      ctx.beginPath();
      ctx.arc(fx - 5, fy - 6, 3, 0, Math.PI * 2);
      ctx.arc(fx + 5, fy - 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.frogEyePupil;
      ctx.beginPath();
      ctx.arc(fx - 5, fy - 6, 1.3, 0, Math.PI * 2);
      ctx.arc(fx + 5, fy - 6, 1.3, 0, Math.PI * 2);
      ctx.fill();
      // HUD interno: solo la barra de tiempo en el borde inferior de la fila 0
      // (score/nivel/vidas ya los muestra el HUD React de la plataforma).
      const timeRatio = Math.max(0, timeLeft / roundTime(level));
      ctx.fillStyle =
        timeRatio > 0.5
          ? palette.timerHigh
          : timeRatio > 0.2
            ? palette.timerMid
            : palette.timerLow;
      ctx.fillRect(0, CELL - 4, CANVAS_W * timeRatio, 4);
    }
    function loop(ts: number) {
      if (!lastTs) lastTs = ts;
      const dt = ts - lastTs;
      lastTs = ts;
      if (!ended) {
        if (!pausedRef.current) update(dt);
        draw();
        rafId = requestAnimationFrame(loop);
      }
    }
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      className="mx-auto block"
    />
  );
}
