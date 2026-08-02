"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Game } from "@/lib/data";
import { useSessionUser } from "@/lib/supabase/auth";
import { useGameSkin, setGameSkin } from "@/lib/skins";
import { createClient } from "@/lib/supabase/client";
import { saveScore as saveScoreRemote } from "@/lib/scores";
import SkinPicker from "@/components/skin-picker";
import AsteroidsCanvas, {
  type AsteroidsCanvasHandle,
} from "@/components/games/asteroids/asteroids-canvas";
import type { AsteroidsCallbacks } from "@/components/games/asteroids/engine";
import CaidaCanvas, {
  type TetrisCanvasHandle,
} from "@/components/games/caida/caida-canvas";
import type { TetrisCallbacks } from "@/components/games/caida/engine";
import BloqueBusterCanvas, {
  type ArkanoidCanvasHandle,
} from "@/components/games/bloque-buster/bloque-buster-canvas";
import type { ArkanoidCallbacks } from "@/components/games/bloque-buster/engine";
import SerpentinaCanvas, {
  type SnakeCanvasHandle,
} from "@/components/games/serpentina/serpentina-canvas";
import type { SnakeCallbacks } from "@/components/games/serpentina/engine";
import FroggerGame, {
  type FroggerCallbacks,
  type FroggerGameHandle,
} from "@/components/games/FroggerGame";
import TouchGamepad from "@/components/games/gamepad/touch-gamepad";
import {
  ACTION_MAPS,
  ALL_OFF,
  type GameAction,
} from "@/components/games/gamepad/actions";
export default function GamePlayer({ game }: { game: Game }) {
  const router = useRouter();
  const sessionUser = useSessionUser();
  const skin = useGameSkin(game.id);
  const isAsteroides = game.id === "asteroides";
  const isCaida = game.id === "caida";
  const isBloqueBuster = game.id === "bloque-buster";
  const isSerpentina = game.id === "serpentina";
  const isFrogger = game.id === "frogger";
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [customName, setCustomName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const name = customName ?? sessionUser?.username ?? "INVITADO";
  const canvasRef = useRef<AsteroidsCanvasHandle>(null);
  const caidaCanvasRef = useRef<TetrisCanvasHandle>(null);
  const bloqueBusterCanvasRef = useRef<ArkanoidCanvasHandle>(null);
  const serpentinaCanvasRef = useRef<SnakeCanvasHandle>(null);
  const froggerRef = useRef<FroggerGameHandle>(null);
  // El contador de disparo triple cambia hasta 60 veces/segundo mientras el
  // power-up está activo; se escribe directo al DOM para no forzar un
  // re-render de todo GamePlayer en cada frame.
  const tripleShotRef = useRef(0);
  const tripleShotElRef = useRef<HTMLDivElement>(null);
  const asteroidsCallbacks: AsteroidsCallbacks = {
    onScoreChange: setScore,
    onLivesChange: setLives,
    onLevelChange: setLevel,
    onTripleShotChange: (secondsLeft) => {
      tripleShotRef.current = secondsLeft;
      const el = tripleShotElRef.current;
      if (!el?.parentElement) return;
      el.parentElement.style.display = secondsLeft > 0 ? "" : "none";
      if (secondsLeft > 0) el.textContent = `${secondsLeft.toFixed(1)}s`;
    },
    onGameOver: (finalScore) => {
      setScore(finalScore);
      setOver(true);
    },
  };
  const tetrisCallbacks: TetrisCallbacks = {
    onScoreChange: setScore,
    onLinesChange: setLines,
    onLevelChange: setLevel,
    onPauseChange: setPaused,
    onGameOver: (finalScore) => {
      setScore(finalScore);
      setOver(true);
    },
  };
  const arkanoidCallbacks: ArkanoidCallbacks = {
    onScoreChange: setScore,
    onLivesChange: setLives,
    onLevelChange: setLevel,
    onPauseChange: setPaused,
    onGameOver: (finalScore) => {
      setScore(finalScore);
      setOver(true);
    },
  };
  const snakeCallbacks: SnakeCallbacks = {
    onScoreChange: setScore,
    onLivesChange: setLives,
    onLevelChange: setLevel,
    onPauseChange: setPaused,
    onGameOver: (finalScore) => {
      setScore(finalScore);
      setOver(true);
    },
  };
  const froggerCallbacks: FroggerCallbacks = {
    onScoreChange: setScore,
    onLivesChange: setLives,
    onLevelChange: setLevel,
    onGameOver: (finalScore) => {
      setScore(finalScore);
      setOver(true);
    },
  };
  const togglePause = () => {
    if (isCaida) {
      caidaCanvasRef.current?.setPaused(!paused);
      return;
    }
    if (isBloqueBuster) {
      bloqueBusterCanvasRef.current?.setPaused(!paused);
      return;
    }
    if (isSerpentina) {
      serpentinaCanvasRef.current?.setPaused(!paused);
      return;
    }
    setPaused((p) => {
      const next = !p;
      if (isAsteroides) canvasRef.current?.setPaused(next);
      return next;
    });
  };
  const endGame = () => {
    if (isAsteroides) {
      canvasRef.current?.forceGameOver();
    } else if (isCaida) {
      caidaCanvasRef.current?.forceGameOver();
    } else if (isBloqueBuster) {
      bloqueBusterCanvasRef.current?.forceGameOver();
    } else if (isSerpentina) {
      serpentinaCanvasRef.current?.forceGameOver();
    } else if (isFrogger) {
      froggerRef.current?.forceGameOver();
    } else {
      setOver(true);
    }
  };
  const dispatchAction = (action: GameAction, pressed: boolean) => {
    if (isAsteroides) {
      canvasRef.current?.pressAction(action, pressed);
    } else if (isCaida) {
      caidaCanvasRef.current?.pressAction(action, pressed);
    } else if (isBloqueBuster) {
      bloqueBusterCanvasRef.current?.pressAction(action, pressed);
    } else if (isSerpentina) {
      serpentinaCanvasRef.current?.pressAction(action, pressed);
    } else if (isFrogger) {
      froggerRef.current?.pressAction(action, pressed);
    }
  };
  const restart = () => {
    setPaused(false);
    setOver(false);
    setSaved(false);
    if (isAsteroides) {
      canvasRef.current?.restart();
    } else if (isCaida) {
      caidaCanvasRef.current?.restart();
    } else if (isBloqueBuster) {
      bloqueBusterCanvasRef.current?.restart();
    } else if (isSerpentina) {
      serpentinaCanvasRef.current?.restart();
    } else if (isFrogger) {
      froggerRef.current?.restart();
    } else {
      setScore(0);
    }
  };
  const handleSaveScore = () => {
    saveScoreRemote(
      createClient(),
      game.id,
      name,
      score,
      sessionUser?.id ?? null,
    )
      .then(() => setSaved(true))
      .catch(() => {
        // el error queda silenciado; el usuario puede reintentar el guardado
      });
  };
  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
          {isCaida && (
            <div className="hud-stat">
              <div className="l">Líneas</div>
              <div className="v">{lines}</div>
            </div>
          )}
          {isAsteroides && (
            <div className="hud-stat" style={{ display: "none" }}>
              <div className="l">Disparo triple</div>
              <div
                className="v"
                ref={tripleShotElRef}
                style={{ color: "var(--cyan)" }}
              />
            </div>
          )}
        </div>
        <div className="hud-actions">
          {(isAsteroides || isFrogger) && (
            <SkinPicker
              value={skin}
              onChange={(next) => setGameSkin(game.id, next)}
            />
          )}
          <button className="btn yellow" onClick={togglePause}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={endGame}>
            FIN
          </button>
          <button
            className="btn ghost"
            onClick={() => router.push(`/juegos/${game.id}`)}
          >
            SALIR
          </button>
        </div>
      </div>
      <div className="player-stage">
        <div className="crt">
          <div className="crt-screen">
            {isAsteroides ? (
              <AsteroidsCanvas
                ref={canvasRef}
                callbacks={asteroidsCallbacks}
                skin={skin}
              />
            ) : isCaida ? (
              <CaidaCanvas ref={caidaCanvasRef} callbacks={tetrisCallbacks} />
            ) : isBloqueBuster ? (
              <BloqueBusterCanvas
                ref={bloqueBusterCanvasRef}
                callbacks={arkanoidCallbacks}
              />
            ) : isSerpentina ? (
              <SerpentinaCanvas
                ref={serpentinaCanvasRef}
                callbacks={snakeCallbacks}
              />
            ) : isFrogger ? (
              <FroggerGame
                ref={froggerRef}
                paused={paused}
                skin={skin}
                onScoreChange={froggerCallbacks.onScoreChange}
                onLivesChange={froggerCallbacks.onLivesChange}
                onLevelChange={froggerCallbacks.onLevelChange}
                onGameOver={froggerCallbacks.onGameOver}
              />
            ) : (
              <div className="game-arena">
                <div className="grid-floor" />
                <div className="enemy e1" />
                <div className="enemy e2" />
                <div className="enemy e3" />
                <div className="player-ship" />
              </div>
            )}
            {paused && (
              <div
                className="crt-content"
                style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
              >
                <div>
                  <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                    EN PAUSA
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: "var(--ink-dim)",
                      marginTop: 10,
                      letterSpacing: "0.16em",
                    }}
                  >
                    PULSA REANUDAR PARA CONTINUAR
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="crt-bottom">
            <span className="led">SEÑAL OK</span>
            <span>{game.title} · CRT-83 · 60 HZ</span>
            <span>CARGA · 1MB</span>
          </div>
        </div>
        <TouchGamepad
          map={ACTION_MAPS[game.id] ?? ALL_OFF}
          onAction={dispatchAction}
          onTogglePause={togglePause}
          paused={paused}
          disabled={over}
        />
      </div>
      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <div className="input-row">
                {sessionUser ? (
                  <input value={name} readOnly />
                ) : (
                  <input
                    value={name}
                    onChange={(e) =>
                      setCustomName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                  />
                )}
                <button className="btn yellow" onClick={handleSaveScore}>
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <button
                className="btn magenta"
                onClick={() => router.push("/biblioteca")}
              >
                VOLVER AL VAULT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
