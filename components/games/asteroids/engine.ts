/**
 * Motor de Asteroids, portado de references/started-games/02-asteroids/game.js.
 *
 * A diferencia del original (variables/listeners globales, HUD dibujado en el
 * canvas), este motor vive encapsulado por instancia: no toca `document`, no
 * agrega listeners fuera de su propio ciclo de vida, y no dibuja HUD ni
 * overlays — solo la escena de juego. El estado (score, vidas, nivel, power-up,
 * fin de partida) se comunica a quien lo use vía `callbacks`.
 */
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
import { getAsteroidsPalette, type AsteroidsPalette } from "./skins";
import type { GameAction } from "@/components/games/gamepad/actions";
/** Callbacks invocados cuando cambia el estado observable del juego. */
export interface AsteroidsCallbacks {
  onScoreChange(score: number): void;
  onLivesChange(lives: number): void;
  onLevelChange(level: number): void;
  /** Segundos restantes de disparo triple; 0 significa inactivo. */
  onTripleShotChange(secondsLeft: number): void;
  onGameOver(finalScore: number): void;
}
/** Controles expuestos hacia quien monta el motor (el wrapper de React). */
export interface AsteroidsHandle {
  setPaused(paused: boolean): void;
  forceGameOver(): void;
  restart(): void;
  /** Reescala el mundo en curso a una nueva resolución del canvas, manteniendo la partida. */
  resize(width: number, height: number): void;
  /** Cambia la paleta de color activa. Nunca reinicia la partida en curso. */
  setSkin(skin: SkinId): void;
  /** Aplica una acción del mando táctil, equivalente a una tecla del juego. */
  pressAction(action: GameAction, pressed: boolean): void;
  /** Cancela el loop y remueve los listeners. Llamar siempre al desmontar. */
  destroy(): void;
}
type GameState = "playing" | "dead" | "gameover";
// Constante base, tal como en el juego original (canvas 800x600). El alto se
// deriva siempre del ancho asumiendo que el contenedor mantiene el aspecto 4:3.
const BASE_W = 800;
const POINTS = [0, 100, 50, 20]; // por tamaño 1, 2, 3 — no escala con el tamaño del canvas
const POWERUP_DROP_CHANCE = 0.15;
const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;
const ROT_SPEED = 3.5; // rad/s — no escala
const DRAG = 0.987; // no escala
interface Physics {
  shipRadius: number;
  thrust: number;
  nose: number;
  bulletSpeed: number;
  bulletRadius: number;
  radii: number[]; // por tamaño de asteroide
  speeds: number[]; // por tamaño de asteroide
  safeDist: number;
  powerupRadius: number;
  powerupSpeedMin: number;
  powerupSpeedMax: number;
  particleSpeedMin: number;
  particleSpeedMax: number;
}
function computePhysics(scale: number): Physics {
  return {
    shipRadius: 12 * scale,
    thrust: 260 * scale,
    nose: 21 * scale,
    bulletSpeed: 520 * scale,
    bulletRadius: 2 * scale,
    radii: [0, 16 * scale, 30 * scale, 50 * scale],
    speeds: [0, 85 * scale, 55 * scale, 32 * scale],
    safeDist: 130 * scale,
    powerupRadius: 12 * scale,
    powerupSpeedMin: 20 * scale,
    powerupSpeedMax: 40 * scale,
    particleSpeedMin: 30 * scale,
    particleSpeedMax: 130 * scale,
  };
}
const wrap = (v: number, max: number) => ((v % max) + max) % max;
// Distancia al cuadrado: mismo resultado de comparación que `dist(a, b) < r`
// escrito como `distSq(a, b) < r * r`, pero sin la raíz cuadrada de Math.hypot.
// Usado en los chequeos de colisión del hot loop (bullet↔asteroid,
// ship↔asteroid, ship↔powerUp), donde solo importa el orden relativo a un
// radio, nunca la distancia real.
const distSq = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
};
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));
/**
 * Compacta un array in-place descartando las entidades con `dead === true`,
 * en vez de `arr = arr.filter(...)` (que reasigna un array nuevo cada frame).
 * Evita una asignación + recolección de basura por frame y por lista de
 * entidades (bullets, particles, powerUps, asteroids); el resultado final es
 * idéntico al de `filter`, solo cambia cómo se llega a él.
 */
