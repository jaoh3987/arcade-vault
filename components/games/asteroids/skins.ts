import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
/**
 * Paleta de color de Asteroids. Cada rol nombra una responsabilidad de
 * dibujo (nunca una entidad concreta), para que el motor no dependa de
 * literales inline. `particle` es una función porque su alpha es dinámico
 * (se desvanece con el tiempo de vida restante de cada chispa).
 */
export interface AsteroidsPalette {
  /** Fondo del área de juego (se repinta cada frame). */
  background: string;
  /** Contorno de la nave del jugador. */
  ship: string;
  /** Llama del propulsor, visible mientras la nave acelera. */
  thruster: string;
  /** Relleno de los proyectiles disparados por la nave. */
  bullet: string;
  /** Contorno de los asteroides. */
  asteroid: string;
  /** Power-up de disparo triple: contorno del marco pulsante y texto "3x". */
  powerUp: string;
  /** Color de las partículas de explosión; recibe el alpha (0-1) restante. */
  particle(alpha: number): string;
  /** Resplandor (shadowBlur, en px de canvas base) de nave/disparos/asteroides/partículas. 0 = sin resplandor. */
  glow: number;
  /** Multiplicador de la longitud de la estela que dibuja cada partícula al desvanecerse. */
  trailLength: number;
}
/**
 * Las 3 paletas jugables. `clasico` reproduce exactamente los literales que
 * tenía el motor antes de esta migración (blanco/negro con destello naranja
 * de propulsor y power-up cian) — es la base de comparación para verificar
 * que ningún otro skin rompe la legibilidad.
 */
export const ASTEROIDS_SKINS: Record<SkinId, AsteroidsPalette> = {
  clasico: {
    background: "#000",
    ship: "#fff",
    thruster: "rgba(255, 130, 0, 0.85)",
    bullet: "#fff",
    asteroid: "#fff",
    powerUp: "#0ff",
    particle: (alpha) => `rgba(255,255,255,${alpha.toFixed(2)})`,
    glow: 0,
    trailLength: 1,
  },
  neon: {
    background: "#02010a",
    ship: "#00f5ff",
    thruster: "rgba(255, 140, 0, 0.95)",
    bullet: "#f5ff00",
    asteroid: "#ff006e",
    powerUp: "#39ff14",
    particle: (alpha) => `rgba(0, 245, 255, ${alpha.toFixed(2)})`,
    glow: 18,
    trailLength: 2.6,
  },
  retro: {
    background: "#000",
    ship: "#33ff33",
    thruster: "rgba(255, 153, 0, 0.85)",
    bullet: "#ffcc00",
    asteroid: "#22cc22",
    powerUp: "#ffcc00",
    particle: (alpha) => `rgba(51, 255, 51, ${alpha.toFixed(2)})`,
    glow: 4,
    trailLength: 1.3,
  },
};
/** Resuelve la paleta activa; cae a `clasico` ante un id desconocido. */
export function getAsteroidsPalette(skin: SkinId): AsteroidsPalette {
  return ASTEROIDS_SKINS[skin] ?? ASTEROIDS_SKINS[DEFAULT_SKIN];
}
