import "./index.css";
import { StrictMode, useEffect, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { navigateTo, requestExpandedMode } from "@devvit/web/client";
import { CreaseMark } from "@/components/crease/mark";
import { formatDay, keyOf, mirrorOf, onOriginHalf } from "@/lib/crease/engine";
import type { Puzzle } from "@/lib/crease/puzzle";
import { loadLocal } from "@/lib/crease/save";
import { fetchToday, type Today } from "./host";

/** A small folded sheet. Blank until this player has opened it; then their own windows, in brass. */
function MiniSheet({ puzzle, open }: { puzzle: Puzzle; open: Set<string> }) {
  const vertical = puzzle.fold === "vertical";
  const cells = [];
  for (let row = 0; row < puzzle.rows; row += 1)
    for (let col = 0; col < puzzle.cols; col += 1) {
      const lit = open.has(keyOf(col, row));
      const near = onOriginHalf(puzzle, col, row);
      cells.push(<span key={`${col},${row}`} className="mini-cell" data-near={near} data-lit={lit} />);
    }
  return (
    <div
      className="mini-sheet"
      data-fold={puzzle.fold}
      style={{ "--cols": puzzle.cols, "--rows": puzzle.rows, gridTemplateColumns: `repeat(${puzzle.cols}, 1fr)` } as CSSProperties}
      aria-hidden="true"
    >
      {cells}
      <span className="mini-crease" style={vertical ? { left: "50%", top: 0, bottom: 0, width: 1 } : { top: "50%", left: 0, right: 0, height: 1 }} />
    </div>
  );
}

/** The card in the feed: today's sheet, folded, and one way in. */
function Splash() {
  const [today, setToday] = useState<Today | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  useEffect(() => {
    fetchToday()
      .then((t) => {
        setToday(t);
        const save = loadLocal(t.puzzle.sheet ? `halfsheet-sheet-${t.puzzle.sheet}` : undefined);
        if (save && save.date === t.puzzle.date && save.solved) {
          const lit = new Set<string>();
          for (const key of save.pairs) {
            const [c, r] = key.split(",").map(Number) as [number, number];
            lit.add(key);
            const [mc, mr] = mirrorOf(t.puzzle, c, r);
            lit.add(keyOf(mc, mr));
          }
          if (save.pin) lit.add(save.pin);
          setOpen(lit);
        }
      })
      .catch(() => undefined);
  }, []);
  const p = today?.puzzle;
  const solved = open.size > 0;
  return (
    <main className="splash">
      <div className="splash-text">
        <div className="flex items-center gap-2">
          <CreaseMark className="size-8" />
          <h1 className="wordmark text-3xl leading-none text-fg">Halfsheet</h1>
        </div>
        <p className="text-sm font-semibold text-muted">
          {p ? (p.sheet ? `Player sheet · by u/${p.maker ?? "someone"}` : `No. ${p.issue} · ${formatDay(p.date)}`) : "A daily folded sheet"}
        </p>
        <p className="text-base font-bold leading-snug text-fg">
          {solved ? "Your sheet is open." : p ? `${p.cuts} cuts. One is a pin. Match the counts and it opens.` : "Match the counts and it opens."}
        </p>
        <button type="button" className="crease-primary" onClick={(e) => requestExpandedMode(e.nativeEvent, "game")}>
          {solved ? "See it again" : p?.sheet ? "Unfold this sheet" : "Unfold today's sheet"}
        </button>
        {today && today.opened > 0 ? (
          <p className="text-xs font-semibold text-muted">
            {today.opened === 1 ? "1 person has opened it" : `${today.opened} people have opened it`}
            {p?.sheet ? "" : " today"}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-4">
          <button type="button" className="crease-quiet text-sm" onClick={(e) => requestExpandedMode(e.nativeEvent, "maker")}>
            Make a sheet
          </button>
          {today?.pick && !p?.sheet ? (
            <button type="button" className="crease-quiet min-w-0 truncate text-sm" onClick={() => navigateTo(today.pick!.url)}>
              From the sub: {today.pick.title} by u/{today.pick.maker}
            </button>
          ) : null}
        </div>
      </div>
      {p ? <MiniSheet puzzle={p} open={open} /> : null}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Splash />
  </StrictMode>,
);
