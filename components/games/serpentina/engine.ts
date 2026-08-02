/**
 * Motor de Serpentina (Snake), diseñado desde cero: `references/started-games/05-snakes-assets/`
 * solo aporta el spritesheet de frutas y su atlas de coordenadas, no un juego que portar.
 *
 * Igual que los demás motores del repo: vive encapsulado por instancia (sin variables ni
 * listeners globales fuera de su propio ciclo de vida) y no dibuja HUD ni overlays — solo la
 * escena de juego. El estado observable (score, vidas, nivel, pausa, fin de partida) se
 * comunica vía `callbacks`.
 *
 * La lógica es enteramente por celda de grilla (COLS×ROWS), igual que Caída: `resize()` solo
 * recalcula el tamaño de celda para redibujar, sin afectar la lógica ni las colisiones.
 */
import { FRUITS, FRUIT_KEYS, FRUIT_SHEET_SRC } from "./sprites";
import type { GameAction } from "@/components/games/gamepad/actions";
/** Callbacks invocados cuando cambia el estado observable del juego. */
export interface SnakeCallbacks {
  onScoreChange(score: number): void;
  /** 1 al iniciar/reiniciar, 0 al morir (Serpentina tiene una sola vida). */
  onLivesChange(lives: number): void;
  onLevelChange(level: number): void;
  /** Se dispara al pausar/reanudar desde React y también al alternar con `P`/`Escape`. */
  onPauseChange(paused: boolean): void;
  onGameOver(finalScore: number): void;
}
/** Controles expuestos hacia quien monta el motor (el wrapper de React). */
export interface SnakeHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  /** Recalcula el tamaño de celda y redibuja. No afecta la lógica del juego en curso. */
  resize(width: number, height: number): void;
  /** Aplica una acción del mando táctil, equivalente a una tecla del juego. Ignora `pressed === false`. */
  pressAction(action: GameAction, pressed: boolean): void;
  /** Cancela el loop, remueve el listener de teclado y detiene una carga de imagen pendiente. */
  destroy(): void;
}
const COLS = 21;
const ROWS = 21;
const INITIAL_INTERVAL_MS = 140;
const MIN_INTERVAL_MS = 60;
const INTERVAL_STEP_MS = 9;
const FOODS_PER_LEVEL = 5;
const MAX_LEVEL = 10;
const SCORE_PER_FOOD = 10;
const BOARD_BG_COLOR = "#0c0c14";
const GRID_LINE_COLOR = "rgba(255, 255, 255, 0.06)";
interface Cell {
  x: number;
  y: number;
}
const DIRS: Record<"up" | "down" | "left" | "right", Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
/** True si `a` invierte exactamente a `b` (giro de 180°). */
function isOpposite(a: Cell, b: Cell): boolean {
  return a.x === -b.x && a.y === -b.y;
}
/** Traduce teclas de flecha/WASD a una dirección de grilla; `null` para cualquier otra tecla. */
function keyToDir(key: string): Cell | null {
  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return DIRS.up;
    case "ArrowDown":
    case "s":
    case "S":
      return DIRS.down;
    case "ArrowLeft":
    case "a":
    case "A":
      return DIRS.left;
    case "ArrowRight":
    case "d":
    case "D":
      return DIRS.right;
    default:
      return null;
  }
}
const MOVE_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "w",
  "a",
  "s",
  "d",
  "W",
  "A",
  "S",
  "D",
]);
export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeHandle {
  const ctx = canvas.getContext("2d")!;
  // Tamaño renderizado del tablero; se actualiza en resize(), no afecta la lógica.
  let boardW = canvas.width;
  let boardH = canvas.height;
  const cellSize = () => boardW / COLS;
  // Las 40 líneas de la rejilla (COLS-1 verticales + ROWS-1 horizontales) solo cambian
  // cuando cambia el tamaño del tablero (resize), nunca de un frame a otro. Reconstruir
  // 40 `beginPath`/`moveTo`/`lineTo`/`stroke` en cada frame (hasta 60 Hz) es trabajo
  // desperdiciado: se cachea un único `Path2D` y se re-trazan sus 40 subtrazos en un
  // solo `ctx.stroke()`, reconstruyéndolo solo cuando `rebuildGridPath()` se invoca
  // explícitamente (al iniciar y en cada `resize()`).
  let gridPath: Path2D | null = null;
  function rebuildGridPath() {
    const size = cellSize();
    const path = new Path2D();
    for (let c = 1; c < COLS; c++) {
      path.moveTo(c * size, 0);
      path.lineTo(c * size, ROWS * size);
    }
    for (let r = 1; r < ROWS; r++) {
      path.moveTo(0, r * size);
      path.lineTo(COLS * size, r * size);
    }
    gridPath = path;
  }
  // ── Carga del spritesheet (aislada por instancia, sin globals de módulo) ──
  let fruitImg: HTMLImageElement | null = null;
  let imgLoaded = false;
  const spriteImg = new Image();
  spriteImg.onload = () => {
    fruitImg = spriteImg;
    imgLoaded = true;
    start();
  };
  spriteImg.onerror = () => {
    console.error("No se pudo cargar el spritesheet de frutas de Serpentina");
  };
  spriteImg.src = FRUIT_SHEET_SRC;
  // ── Estado de partida ──
  let snake: Cell[] = [];
  let dir: Cell = DIRS.right;
  let dirQueue: Cell[] = [];
  let food: { cell: Cell; fruit: string } | null = null;
  let score = 0;
  let level = 1;
  let foodsEaten = 0;
  let paused = false;
  let gameOver = false;
  let tickAccum = 0;
  function tickInterval(): number {
    return Math.max(
      MIN_INTERVAL_MS,
      INITIAL_INTERVAL_MS - (level - 1) * INTERVAL_STEP_MS,
    );
  }
  function setScore(value: number) {
    score = value;
    callbacks.onScoreChange(score);
  }
  function setLevel(value: number) {
    level = value;
    callbacks.onLevelChange(level);
  }
  function applyPaused(value: boolean) {
    if (gameOver || paused === value) return;
    paused = value;
    callbacks.onPauseChange(paused);
    if (!paused) ensureLoopRunning();
  }
  /** Celdas de la grilla no ocupadas por la serpiente, para elegir el spawn de comida. */
  function freeCells(): Cell[] {
    const occupied = new Set(snake.map((c) => `${c.x},${c.y}`));
    const cells: Cell[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (!occupied.has(`${x},${y}`)) cells.push({ x, y });
    return cells;
  }
  function spawnFood() {
    const cells = freeCells();
    if (cells.length === 0) {
      // Grilla completa: no hay dónde crecer más, la partida termina como en un choque.
      food = null;
      endGame();
      return;
    }
    const cell = cells[Math.floor(Math.random() * cells.length)];
    const fruit = FRUIT_KEYS[Math.floor(Math.random() * FRUIT_KEYS.length)];
    food = { cell, fruit };
  }
  function endGame() {
    if (gameOver) return;
    gameOver = true;
    callbacks.onLivesChange(0);
    callbacks.onGameOver(score);
  }
  function initGame() {
    gameOver = false;
    paused = false;
    callbacks.onPauseChange(false);
    tickAccum = 0;
    dirQueue = [];
    dir = { ...DIRS.right };
    const cx = Math.floor(COLS / 2);
    const cy = Math.floor(ROWS / 2);
    snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
    ];
    setScore(0);
    setLevel(1);
    foodsEaten = 0;
    callbacks.onLivesChange(1);
    spawnFood();
    ensureLoopRunning();
  }
  /**
   * Avanza la serpiente una celda. La dirección efectiva se toma de la cola de entrada
   * (si hay alguna encolada), y la colisión con el propio cuerpo se chequea excluyendo la
   * cola actual salvo que la serpiente vaya a crecer este tick (la cola no se mueve).
   */
  function step() {
    if (dirQueue.length > 0) dir = dirQueue.shift()!;
    const head = snake[0];
    const newHead: Cell = { x: head.x + dir.x, y: head.y + dir.y };
    if (
      newHead.x < 0 ||
      newHead.x >= COLS ||
      newHead.y < 0 ||
      newHead.y >= ROWS
    ) {
      endGame();
      return;
    }
    const willGrow =
      food !== null && newHead.x === food.cell.x && newHead.y === food.cell.y;
    const bodyToCheck = willGrow ? snake : snake.slice(0, -1);
    if (bodyToCheck.some((c) => c.x === newHead.x && c.y === newHead.y)) {
      endGame();
      return;
    }
    snake.unshift(newHead);
    if (willGrow) {
      foodsEaten++;
      setScore(score + SCORE_PER_FOOD * level);
      const newLevel = Math.min(
        MAX_LEVEL,
        1 + Math.floor(foodsEaten / FOODS_PER_LEVEL),
      );
      if (newLevel !== level) setLevel(newLevel);
      spawnFood();
    } else {
      snake.pop();
    }
  }
  // ── Input, aislado por instancia ──
  /** Único camino de entrada para teclado y táctil: encola una dirección respetando la guarda anti-180°. */
  function queueDir(newDir: Cell) {
    if (paused || gameOver) return;
    // Compara contra la dirección efectiva más reciente (última encolada, o la actual si
    // no hay cola), no contra la última tecla presionada: evita el giro de 180° en un tick.
    const reference = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
    if (isOpposite(newDir, reference)) return;
    if (dirQueue.length >= 2) return;
    dirQueue.push(newDir);
  }
  function onKeyDown(e: KeyboardEvent) {
    if (MOVE_KEYS.has(e.key)) e.preventDefault(); // evita que la página scrollee mientras se juega
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (!gameOver) applyPaused(!paused);
      return;
    }
    const newDir = keyToDir(e.key);
    if (!newDir) return;
    queueDir(newDir);
  }
  window.addEventListener("keydown", onKeyDown);
  // ── Dibujado ──
  function drawGrid() {
    if (!gridPath) rebuildGridPath();
    ctx.strokeStyle = GRID_LINE_COLOR;
    ctx.lineWidth = 0.5;
    ctx.stroke(gridPath!);
  }
  function drawSnake() {
    const size = cellSize();
    const pad = Math.max(1, size * 0.06);
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      ctx.fillStyle = i === 0 ? "#8bf58b" : "#4caf50";
      ctx.fillRect(
        seg.x * size + pad,
        seg.y * size + pad,
        size - pad * 2,
        size - pad * 2,
      );
    }
  }
  /** Dibuja la fruta ajustada por su lado mayor dentro de la celda, centrada, sin deformar. */
  function drawFood() {
    if (!food || !imgLoaded || !fruitImg) return;
    const size = cellSize();
    const rect = FRUITS[food.fruit];
    const fit = Math.min(size / rect.w, size / rect.h) * 0.85;
    const dw = rect.w * fit;
    const dh = rect.h * fit;
    const dx = food.cell.x * size + (size - dw) / 2;
    const dy = food.cell.y * size + (size - dh) / 2;
    ctx.drawImage(fruitImg, rect.x, rect.y, rect.w, rect.h, dx, dy, dw, dh);
  }
  function draw() {
    // `fillRect` de abajo ya cubre el canvas entero con el color de fondo, así que el
    // `clearRect` previo es trabajo redundante (limpiar para luego repintar por completo).
    ctx.fillStyle = BOARD_BG_COLOR;
    ctx.fillRect(0, 0, boardW, boardH);
    drawGrid();
    drawFood();
    drawSnake();
  }
  // ── Loop, arrancado recién cuando el spritesheet termina de cargar ──
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let started = false;
  let destroyed = false;
  /**
   * Mientras `paused` o `gameOver`, la escena no cambia (nada que recalcular ni redibujar),
   * así que el loop deja de encolarse a sí mismo tras dibujar ese último frame en vez de
   * seguir corriendo `draw()` en cada `requestAnimationFrame` sin necesidad. `setPaused(false)`
   * y `restart()` lo vuelven a encolar vía `ensureLoopRunning()`.
   */
  function loop(ts: number) {
    const dt = lastTime === null ? 0 : ts - lastTime;
    lastTime = ts;
    if (!paused && !gameOver) {
      tickAccum += dt;
      const interval = tickInterval();
      while (tickAccum >= interval && !gameOver) {
        tickAccum -= interval;
        step();
      }
    }
    draw();
    if (!paused && !gameOver) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }
  function ensureLoopRunning() {
    if (rafId === null && started && !destroyed && !paused && !gameOver) {
      // `lastTime = null` evita que el próximo `dt` incluya el tiempo que estuvo detenido.
      lastTime = null;
      rafId = requestAnimationFrame(loop);
    }
  }
  function start() {
    if (destroyed || started) return;
    started = true;
    // `initGame()` deja el loop encolado vía `ensureLoopRunning()`.
    initGame();
  }
  if (imgLoaded) start();
  return {
    setPaused(value: boolean) {
      applyPaused(value);
    },
    forceGameOver() {
      endGame();
    },
    restart() {
      initGame();
    },
    resize(width: number, height: number) {
      boardW = width;
      boardH = height;
      // El tamaño de celda cambió: el `Path2D` cacheado de la rejilla quedaría con las
      // coordenadas viejas si no se reconstruye aquí.
      rebuildGridPath();
      draw();
    },
    pressAction(action: GameAction, isPressed: boolean) {
      if (!isPressed) return;
      const newDir = DIRS[action as keyof typeof DIRS];
      if (newDir) queueDir(newDir);
    },
    destroy() {
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