function compactAlive<T extends { dead: boolean }>(arr: T[]): void {
  let write = 0;
  for (let read = 0; read < arr.length; read++) {
    if (!arr[read].dead) arr[write++] = arr[read];
  }
  arr.length = write;
}
/** Reescala posición/velocidad/radio de una entidad tras un `resize` del canvas. */
function rescaleEntity(
  o: { x: number; y: number; vx?: number; vy?: number; radius?: number },
  ratio: number,
) {
  o.x *= ratio;
  o.y *= ratio;
  if (o.vx !== undefined) o.vx *= ratio;
  if (o.vy !== undefined) o.vy *= ratio;
  if (o.radius !== undefined) o.radius *= ratio;
}
export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
  initialSkin: SkinId = DEFAULT_SKIN,
): AsteroidsHandle {
  const ctx = canvas.getContext("2d")!;
  let W = canvas.width;
  let H = canvas.height;
  let scale = W / BASE_W;
  let phys = computePhysics(scale);
  // Paleta activa, viva en el closure junto al resto del estado de partida
  // (nunca como global de módulo). `setSkin` solo reasigna esta referencia.
  let palette: AsteroidsPalette = getAsteroidsPalette(initialSkin);
  // ── Input, aislado por instancia ──
  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};
  const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space"]);
  /** Único camino de entrada para teclado y táctil: aplica una pulsación por código de tecla. */
  function applyPress(code: string, isPressed: boolean) {
    if (!keys[code] && isPressed) justPressed[code] = true;
    keys[code] = isPressed;
  }
  function onKeyDown(e: KeyboardEvent) {
    if (GAME_KEYS.has(e.code)) e.preventDefault(); // evita que la página scrollee mientras se juega
    applyPress(e.code, true);
  }
  function onKeyUp(e: KeyboardEvent) {
    applyPress(e.code, false);
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  // Mapa acción táctil → código de tecla, para reusar `applyPress` desde el mando.
  const ACTION_TO_CODE: Record<GameAction, string | null> = {
    left: "ArrowLeft",
    right: "ArrowRight",
    up: "ArrowUp",
    down: null,
    a: "Space",
    b: null,
  };
  function pressed(code: string) {
    const val = justPressed[code];
    justPressed[code] = false;
    return val;
  }
  // ── Entidades ──
  class Bullet {
    x: number;
    y: number;
    vx: number;
    vy: number;
    ttl = 1.1;
    radius: number;
    dead = false;
    constructor(x: number, y: number, angle: number) {
      this.x = x;
      this.y = y;
      this.vx = Math.cos(angle) * phys.bulletSpeed;
      this.vy = Math.sin(angle) * phys.bulletSpeed;
      this.radius = phys.bulletRadius;
    }
    update(dt: number) {
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
      this.ttl -= dt;
      if (this.ttl <= 0) this.dead = true;
    }
    draw() {
      ctx.shadowColor = palette.bullet;
      ctx.shadowBlur = palette.glow;
      ctx.fillStyle = palette.bullet;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  class Asteroid {
    x: number;
    y: number;
    size: number;
    radius: number;
    dead = false;
    vx: number;
    vy: number;
    rotSpeed: number;
    rot: number;
    verts: [number, number][];
    constructor(x: number, y: number, size = 3) {
      this.x = x;
      this.y = y;
      this.size = size;
      this.radius = phys.radii[size];
      const angle = rand(0, Math.PI * 2);
      const speed = phys.speeds[size] + rand(-15, 15) * scale;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.rotSpeed = rand(-1.2, 1.2);
      this.rot = rand(0, Math.PI * 2);
      const n = randInt(8, 13);
      this.verts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = this.radius * rand(0.6, 1.0);
        this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
    }
    update(dt: number) {
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
      this.rot += this.rotSpeed * dt;
    }
    split(): Asteroid[] {
      if (this.size <= 1) return [];
      return [
        new Asteroid(this.x, this.y, this.size - 1),
        new Asteroid(this.x, this.y, this.size - 1),
      ];
    }
    draw() {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rot);
      ctx.strokeStyle = palette.asteroid;
      ctx.shadowColor = palette.asteroid;
      ctx.shadowBlur = palette.glow;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(this.verts[0][0], this.verts[0][1]);
      for (let i = 1; i < this.verts.length; i++)
        ctx.lineTo(this.verts[i][0], this.verts[i][1]);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }
  class PowerUp {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius = phys.powerupRadius;
    ttl = POWERUP_TTL;
    dead = false;
    constructor(x: number, y: number) {
      this.x = x;
      this.y = y;
      const angle = rand(0, Math.PI * 2);
      const speed = rand(phys.powerupSpeedMin, phys.powerupSpeedMax);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
    }
    update(dt: number) {
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
      this.ttl -= dt;
      if (this.ttl <= 0) this.dead = true;
    }
    draw() {
      if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
      const pulse = 0.85 + Math.sin(performance.now() / 150) * 0.15;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = palette.powerUp;
      ctx.shadowColor = palette.powerUp;
      ctx.shadowBlur = palette.glow;
      ctx.lineWidth = 2;
      const r = this.radius * pulse;
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
      ctx.fillStyle = palette.powerUp;
      ctx.shadowColor = palette.powerUp;
      ctx.shadowBlur = palette.glow;
      ctx.font = `bold ${Math.round(12 * scale)}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("3x", this.x, this.y);
      ctx.shadowBlur = 0;
    }
  }
  class Ship {
    x = 0;
    y = 0;
    angle = -Math.PI / 2;
    vx = 0;
    vy = 0;
    radius = phys.shipRadius;
    thrusting = false;
    invincible = 3;
    shootCooldown = 0;
    tripleShot = 0;
    dead = false;
    constructor() {
      this.reset();
    }
    reset() {
      this.x = W / 2;
      this.y = H / 2;
      this.angle = -Math.PI / 2;
      this.vx = 0;
      this.vy = 0;
      this.radius = phys.shipRadius;
      this.thrusting = false;
      this.invincible = 3;
      this.shootCooldown = 0;
      this.dead = false;
    }
    update(dt: number) {
      if (this.dead) return;
      if (this.invincible > 0) this.invincible -= dt;
      if (this.shootCooldown > 0) this.shootCooldown -= dt;
      if (this.tripleShot > 0) {
        this.tripleShot -= dt;
        callbacks.onTripleShotChange(Math.max(this.tripleShot, 0));
      }
      if (keys["ArrowLeft"]) this.angle -= ROT_SPEED * dt;
      if (keys["ArrowRight"]) this.angle += ROT_SPEED * dt;
      this.thrusting = !!keys["ArrowUp"];
      if (this.thrusting) {
        this.vx += Math.cos(this.angle) * phys.thrust * dt;
        this.vy += Math.sin(this.angle) * phys.thrust * dt;
      }
      this.vx *= DRAG;
      this.vy *= DRAG;
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
    }
    tryShoot(): Bullet[] {
      if (this.shootCooldown > 0 || this.dead) return [];
      this.shootCooldown = 0.2;
      const ox = this.x + Math.cos(this.angle) * phys.nose;
      const oy = this.y + Math.sin(this.angle) * phys.nose;
      if (this.tripleShot > 0) {
        return [
          new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
          new Bullet(ox, oy, this.angle),
          new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
        ];
      }
      return [new Bullet(ox, oy, this.angle)];
    }
    draw() {
      if (this.dead) return;
      if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
        return;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);
      ctx.scale(scale, scale);
      ctx.strokeStyle = palette.ship;
      ctx.shadowColor = palette.ship;
      ctx.shadowBlur = palette.glow;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-12, -9);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-12, 9);
      ctx.closePath();
      ctx.stroke();
      if (this.thrusting && Math.random() > 0.35) {
        ctx.beginPath();
        ctx.moveTo(-8, -4);
        ctx.lineTo(-8 - rand(6, 14) * palette.trailLength, 0);
        ctx.lineTo(-8, 4);
        ctx.strokeStyle = palette.thruster;
        ctx.shadowColor = palette.thruster;
        ctx.shadowBlur = palette.glow;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  class Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    ttl: number;
    dead = false;
    constructor(x: number, y: number) {
      this.x = x;
      this.y = y;
      const angle = rand(0, Math.PI * 2);
      const speed = rand(phys.particleSpeedMin, phys.particleSpeedMax);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.life = rand(0.4, 1.1);
      this.ttl = this.life;
    }
    update(dt: number) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.ttl -= dt;
      if (this.ttl <= 0) this.dead = true;
    }
    draw() {
      const alpha = this.ttl / this.life;
      const color = palette.particle(alpha);
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = palette.glow * alpha;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(
        this.x - this.vx * 0.05 * palette.trailLength,
        this.y - this.vy * 0.05 * palette.trailLength,
      );
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }
  // ── Estado de partida ──
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: GameState = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;
  let paused = false;
  function spawnAsteroids(count: number) {
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < phys.safeDist);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }
  function setScore(next: number) {
    score = next;
    callbacks.onScoreChange(score);
  }
  function setLives(next: number) {
    lives = next;
    callbacks.onLivesChange(lives);
  }
  function setLevel(next: number) {
    level = next;
    callbacks.onLevelChange(level);
  }
  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    state = "playing";
    setScore(0);
    setLives(3);
    setLevel(1);
    callbacks.onTripleShotChange(0);
    spawnAsteroids(4);
  }
  function nextLevel() {
    setLevel(level + 1);
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }
  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }
  function triggerGameOver() {
    if (state === "gameover") return;
    state = "gameover";
    callbacks.onGameOver(score);
  }
  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    setLives(lives - 1);
    if (lives <= 0) {
      triggerGameOver();
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }
  function update(dt: number) {
    if (state === "gameover") return;
    if (state === "dead") {
      deadTimer -= dt;
      particles.forEach((p) => p.update(dt));
      compactAlive(particles);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }
    if (pressed("Space")) {
      bullets.push(...ship.tryShoot());
    }
    ship.update(dt);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));
    compactAlive(bullets);
    compactAlive(particles);
    compactAlive(powerUps);
    for (const p of powerUps) {
      const rr = ship.radius + p.radius;
      if (distSq(ship, p) < rr * rr) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
        callbacks.onTripleShotChange(POWERUP_DURATION);
      }
    }
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && distSq(b, a) < a.radius * a.radius) {
          b.dead = true;
          a.dead = true;
          setScore(score + POINTS[a.size]);
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    compactAlive(asteroids);
    asteroids.push(...newAsteroids);
    compactAlive(bullets);
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        const rr = ship.radius + a.radius * 0.82;
        if (distSq(ship, a) < rr * rr) {
          killShip();
          break;
        }
      }
    }
    if (asteroids.length === 0) nextLevel();
  }
  function draw() {
    ctx.shadowBlur = 0;
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, W, H);
    particles.forEach((p) => p.draw());
    asteroids.forEach((a) => a.draw());
    powerUps.forEach((p) => p.draw());
    bullets.forEach((b) => b.draw());
    ship.draw();
  }
  // ── Loop ──
  let rafId: number | null = null;
  let lastTime: number | null = null;
  // Mientras está en pausa la escena no cambia, así que no hay nada nuevo que
  // pintar: `drawnPausedFrame` evita repetir el mismo `draw()` en cada rAF
  // (~60-100+ veces por segundo) mientras `paused` se mantiene `true`. Se
  // resetea a `false` en `setPaused` para forzar exactamente un redibujado al
  // pausar (por si el frame previo quedó a mitad de una transición) y al
  // reanudar el loop vuelve a dibujar todos los frames con normalidad.
  let drawnPausedFrame = false;
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    if (!paused) {
      update(dt);
      draw();
    } else if (!drawnPausedFrame) {
      draw();
      drawnPausedFrame = true;
    }
  }
  initGame();
  rafId = requestAnimationFrame(loop);
  return {
    setPaused(next: boolean) {
      paused = next;
      drawnPausedFrame = false;
    },
    forceGameOver() {
      if (state === "gameover") return;
      explode(ship.x, ship.y, 14);
      ship.dead = true;
      triggerGameOver();
    },
    restart() {
      paused = false;
      initGame();
    },
    resize(newW: number, newH: number) {
      const ratio = newW / W;
      W = newW;
      H = newH;
      scale *= ratio;
      phys = computePhysics(scale);
      rescaleEntity(ship, ratio);
      bullets.forEach((b) => rescaleEntity(b, ratio));
      particles.forEach((p) => rescaleEntity(p, ratio));
      powerUps.forEach((p) => rescaleEntity(p, ratio));
      asteroids.forEach((a) => {
        rescaleEntity(a, ratio);
        a.verts = a.verts.map(([vx, vy]) => [vx * ratio, vy * ratio]);
      });
    },
    setSkin(skin: SkinId) {
      // Solo reasigna la paleta activa en el closure — nunca toca partida,
      // score, vidas ni nivel.
      palette = getAsteroidsPalette(skin);
    },
    pressAction(action: GameAction, isPressed: boolean) {
      const code = ACTION_TO_CODE[action];
      if (code) applyPress(code, isPressed);
    },
    destroy() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
