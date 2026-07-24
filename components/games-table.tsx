"use client";
import { useMemo, useState } from "react";
import type { Game } from "@/lib/data";
type SortKey = "title" | "cat" | "best" | "plays";
type SortDir = "asc" | "desc";
/** Interpreta un valor de "jugadas" tipo "12.4K" como su número real (12400). */
function parsePlays(plays: string): number {
  const match = /^([\d.]+)([KM]?)$/i.exec(plays.trim());
  if (!match) return 0;
  const value = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  if (unit === "K") return value * 1_000;
  if (unit === "M") return value * 1_000_000;
  return value;
}
const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "title", label: "TÍTULO" },
  { key: "cat", label: "CATEGORÍA" },
  { key: "best", label: "MEJOR PUNTUACIÓN" },
  { key: "plays", label: "JUGADAS" },
];
/** Tabla ordenable de juegos, alternativa a la grilla de tarjetas en /biblioteca. */
export default function GamesTable({
  games,
  onSelect,
}: {
  games: Game[];
  onSelect: (game: Game) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };
  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...games].sort((a, b) => {
      switch (sortKey) {
        case "title":
          return a.title.localeCompare(b.title) * dir;
        case "cat":
          return a.cat.localeCompare(b.cat) * dir;
        case "best":
          return (a.best - b.best) * dir;
        case "plays":
          return (parsePlays(a.plays) - parsePlays(b.plays)) * dir;
      }
    });
  }, [games, sortKey, sortDir]);
  return (
    <div className="games-table">
      <div className="th">
        {COLUMNS.map((c) => (
          <div key={c.key} className={c.key === "cat" ? "th-cat" : undefined}>
            <button
              type="button"
              className={sortKey === c.key ? "active" : undefined}
              onClick={() => toggleSort(c.key)}
            >
              {c.label}
              {sortKey === c.key && (sortDir === "asc" ? " ▲" : " ▼")}
            </button>
          </div>
        ))}
      </div>
      {sorted.map((g) => (
        <div
          key={g.id}
          className="tr"
          onClick={() => onSelect(g)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onSelect(g);
          }}
        >
          <div className="pl">{g.title}</div>
          <div className="ct">{g.cat}</div>
          <div className="sc">{g.best.toLocaleString("es-ES")}</div>
          <div className="pv">{g.plays}</div>
        </div>
      ))}
    </div>
  );
}
