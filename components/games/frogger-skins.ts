import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";
/**
 * Paleta de color de Frogger. `FroggerGame.tsx` es un componente monolítico
 * (motor + render + HUD interno en canvas, por decisión explícita de
 * `specs/game-jam/frogger/01-frogger-core.md`), así que esta paleta no vive
 * junto a un `engine.ts` separado como en los demás juegos — se importa
 * directamente en `FroggerGame.tsx`. Cada rol nombra una responsabilidad de
 * dibujo (nunca una entidad concreta), para que el `draw()` no dependa de
 * literales inline.
 */
export interface FroggerPalette {
  /** Fondo de las filas "muertas" (columnas letales fuera de las bocas) y de la carretera. */
  bgRoad: string;
  /** Fondo de la fila superior de bocas destino, detrás de cada boca vacía. */
  bgGoalRow: string;
  /** Fondo de las filas de río. */
  bgRiver: string;
  /** Fondo de la mediana segura y la fila de salida. */
  bgSafeRow: string;
  /** Relleno de una boca destino aún no alcanzada. */
  goalEmpty: string;
  /** Relleno de una boca destino ya alcanzada en la ronda actual. */
  goalFilled: string;
  /** Borde de cada boca destino. */
  goalBorder: string;
  /** Óvalo que marca una boca ya alcanzada. */
  goalFlag: string;
  /** Colores rotativos (por columna) de los coches. */
  carColors: [string, string, string];
  /** Carrocería del camión. */
  truckBody: string;
  /** Cabina del camión. */
  truckCab: string;
  /** Ruedas de los coches. */
  carWheel: string;
  /** Cuerpo de los troncos. */
  logBody: string;
  /** Vetas (stroke) de los troncos. */
  logGrain: string;
  /** Caparazón de una tortuga visible (no sumergida). */
  turtleBody: string;
  /** Contorno de una tortuga sumergida (semi-transparente, ya incluye el alpha). */
  turtleSubmerged: string;
  /** Cuerpo de la rana. */
  frogBody: string;
  /** Blanco de los ojos de la rana. */
  frogEyeWhite: string;
  /** Pupila de los ojos de la rana. */
  frogEyePupil: string;
  /** Texto del HUD interno (score / nivel). */
  hudText: string;
  /** Punto de vida activo (fila de corazones/puntos del HUD). */
  livesActive: string;
  /** Punto de vida ya perdido. */
  livesInactive: string;
  /** Barra de tiempo restante cuando queda más de 50%. */
  timerHigh: string;
  /** Barra de tiempo restante entre 20% y 50%. */
  timerMid: string;
  /** Barra de tiempo restante por debajo de 20%. */
  timerLow: string;
  /** Resplandor (shadowBlur, px) aplicado a rana / boca alcanzada / vida activa. 0 = sin resplandor. */
  glow: number;
}
/**
 * Las 3 paletas jugables. `clasico` reproduce exactamente los literales que
 * tenía `draw()` antes de esta migración — es la base de comparación para
 * verificar que ningún otro skin rompe la legibilidad.
 */
export const FROGGER_SKINS: Record<SkinId, FroggerPalette> = {
  clasico: {
    bgRoad: "#000000",
    bgGoalRow: "#0a3d1a",
    bgRiver: "#001a33",
    bgSafeRow: "#0a2e0a",
    goalEmpty: "#0a3d1a",
    goalFilled: "#0f5c2e",
    goalBorder: "#d4af37",
    goalFlag: "#00ff88",
    carColors: ["#ff3b3b", "#ffd23b", "#3b7bff"],
    truckBody: "#8a8a8a",
    truckCab: "#555555",
    carWheel: "#111111",
    logBody: "#7a4a24",
    logGrain: "#5a3418",
    turtleBody: "#2ecc71",
    turtleSubmerged: "rgba(0, 255, 136, 0.3)",
    frogBody: "#00ff88",
    frogEyeWhite: "#ffffff",
    frogEyePupil: "#000000",
    hudText: "#ffffff",
    livesActive: "#00ff88",
    livesInactive: "#333333",
    timerHigh: "#00ff88",
    timerMid: "#ffd23b",
    timerLow: "#ff3b3b",
    glow: 0,
  },
  neon: {
    bgRoad: "#060010",
    bgGoalRow: "#001220",
    bgRiver: "#00081f",
    bgSafeRow: "#0d0020",
    goalEmpty: "#001220",
    goalFilled: "#1a0033",
    goalBorder: "#ff00ea",
    goalFlag: "#39ff14",
    carColors: ["#ff2079", "#f5ff00", "#00f5ff"],
    truckBody: "#8a8aff",
    truckCab: "#4d4dcc",
    carWheel: "#020010",
    logBody: "#ff8a00",
    logGrain: "#cc5c00",
    turtleBody: "#39ff14",
    turtleSubmerged: "rgba(57, 255, 20, 0.3)",
    frogBody: "#00f5ff",
    frogEyeWhite: "#ffffff",
    frogEyePupil: "#000000",
    hudText: "#f5ff00",
    livesActive: "#00f5ff",
    livesInactive: "#222233",
    timerHigh: "#39ff14",
    timerMid: "#f5ff00",
    timerLow: "#ff2079",
    glow: 16,
  },
  retro: {
    bgRoad: "#000000",
    bgGoalRow: "#00140a",
    bgRiver: "#001a1a",
    bgSafeRow: "#0a1400",
    goalEmpty: "#00140a",
    goalFilled: "#004d1f",
    goalBorder: "#ffcc00",
    goalFlag: "#33ff33",
    carColors: ["#ffcc00", "#33ff33", "#00cccc"],
    truckBody: "#22cc22",
    truckCab: "#116611",
    carWheel: "#001100",
    logBody: "#996600",
    logGrain: "#664400",
    turtleBody: "#22cc22",
    turtleSubmerged: "rgba(51, 255, 51, 0.25)",
    frogBody: "#33ff33",
    frogEyeWhite: "#ccffcc",
    frogEyePupil: "#001100",
    hudText: "#ffcc00",
    livesActive: "#33ff33",
    livesInactive: "#113311",
    timerHigh: "#33ff33",
    timerMid: "#ffcc00",
    timerLow: "#ff6633",
    glow: 4,
  },
};
/** Resuelve la paleta activa; cae a `clasico` ante un id desconocido. */
export function getFroggerPalette(skin: SkinId): FroggerPalette {
  return FROGGER_SKINS[skin] ?? FROGGER_SKINS[DEFAULT_SKIN];
}
