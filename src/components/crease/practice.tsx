import { useState, type ReactNode } from "react";
import { countsOf, formatDay, openingsFor } from "@/lib/crease/engine";
import { PRACTICE, coachLine } from "@/lib/crease/practice-sheet";
import type { Puzzle } from "@/lib/crease/puzzle";
import { loadLocal } from "@/lib/crease/save";
import { CreaseGame, type CreaseHost } from "./crease-game";

const PRACTICED_KEY = "halfsheet-practiced";

function practicePuzzle(date: string): Puzzle {
  const open = openingsFor(PRACTICE, PRACTICE.pairs, PRACTICE.pin);
  return {
    date,
    issue: 0,
    fold: PRACTICE.fold,
    cols: PRACTICE.cols,
    rows: PRACTICE.rows,
    need: countsOf(PRACTICE, open),
    cuts: PRACTICE.pairs.length + 1,
    practice: true,
  };
}

const practiceHost: CreaseHost = {
  async reveal(_date, open) {
    const want = openingsFor(PRACTICE, PRACTICE.pairs, PRACTICE.pin);
    const given = new Set(open);
    return given.size === want.size && [...want].every((k) => given.has(k)) ? PRACTICE.reveal : null;
  },
};

function hasPracticed(): boolean {
  try {
    // Anyone with a save has played before: they skip straight to the day.
    return localStorage.getItem(PRACTICED_KEY) === "1" || loadLocal() !== null;
  } catch {
    return true;
  }
}

function markPracticed() {
  try {
    localStorage.setItem(PRACTICED_KEY, "1");
  } catch {
    // Private mode: they may see it again next time.
  }
}

/** Shows the practice sheet once to a first-time player, then the day. Replayable from Rules. */
export function WithPractice({ today, children }: { today: string; children: (openPractice: () => void) => ReactNode }) {
  const [show, setShow] = useState(() => !hasPracticed());
  const [round, setRound] = useState(0);
  const done = () => {
    markPracticed();
    setShow(false);
  };
  if (!show) return <>{children(() => (setRound((r) => r + 1), setShow(true)))}</>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Before {formatDay(today)}'s sheet</p>
        <button type="button" className="h-11 px-1 text-sm font-semibold text-fg" onClick={done}>
          Skip to today's sheet
        </button>
      </div>
      <CreaseGame key={`practice-${round}`} puzzle={practicePuzzle(today)} host={practiceHost} coach={coachLine} onDone={done} />
    </div>
  );
}

