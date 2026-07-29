"use client";
import { useEffect, useRef } from "react";
import {
  REPEAT_DELAY_MS,
  REPEAT_INTERVAL_MS,
  type GameAction,
  type GameActionMap,
} from "./actions";
/**
 * Mando táctil único (cruceta + A/B + START), idéntico para los 4 juegos.
 * Solo visible en punteros gruesos (`@media (pointer: coarse)` en globals.css) —
 * se renderiza siempre en el árbol para evitar desajustes de hidratación.
 */
export default function TouchGamepad({
  map,
  onAction,
  onTogglePause,
  paused,
  disabled,
}: {
  /** Mapa del juego activo; si el id no está en ACTION_MAPS, todo va "off". */
  map: GameActionMap;
  /** Enrutado por GamePlayer al ref del canvas activo. */
  onAction: (action: GameAction, pressed: boolean) => void;
  /** START. Reutiliza el togglePause() existente de GamePlayer. */
  onTogglePause: () => void;
  paused: boolean;
  /** true mientras el modal de fin está abierto → mando inerte. */
  disabled: boolean;
}) {
  // Refs para poder leer el valor más reciente desde los handlers de puntero
  // (registrados una sola vez) sin reinstalarlos en cada render.
  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
  });
  const onActionRef = useRef(onAction);
  useEffect(() => {
    onActionRef.current = onAction;
  });
  const onTogglePauseRef = useRef(onTogglePause);
  useEffect(() => {
    onTogglePauseRef.current = onTogglePause;
  });
  // pointerId -> acción retenida. Es lo que permite el multitáctil real: cada
  // dedo se rastrea de forma independiente.
  const pointerActions = useRef(new Map<number, GameAction>());
  // acción -> temporizadores de auto-repetición (DAS/ARR) activos.
  const repeatTimers = useRef(
    new Map<
      GameAction,
      {
        delay: ReturnType<typeof setTimeout>;
        interval?: ReturnType<typeof setInterval>;
      }
    >(),
  );
  function stopRepeat(action: GameAction) {
    const timers = repeatTimers.current.get(action);
    if (!timers) return;
    clearTimeout(timers.delay);
    if (timers.interval) clearInterval(timers.interval);
    repeatTimers.current.delete(action);
  }
  function startPress(action: GameAction) {
    const spec = mapRef.current[action];
    if (spec.behavior === "off") return;
    onActionRef.current(action, true);
    if (spec.behavior === "repeat") {
      const delay = setTimeout(() => {
        onActionRef.current(action, true);
        const interval = setInterval(() => {
          onActionRef.current(action, true);
        }, REPEAT_INTERVAL_MS);
        repeatTimers.current.set(action, { delay, interval });
      }, REPEAT_DELAY_MS);
      repeatTimers.current.set(action, { delay });
    }
  }
  function endPress(action: GameAction) {
    const spec = mapRef.current[action];
    if (spec.behavior === "off") return;
    stopRepeat(action);
    if (spec.behavior === "hold") onActionRef.current(action, false);
  }
  function releaseAllHeld() {
    for (const action of pointerActions.current.values()) endPress(action);
    pointerActions.current.clear();
  }
  // Liberación de seguridad: al pausar o deshabilitar, suelta toda acción
  // retenida y cancela los temporizadores. Sin esto, pausar con el impulso de
  // Asteroides pulsado dejaría la nave acelerando al reanudar.
  useEffect(() => {
    if (paused || disabled) releaseAllHeld();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, disabled]);
  useEffect(() => {
    const timersMap = repeatTimers.current;
    const pointersMap = pointerActions.current;
    return () => {
      for (const timers of timersMap.values()) {
        clearTimeout(timers.delay);
        if (timers.interval) clearInterval(timers.interval);
      }
      timersMap.clear();
      pointersMap.clear();
    };
  }, []);
  function handlePointerDown(action: GameAction) {
    return (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled || paused) return;
      if (mapRef.current[action].behavior === "off") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointerActions.current.set(e.pointerId, action);
      startPress(action);
    };
  }
  function releasePointer(e: React.PointerEvent<HTMLButtonElement>) {
    const action = pointerActions.current.get(e.pointerId);
    if (!action) return;
    pointerActions.current.delete(e.pointerId);
    endPress(action);
  }
  function renderDirButton(
    action: GameAction,
    label: string,
    area: string,
    icon: string,
  ) {
    const spec = map[action];
    return (
      <button
        type="button"
        key={action}
        aria-label={label}
        aria-disabled={spec.behavior === "off"}
        className="pad-btn pad-dir-btn"
        style={{ gridArea: area }}
        onPointerDown={handlePointerDown(action)}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        onLostPointerCapture={releasePointer}
      >
        <span aria-hidden="true">{icon}</span>
      </button>
    );
  }
  function renderActionButton(action: GameAction, fallbackLabel: string) {
    const spec = map[action];
    return (
      <button
        type="button"
        key={action}
        aria-label={spec.label ?? fallbackLabel}
        aria-disabled={spec.behavior === "off"}
        className="pad-btn pad-action-btn"
        onPointerDown={handlePointerDown(action)}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        onLostPointerCapture={releasePointer}
      >
        {spec.label ?? fallbackLabel}
      </button>
    );
  }
  return (
    <div className="touch-gamepad" aria-hidden={disabled}>
      <button
        type="button"
        className="pad-start"
        aria-label={paused ? "Reanudar" : "Pausar"}
        onClick={() => onTogglePauseRef.current()}
      >
        START
      </button>
      <div className="pad-row">
        <div className="pad-dir">
          {renderDirButton("up", "Arriba", "up", "▲")}
          {renderDirButton("left", "Izquierda", "left", "◀")}
          {renderDirButton("right", "Derecha", "right", "▶")}
          {renderDirButton("down", "Abajo", "down", "▼")}
        </div>
        <div className="pad-actions">
          {renderActionButton("b", "B")}
          {renderActionButton("a", "A")}
        </div>
      </div>
    </div>
  );
}
