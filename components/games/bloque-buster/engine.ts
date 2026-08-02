/**
 * Motor de Bloque Buster (Arkanoid), portado de
 * references/started-games/04-arkanoid/{game.js,levels.js,assets/spritesheet.js}.
 *
 * Igual que los motores de Asteroids/Tetris: vive encapsulado por instancia
 * (sin variables/listeners globales fuera de su propio ciclo de vida) y no
 * dibuja HUD ni overlays (ni el de pausa con salto de nivel del original) —
 * solo la escena de juego. El estado observable (score, vidas, nivel, pausa,
 * fin de partida) se comunica vía `callbacks`.
 *
 * La física corre en el espacio lógico fijo 800x600 del original (sin
 * reescalar constantes); solo el dibujado se escala vía `ctx.scale` según el
 * tamaño renderizado del canvas, así el balance del juego nunca cambia con un
 * resize.
 */
import type { GameAction } from "@/components/games/gamepad/actions";
/** Callbacks invocados cuando cambia el estado observable del juego. */
export interface ArkanoidCallbacks {
  onScoreChange(score: number): void;
  onLivesChange(lives: number): void;
  onLevelChange(level: number): void;
  /** Disparado también cuando la pausa se activa/desactiva con `P`/`Escape`. */
  onPauseChange(paused: boolean): void;
  /** Cubre tanto perder las 3 vidas como completar el nivel 5. */
  onGameOver(finalScore: number): void;
}
/** Controles expuestos hacia quien monta el motor (el wrapper de React). */
export interface ArkanoidHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  /** Reescala el dibujado a una nueva resolución del canvas, manteniendo la partida. */
  resize(width: number, height: number): void;
  /** Aplica una acción del mando táctil, equivalente a una tecla del juego. */
  pressAction(action: GameAction, pressed: boolean): void;
  /** Cancela el loop, remueve listeners y detiene una carga de imagen pendiente. */
  destroy(): void;
}
type GameState = "playing" | "gameover" | "win";
// Espacio lógico fijo del original (canvas 800x600, aspecto 4:3).
const BASE_W = 800;
const BASE_H = 600;
const PADDLE_SPEED = 400;
const BLOCK_COLS = 10;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_ORIGIN_X = (BASE_W - BLOCK_COLS * BLOCK_W) / 2;
const BLOCKS_ORIGIN_Y = 80;
const BASE_BALL_VX = 200;
const BASE_BALL_VY = -300;
const EXPLOSION_DURATION = 150;
interface SpriteFrame {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}
type BlockColor =
  "gray" | "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";
