"use client";
import { useEffect, useRef } from "react";
/** Props del componente FroggerGame — ver spec 01-frogger-core.md */
interface FroggerGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}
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
    entities.push({ col, width, type });
    const gap = 2 + Math.floor(Math.random() * 3);
    col += width + gap;
  }
  if (entities.length < 2) {
    entities.push({ col: col + 4, width: 2, type: "car" });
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
 * Construye los carriles de carretera (filas 8-12) y río (filas 1-6) para un nivel dado.
 * Cada nivel incrementa todas las velocidades en un 15% respecto al nivel 1.
 */
function buildLanes(level: number): Lane[] {
  const levelFactor = 1 + (level - 1) * 0.15;
  const lanes: Lane[] = [];
  for (let row = ROW_ROAD_TOP; row <= ROW_ROAD_BOT; row++) {
    const dir: 1 | -1 = row % 2 === 0 ? 1 : -1;
    lanes.push({
      row,
      speed: randRange(1.5, 4) * levelFactor,
      dir,
      entities: layoutRoadEntities(),
    });
  }
  for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++) {
    const dir: 1 | -1 = row % 2 === 0 ? 1 : -1;
    const isLogLane = (row - ROW_RIVER_TOP) % 2 === 0;
    lanes.push({
      row,
      speed: randRange(1, 3) * levelFactor,
      dir,
      entities: isLogLane ? layoutLogEntities() : layoutTurtleEntities(),
    });
  }
  return lanes;
}
/** Canvas principal de Frogger: game loop, entidades y HUD interno, construido desde cero. */
export default function FroggerGame({
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: FroggerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // El game loop se construye en los pasos siguientes del plan de implementación.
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
