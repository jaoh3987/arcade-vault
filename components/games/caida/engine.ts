/**
 * Motor de Tetris (CAÍDA), portado de references/started-games/03-tetris/game.js.
 *
 * A diferencia del original (variables globales, HUD en el DOM, overlay compartido
 * para pausa/game over, tema claro/oscuro con localStorage), este motor vive
 * encapsulado por instancia: no toca `document` fuera de sus propios canvases, no
 * agrega listeners fuera de su ciclo de vida, y no dibuja HUD numérico — solo el
 * tablero, la pieza en curso, su ghost y el preview de la siguiente pieza (NEXT)
 * en un segundo canvas dedicado. El estado observable (score, líneas, nivel,
 * pausa, fin de partida) se comunica vía `callbacks`.
 *
 * La lógica de juego es enteramente por celda de grilla (COLS×ROWS), por lo que
 * a diferencia de Asteroids no depende del tamaño renderizado: `resize()` solo
 * necesita volver a dibujar con el nuevo tamaño de bloque, sin recalcular física.
 */
import type { GameAction } from "@/components/games/gamepad/actions";
/** Callbacks invocados cuando cambia el estado observable del juego. */
export interface TetrisCallbacks {
  onScoreChange(score: number): void;
  onLinesChange(lines: number): void;
  onLevelChange(level: number): void;
  /** Se dispara al pausar/reanudar desde React y también al alternar con la tecla P. */
  onPauseChange(paused: boolean): void;
  onGameOver(finalScore: number): void;
}
/** Controles expuestos hacia quien monta el motor (el wrapper de React). */
export interface TetrisHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  /** Redibuja el tablero y el preview al nuevo tamaño de canvas. No reescala la lógica del juego. */
  resize(width: number, height: number): void;
  /** Aplica una acción del mando táctil, equivalente a una tecla del juego. Ignora `pressed === false`. */
  pressAction(action: GameAction, pressed: boolean): void;
  /** Cancela el loop y remueve el listener de teclado. Llamar siempre al desmontar. */
  destroy(): void;
}
const COLS = 10;
const ROWS = 20;
const COLORS: readonly (string | null)[] = [
  null,
  "#4dd0e1", // I - cyan
  "#ffd54f", // O - yellow
  "#ba68c8", // T - purple
  "#81c784", // S - green
  "#e57373", // Z - red
  "#90caf9", // J - pale blue
  "#ffb74d", // L - orange
  "#9e9e9e", // N - tuerca (gris metálico)
];
const PIECES: (number[][] | null)[] = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N (tuerca)
];
const LINE_SCORES = [0, 100, 300, 500, 800];
// Reemplaza getComputedStyle(document.body, '--grid-line') del original: color
// fijo consistente con el theme retro-arcade existente, sin depender del DOM.
const GRID_LINE_COLOR = "rgba(255, 255, 255, 0.08)";
// Equivalente fijo a --canvas-bg del original: delimita el tablero del fondo
// circundante (letterbox de .crt-screen), que también es negro.
const BOARD_BG_COLOR = "#0c0c14";
interface Piece {
  type: number;
  shape: number[][];
  x: number;
  y: number;
}
function createBoard(): number[][] {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}
function randomPiece(): Piece {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = PIECES[type]!.map((row) => [...row]);
  return {
    type,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}
function rotateCW(shape: number[][]): number[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}
export function createTetrisEngine(
  boardCanvas: HTMLCanvasElement,
  nextCanvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisHandle {
  const ctx = boardCanvas.getContext("2d")!;
  const nextCtx = nextCanvas.getContext("2d")!;
  // Tamaño renderizado del tablero; se actualiza en resize(), no afecta la lógica.
  let boardW = boardCanvas.width;
  let boardH = boardCanvas.height;
  const block = () => boardW / COLS;
  const nextBlock = () => nextCanvas.width / 4;
  // ── Estado de partida ──
  let board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let paused = false;
  let gameOver = false;
  let dropAccum = 0;
  let dropInterval = 1000;
  // Path2D de las líneas de la grilla, cacheado en vez de reconstruido cada
  // frame: `draw()` corre a 60/s pero la grilla solo cambia de tamaño en
  // resize(), así que reconstruir 30 subpaths (moveTo/lineTo) por frame era
  // trabajo redundante — se reconstruye una sola vez por tamaño de bloque.
  let gridPath: Path2D | null = null;
  let gridPathBlockSize = 0;
  function getGridPath(size: number): Path2D {
    if (!gridPath || gridPathBlockSize !== size) {
      gridPath = new Path2D();
      for (let c = 1; c < COLS; c++) {
        gridPath.moveTo(c * size, 0);
        gridPath.lineTo(c * size, ROWS * size);
      }
      for (let r = 1; r < ROWS; r++) {
        gridPath.moveTo(0, r * size);
        gridPath.lineTo(COLS * size, r * size);
      }
      gridPathBlockSize = size;
    }
    return gridPath;
  }
  function setScore(value: number) {
    score = value;
    callbacks.onScoreChange(score);
  }
  function setLines(value: number) {
    lines = value;
    callbacks.onLinesChange(lines);
  }
  function setLevel(value: number) {
    level = value;
    callbacks.onLevelChange(level);
  }
  function setPausedInternal(value: boolean) {
    if (gameOver || paused === value) return;
    paused = value;
    callbacks.onPauseChange(paused);
  }
  function collide(shape: number[][], ox: number, oy: number): boolean {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }
  function tryRotate() {
    const rotated = rotateCW(current.shape);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }
  function merge() {
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          board[current.y + r][current.x + c] = current.shape[r][c];
  }
  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      setLines(lines + cleared);
      setScore(score + (LINE_SCORES[cleared] || 0) * level);
      setLevel(Math.floor(lines / 10) + 1);
      dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    }
  }
  function ghostY(): number {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }
  function hardDrop() {
    const gy = ghostY();
    setScore(score + (gy - current.y) * 2);
    current.y = gy;
    lockPiece();
  }
  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      setScore(score + 1);
    } else {
      lockPiece();
    }
  }
  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }
  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) endGame();
    drawNext();
  }
  function endGame() {
    gameOver = true;
    callbacks.onGameOver(score);
  }
  function drawBlock(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    colorIndex: number,
    size: number,
    alpha = 1,
  ) {
    if (!colorIndex) return;
    context.globalAlpha = alpha;
    context.fillStyle = COLORS[colorIndex]!;
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    context.fillStyle = "rgba(255,255,255,0.12)";
    context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
    context.globalAlpha = 1;
  }
  function drawGrid() {
    const size = block();
    ctx.strokeStyle = GRID_LINE_COLOR;
    ctx.lineWidth = 0.5;
    ctx.stroke(getGridPath(size));
  }
  function draw() {
    const size = block();
    // Fondo sólido del tablero: en el original (`--canvas-bg`) delimita
    // visualmente los bordes del tablero frente al fondo de la página; sin él,
    // las celdas vacías del borde se confunden con el letterbox circundante.
    // Este fillRect ya cubre el canvas entero, así que el clearRect() previo
    // (que existía antes de este fillRect) era trabajo redundante: se limpiaba
    // el bitmap para inmediatamente sobrescribirlo por completo.
    ctx.fillStyle = BOARD_BG_COLOR;
    ctx.fillRect(0, 0, boardW, boardH);
    drawGrid();
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) drawBlock(ctx, c, r, board[r][c], size);
    const gy = ghostY();
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], size, 0.2);
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          drawBlock(
            ctx,
            current.x + c,
            current.y + r,
            current.shape[r][c],
            size,
          );
  }
  function drawNext() {
    const nb = nextBlock();
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const shape = next.shape;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        drawBlock(nextCtx, offX + c, offY + r, shape[r][c], nb);
  }
  function init() {
    board = createBoard();
    dropInterval = 1000;
    dropAccum = 0;
    gameOver = false;
    setScore(0);
    setLines(0);
    setLevel(1);
    paused = false;
    callbacks.onPauseChange(false);
    next = randomPiece();
    spawn();
    draw();
  }
  // ── Input, aislado por instancia ──
  const GAME_KEYS = new Set([
    "ArrowLeft",
    "ArrowRight",
    "ArrowDown",
    "ArrowUp",
    "Space",
  ]);
  /** Único camino de entrada para teclado y táctil: aplica una acción discreta. */
  function applyAction(action: GameAction) {
    if (paused || gameOver) return;
    switch (action) {
      case "left":
        if (!collide(current.shape, current.x - 1, current.y)) current.x--;
        break;
      case "right":
        if (!collide(current.shape, current.x + 1, current.y)) current.x++;
        break;
      case "down":
        softDrop();
        break;
      case "up":
      case "a":
        tryRotate();
        break;
      case "b":
        hardDrop();
        break;
    }
  }
  const CODE_TO_ACTION: Partial<Record<string, GameAction>> = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowDown: "down",
    ArrowUp: "up",
    KeyX: "a",
    Space: "b",
  };
  function onKeyDown(e: KeyboardEvent) {
    if (GAME_KEYS.has(e.code)) e.preventDefault(); // evita que la página scrollee mientras se juega
    if (e.code === "KeyP") {
      setPausedInternal(!paused);
      return;
    }
    const action = CODE_TO_ACTION[e.code];
    if (action) applyAction(action);
  }
  window.addEventListener("keydown", onKeyDown);
  // ── Loop ──
  let rafId: number | null = null;
  let lastTime: number | null = null;
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    if (gameOver || paused) {
      lastTime = ts;
      return;
    }
    const dt = lastTime === null ? 0 : ts - lastTime;
    lastTime = ts;
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) {
        current.y++;
      } else {
        lockPiece();
      }
    }
    draw();
  }
  init();
  rafId = requestAnimationFrame(loop);
  return {
    setPaused(value: boolean) {
      setPausedInternal(value);
    },
    forceGameOver() {
      if (gameOver) return;
      endGame();
    },
    restart() {
      init();
    },
    resize(width: number, height: number) {
      boardW = width;
      boardH = height;
      draw();
      drawNext();
    },
    pressAction(action: GameAction, isPressed: boolean) {
      if (!isPressed) return;
      applyAction(action);
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
