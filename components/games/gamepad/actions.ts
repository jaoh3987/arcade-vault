/**
 * Vocabulario de acciones compartido por el mando táctil y los 5 motores de juego.
 * Es la única fuente de verdad sobre qué acciones existen y cómo debe comportarse
 * cada botón del mando para cada juego (spec 12).
 */
export type GameAction = "left" | "right" | "up" | "down" | "a" | "b";
/**
 * Cómo responde el mando a una acción mantenida:
 * - "hold":   presión continua (el motor lee estado mantenido)     ej. impulso, pala
 * - "tap":    se dispara una vez al pulsar, sin repetir            ej. rotar, disparar
 * - "repeat": una vez al pulsar y luego auto-repite (DAS/ARR)      ej. mover pieza
 * - "off":    el juego no usa esa acción → botón atenuado e inerte
 */
export type ActionBehavior = "hold" | "tap" | "repeat" | "off";
export interface ActionSpec {
  behavior: ActionBehavior;
  /** Etiqueta corta mostrada en el botón A/B (los de cruceta no llevan). */
  label?: string;
}
export type GameActionMap = Record<GameAction, ActionSpec>;
/** Mapa de acciones "todo apagado", usado cuando `game.id` no está en ACTION_MAPS. */
export const ALL_OFF: GameActionMap = {
  left: { behavior: "off" },
  right: { behavior: "off" },
  up: { behavior: "off" },
  down: { behavior: "off" },
  a: { behavior: "off" },
  b: { behavior: "off" },
};
/** Mapa por `game.id`. Es la única tabla que hay que ampliar al añadir un juego. */
export const ACTION_MAPS: Record<string, GameActionMap> = {
  asteroides: {
    left: { behavior: "hold" },
    right: { behavior: "hold" },
    up: { behavior: "hold" },
    down: { behavior: "off" },
    a: { behavior: "tap", label: "FUEGO" },
    b: { behavior: "off" },
  },
  caida: {
    left: { behavior: "repeat" },
    right: { behavior: "repeat" },
    up: { behavior: "tap" },
    down: { behavior: "repeat" },
    a: { behavior: "tap", label: "GIRAR" },
    b: { behavior: "tap", label: "CAÍDA" },
  },
  "bloque-buster": {
    left: { behavior: "hold" },
    right: { behavior: "hold" },
    up: { behavior: "off" },
    down: { behavior: "off" },
    a: { behavior: "off" },
    b: { behavior: "off" },
  },
  serpentina: {
    left: { behavior: "tap" },
    right: { behavior: "tap" },
    up: { behavior: "tap" },
    down: { behavior: "tap" },
    a: { behavior: "off" },
    b: { behavior: "off" },
  },
  frogger: {
    left: { behavior: "tap" },
    right: { behavior: "tap" },
    up: { behavior: "tap" },
    down: { behavior: "tap" },
    a: { behavior: "off" },
    b: { behavior: "off" },
  },
};
/** Retardo antes de la primera repetición (DAS). */
export const REPEAT_DELAY_MS = 170;
/** Cadencia de repetición tras el retardo inicial (ARR). */
export const REPEAT_INTERVAL_MS = 60;