// Coordenadas del spritesheet, portadas tal cual de assets/spritesheet.js.
const SPRITES: {
  paddle: SpriteFrame;
  ball: SpriteFrame;
  blocks: Record<BlockColor, SpriteFrame>;
} = {
  paddle: { sx: 32, sy: 112, sw: 162, sh: 14 },
  ball: { sx: 32, sy: 32, sw: 16, sh: 16 },
  blocks: {
    gray: { sx: 32, sy: 288, sw: 32, sh: 16 },
    red: { sx: 32, sy: 176, sw: 32, sh: 16 },
    yellow: { sx: 32, sy: 240, sw: 32, sh: 16 },
    cyan: { sx: 32, sy: 192, sw: 32, sh: 16 },
    magenta: { sx: 32, sy: 224, sw: 32, sh: 16 },
    hotpink: { sx: 32, sy: 256, sw: 32, sh: 16 },
    green: { sx: 32, sy: 208, sw: 32, sh: 16 },
  },
};
const EXPLOSION_FRAMES: Record<BlockColor, SpriteFrame[]> = {
  red: [
    { sx: 256, sy: 176, sw: 32, sh: 16 },
    { sx: 288, sy: 176, sw: 32, sh: 16 },
    { sx: 320, sy: 176, sw: 32, sh: 16 },
    { sx: 352, sy: 176, sw: 32, sh: 16 },
  ],
  cyan: [
    { sx: 256, sy: 192, sw: 32, sh: 16 },
    { sx: 288, sy: 192, sw: 32, sh: 16 },
    { sx: 320, sy: 192, sw: 32, sh: 16 },
    { sx: 352, sy: 192, sw: 32, sh: 16 },
  ],
  green: [
    { sx: 256, sy: 208, sw: 32, sh: 16 },
    { sx: 288, sy: 208, sw: 32, sh: 16 },
    { sx: 320, sy: 208, sw: 32, sh: 16 },
    { sx: 352, sy: 208, sw: 32, sh: 16 },
  ],
  magenta: [
    { sx: 256, sy: 224, sw: 32, sh: 16 },
    { sx: 288, sy: 224, sw: 32, sh: 16 },
    { sx: 320, sy: 224, sw: 32, sh: 16 },
    { sx: 352, sy: 224, sw: 32, sh: 16 },
  ],
  yellow: [
    { sx: 256, sy: 240, sw: 32, sh: 16 },
    { sx: 288, sy: 240, sw: 32, sh: 16 },
    { sx: 320, sy: 240, sw: 32, sh: 16 },
    { sx: 352, sy: 240, sw: 32, sh: 16 },
  ],
  hotpink: [
    { sx: 256, sy: 256, sw: 32, sh: 16 },
    { sx: 288, sy: 256, sw: 32, sh: 16 },
    { sx: 320, sy: 256, sw: 32, sh: 16 },
    { sx: 352, sy: 256, sw: 32, sh: 16 },
  ],
  gray: [
    { sx: 256, sy: 176, sw: 32, sh: 16 },
    { sx: 288, sy: 176, sw: 32, sh: 16 },
    { sx: 320, sy: 176, sw: 32, sh: 16 },
    { sx: 352, sy: 176, sw: 32, sh: 16 },
  ],
};
interface Level {
  speed: number;
  blocks: { col: number; row: number; color: BlockColor }[];
}
// Layouts de los 5 niveles, portados tal cual de levels.js.
const LEVELS: Level[] = (() => {
  const rowColors1: BlockColor[] = [
    "red",
    "yellow",
    "cyan",
    "magenta",
    "hotpink",
    "green",
  ];
  const rowColors2: BlockColor[] = [
    "gray",
    "cyan",
    "hotpink",
    "yellow",
    "magenta",
    "green",
  ];
  const rowColors4: BlockColor[] = [
    "cyan",
    "magenta",
    "green",
    "yellow",
    "hotpink",
    "red",
  ];
  const l1: Level["blocks"] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++)
      l1.push({ col, row, color: rowColors1[row] });
  const l2: Level["blocks"] = [];
  const pyStart = [4, 3, 2, 1, 0, 0];
  const pyEnd = [5, 6, 7, 8, 9, 9];
  for (let row = 0; row < 6; row++)
    for (let col = pyStart[row]; col <= pyEnd[row]; col++)
      l2.push({ col, row, color: rowColors2[row] });
  const l3: Level["blocks"] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++)
      if ((col + row) % 2 === 0)
        l3.push({ col, row, color: row < 3 ? "yellow" : "magenta" });
  const gaps4 = [
    [2, 5, 8],
    [0, 4, 7, 9],
    [1, 3, 6],
    [2, 5, 8, 9],
    [0, 4, 7],
    [1, 3, 6, 9],
  ];
  const l4: Level["blocks"] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++)
      if (!gaps4[row].includes(col))
        l4.push({ col, row, color: rowColors4[row] });
  const l5: Level["blocks"] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++) {
      const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
      const isCross = col === 4 || row === 2;
      if (isFrame || isCross)
        l5.push({ col, row, color: isCross && !isFrame ? "hotpink" : "cyan" });
    }
  return [
    { speed: 1.0, blocks: l1 },
    { speed: 1.1, blocks: l2 },
    { speed: 1.21, blocks: l3 },
    { speed: 1.33, blocks: l4 },
    { speed: 1.46, blocks: l5 },
  ];
})();
interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  alive: boolean;
}
interface Explosion {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  elapsed: number;
}
export function createArkanoidEngine(
  canvas: HTMLCanvasElement,
  callbacks: ArkanoidCallbacks,
): ArkanoidHandle {
  const ctx = canvas.getContext("2d")!;
  // Factor de escala entre el tamaño renderizado y el espacio lógico 800x600.
  let scale = canvas.width / BASE_W;
  // ── Carga del spritesheet (aislada por instancia, sin globals de módulo) ──
  let ssImg: HTMLImageElement | null = null;
  let ssLoaded = false;
  const spriteImg = new Image();
  spriteImg.onload = () => {
    ssImg = spriteImg;
    ssLoaded = true;
    start();
  };
  spriteImg.onerror = () => {
    console.error("No se pudo cargar el spritesheet de Bloque Buster");
  };
  spriteImg.src = "/games/bloque-buster/spritesheet-breakout.png";
  function drawSprite(
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    if (!ssLoaded || !ssImg) return;
    const sp = name.startsWith("block_")
      ? SPRITES.blocks[name.slice(6) as BlockColor]
      : SPRITES[name as "paddle" | "ball"];
    if (!sp) return;
    ctx.drawImage(ssImg, sp.sx, sp.sy, sp.sw, sp.sh, x, y, w, h);
  }
  function drawFrame(
    frame: SpriteFrame,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    if (!ssLoaded || !ssImg) return;
    ctx.drawImage(ssImg, frame.sx, frame.sy, frame.sw, frame.sh, x, y, w, h);
  }
  // ── Audio (aislado por instancia) ──
  const bounceSound = new Audio("/games/bloque-buster/sounds/ball-bounce.mp3");
  const breakSound = new Audio("/games/bloque-buster/sounds/break-sound.mp3");
  /** Reproduce un efecto sin bloquear la partida si el navegador rechaza el autoplay. */
  function playSound(base: HTMLAudioElement) {
    const node = base.cloneNode(true) as HTMLAudioElement;
    node.play().catch(() => {});
  }
  // ── Input, aislado por instancia ──
  const keys: Record<string, boolean> = { ArrowLeft: false, ArrowRight: false };
  /** Único camino de entrada para teclado y táctil: aplica una pulsación por tecla. */
  function applyPress(key: string, isPressed: boolean) {
    if (key in keys) keys[key] = isPressed;
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
    applyPress(e.key, true);
    if (
      (e.key === "p" || e.key === "P" || e.key === "Escape") &&
      state === "playing"
    ) {
      applyPaused(!paused);
    }
  }
  function onKeyUp(e: KeyboardEvent) {
    applyPress(e.key, false);
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  // Mapa acción táctil → tecla, para reusar `applyPress` desde el mando.
  const ACTION_TO_KEY: Record<GameAction, string | null> = {
    left: "ArrowLeft",
    right: "ArrowRight",
    up: null,
    down: null,
    a: null,
    b: null,
  };
  // ── Estado de partida (espacio lógico 800x600, igual que el original) ──
  const paddle = { x: 0, y: 560, w: 81, h: 14 };
  const ball = { x: 0, y: 0, w: 16, h: 16, vx: BASE_BALL_VX, vy: BASE_BALL_VY };
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let lives = 3;
  let score = 0;
  let state: GameState = "playing";
  let currentLevel = 1;
  let paused = false;
  function setScore(next: number) {
    score = next;
    callbacks.onScoreChange(score);
  }
  function setLives(next: number) {
    lives = next;
    callbacks.onLivesChange(lives);
  }
  function setLevelNum(next: number) {
    currentLevel = next;
    callbacks.onLevelChange(currentLevel);
  }
  function applyPaused(next: boolean) {
    if (paused === next) return;
    paused = next;
    // Al pausar, todavía falta dibujar el frame "congelado" una vez; el loop
    // lo hace y luego deja de invocar `draw()` mientras siga en pausa.
    if (paused) needsDraw = true;
    callbacks.onPauseChange(paused);
  }
  function initPaddle() {
    paddle.x = (BASE_W - paddle.w) / 2;
  }
  function initBall() {
    const speed = LEVELS[currentLevel - 1].speed;
    ball.x = paddle.x + (paddle.w - ball.w) / 2;
    ball.y = paddle.y - ball.h;
    ball.vx = BASE_BALL_VX * speed;
    ball.vy = BASE_BALL_VY * speed;
  }
  function loadLevel(n: number) {
    setLevelNum(n);
    const level = LEVELS[n - 1];
    blocks = level.blocks.map((b) => ({
      x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
      y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
      w: BLOCK_W,
      h: BLOCK_H,
      color: b.color,
      alive: true,
    }));
    explosions = [];
    initBall();
  }
  function collideAABB(block: Block) {
    return (
      ball.x < block.x + block.w &&
      ball.x + ball.w > block.x &&
      ball.y < block.y + block.h &&
      ball.y + ball.h > block.y
    );
  }
  function triggerGameOver() {
    if (state === "gameover") return;
    state = "gameover";
    callbacks.onGameOver(score);
  }
  function triggerWin() {
    if (state === "win") return;
    state = "win";
    // Completar el nivel 5 termina la partida igual que perder las 3 vidas.
    callbacks.onGameOver(score);
  }
  function update(dt: number) {
    if (state !== "playing") return;
    if (keys.ArrowLeft) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
    if (keys.ArrowRight)
      paddle.x = Math.min(BASE_W - paddle.w, paddle.x + PADDLE_SPEED * dt);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
      playSound(bounceSound);
    }
    if (ball.x + ball.w >= BASE_W) {
      ball.x = BASE_W - ball.w;
      ball.vx = -Math.abs(ball.vx);
      playSound(bounceSound);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
      playSound(bounceSound);
    }
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
      playSound(bounceSound);
    }
    for (const block of blocks) {
      if (!block.alive) continue;
      if (collideAABB(block)) {
        block.alive = false;
        explosions.push({
          x: block.x,
          y: block.y,
          w: block.w,
          h: block.h,
          color: block.color,
          elapsed: 0,
        });
        setScore(score + 10);
        ball.vy = -ball.vy;
        playSound(breakSound);
        if (blocks.every((b) => !b.alive)) {
          if (currentLevel < 5) loadLevel(currentLevel + 1);
          else triggerWin();
        }
        break; // un bloque por frame, igual que el original
      }
    }
    for (const exp of explosions) exp.elapsed += dt * 1000;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);
    if (ball.y > BASE_H) {
      const next = lives - 1;
      if (next <= 0) {
        setLives(0);
        triggerGameOver();
      } else {
        setLives(next);
        initBall();
      }
    }
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(scale, scale);
    for (const block of blocks) {
      if (block.alive)
        drawSprite(`block_${block.color}`, block.x, block.y, block.w, block.h);
    }
    for (const exp of explosions) {
      const frameIndex = Math.min(
        Math.floor((exp.elapsed / EXPLOSION_DURATION) * 4),
        3,
      );
      drawFrame(
        EXPLOSION_FRAMES[exp.color][frameIndex],
        exp.x,
        exp.y,
        exp.w,
        exp.h,
      );
    }
    drawSprite("paddle", paddle.x, paddle.y, paddle.w, paddle.h);
    drawSprite("ball", ball.x, ball.y, ball.w, ball.h);
    ctx.restore();
  }
  function initGame() {
    state = "playing";
    applyPaused(false);
    setScore(0);
    setLives(3);
    initPaddle();
    loadLevel(1);
  }
  // ── Loop, arrancado recién cuando el spritesheet termina de cargar ──
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let started = false;
  let destroyed = false;
  // Mientras está en pausa la escena no cambia, así que solo hace falta un
  // `draw()` más al entrar en pausa (para "congelar" el frame visible);
  // los siguientes frames del rAF se saltan el dibujado hasta reanudar.
  let needsDraw = true;
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    if (!paused) {
      update(dt);
      draw();
    } else if (needsDraw) {
      draw();
      needsDraw = false;
    }
  }
  function start() {
    if (destroyed || started) return;
    started = true;
    initGame();
    rafId = requestAnimationFrame(loop);
  }
  if (ssLoaded) start();
  return {
    setPaused(next: boolean) {
      applyPaused(next);
    },
    forceGameOver() {
      if (state === "gameover") return;
      triggerGameOver();
    },
    restart() {
      initGame();
    },
    resize(newW: number) {
      scale = newW / BASE_W;
      // Si el resize ocurre en pausa, el loop no vuelve a llamar `update()`;
      // fuerza un `draw()` más para que el frame congelado refleje la nueva
      // escala en vez de quedar con el tamaño anterior hasta reanudar.
      needsDraw = true;
    },
    pressAction(action: GameAction, isPressed: boolean) {
      const key = ACTION_TO_KEY[action];
      if (key) applyPress(key, isPressed);
    },
    destroy() {
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
