import "./index.css";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { requestExpandedMode } from "@devvit/web/client";
import { CreaseMark } from "@/components/crease/mark";
import { formatDay } from "@/lib/crease/engine";
import { loadLocal } from "@/lib/crease/save";
import { fetchToday, type Today } from "./host";

/** The card in the feed: what today's sheet is, and one way in. */
function Splash() {
  const [today, setToday] = useState<Today | null>(null);
  const [solved, setSolved] = useState(false);
  useEffect(() => {
    fetchToday()
      .then((t) => {
        setToday(t);
        const save = loadLocal();
        setSolved(Boolean(save?.journey?.includes(t.puzzle.date)));
      })
      .catch(() => undefined);
  }, []);
  const p = today?.puzzle;
  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 px-6 py-4 text-center">
      <CreaseMark className="size-12" />
      <div>
        <h1 className="wordmark text-3xl leading-none text-fg">Crease</h1>
        <p className="mt-2 text-sm font-semibold text-muted">{p ? `No. ${p.issue} · ${formatDay(p.date)}` : "A daily folded sheet"}</p>
      </div>
      <p className="max-w-xs text-base font-semibold text-fg">
        {p ? `${p.cuts} cuts, one of them a pin. Match the counts, then the sheet opens.` : "Match the counts, then the sheet opens."}
      </p>
      <button type="button" className="crease-primary max-w-xs" onClick={(e) => requestExpandedMode(e.nativeEvent, "game")}>
        {solved ? "See your open sheet" : "Unfold today's sheet"}
      </button>
      {today && today.opened > 0 ? (
        <p className="text-xs font-semibold text-muted">{today.opened === 1 ? "1 person has opened it" : `${today.opened} people have opened it`}</p>
      ) : null}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Splash />
  </StrictMode>,
);
