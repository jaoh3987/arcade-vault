"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { GAMES, type ScoreRow } from "@/lib/data";
import { getTopScores, formatScoreDate } from "@/lib/scores";
import { createClient } from "@/lib/supabase/client";
export default function HallOfFame() {
  const [tab, setTab] = useState(GAMES[0].id);
  // null = todavía cargando; array vacío = cargado sin puntuaciones aún.
  const [realRows, setRealRows] = useState<ScoreRow[] | null>(null);
  // Reinicia a "cargando" al cambiar de pestaña (patrón de reset de estado derivado del render, no de un efecto).
  const [loadedTab, setLoadedTab] = useState(tab);
  if (tab !== loadedTab) {
    setLoadedTab(tab);
    setRealRows(null);
  }
  useEffect(() => {
    let cancelled = false;
    getTopScores(createClient(), tab, 12).then((entries) => {
      if (cancelled) return;
      setRealRows(
        entries.map((r, i) => ({
          rank: i + 1,
          name: r.name,
          score: r.score,
          date: formatScoreDate(r.createdAt),
          userId: r.userId,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [tab]);
  const rows = realRows ?? [];
  const showPodium = rows.length >= 3;
  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>
      <div className="hall-tabs">
        {GAMES.map((g) => (
          <button
            key={g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div
          className="mono"
          style={{
            textAlign: "center",
            padding: "40px 0",
            color: "var(--ink-faint)",
          }}
        >
          {realRows === null
            ? "CARGANDO PUNTUACIONES…"
            : "AÚN NO HAY PUNTUACIONES GUARDADAS"}
        </div>
      ) : (
        <>
          {showPodium && (
            <div className="podium">
              <div className="podium-slot silver">
                <div className="rank-num">02</div>
                <div className="name">
                  {rows[1].userId ? (
                    <span style={{ color: "var(--cyan)" }}>◆ </span>
                  ) : null}
                  {rows[1].name}
                </div>
                <div className="score">
                  {rows[1].score.toLocaleString("es-ES")}
                </div>
                <div className="date">{rows[1].date}</div>
              </div>
              <div className="podium-slot gold">
                <div
                  className="pixel"
                  style={{
                    fontSize: 9,
                    color: "var(--gold)",
                    letterSpacing: "0.18em",
                  }}
                >
                  CAMPEÓN
                </div>
                <div
                  className="rank-num"
                  style={{ fontSize: 36, marginTop: 4 }}
                >
                  01
                </div>
                <div className="name">
                  {rows[0].userId ? (
                    <span style={{ color: "var(--cyan)" }}>◆ </span>
                  ) : null}
                  {rows[0].name}
                </div>
                <div className="score" style={{ fontSize: 20 }}>
                  {rows[0].score.toLocaleString("es-ES")}
                </div>
                <div className="date">{rows[0].date}</div>
              </div>
              <div className="podium-slot bronze">
                <div className="rank-num">03</div>
                <div className="name">
                  {rows[2].userId ? (
                    <span style={{ color: "var(--cyan)" }}>◆ </span>
                  ) : null}
                  {rows[2].name}
                </div>
                <div className="score">
                  {rows[2].score.toLocaleString("es-ES")}
                </div>
                <div className="date">{rows[2].date}</div>
              </div>
            </div>
          )}
          <div className="hall-table">
            <div className="th">
              <div>RANGO</div>
              <div>JUGADOR</div>
              <div>PUNTUACIÓN</div>
              <div>FECHA</div>
            </div>
            {rows.map((r, i) => (
              <div
                key={r.name + i}
                className={
                  "tr" +
                  (i === 0
                    ? " top1"
                    : i === 1
                      ? " top2"
                      : i === 2
                        ? " top3"
                        : "")
                }
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">
                  {r.userId ? (
                    <span
                      title="Cuenta verificada"
                      style={{ color: "var(--cyan)", marginRight: 4 }}
                    >
                      ◆
                    </span>
                  ) : null}
                  {r.name}
                </div>
                <div className="sc">{r.score.toLocaleString("es-ES")}</div>
                <div className="dt">{r.date}</div>
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
