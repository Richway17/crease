import { countsOf, issueNumber, keyOf, targetOf, dayIndex, type Counts, type Day, type Fold } from "./engine.ts";

/** Everything a player is allowed to see before the counts hold. No cuts, no pin, no title, no line. */
export type Puzzle = {
  date: string;
  issue: number;
  fold: Fold;
  cols: number;
  rows: number;
  need: Counts;
  cuts: number;
  /** Player-made sheets only: the post's sheet id and who drew it. */
  sheet?: string;
  maker?: string;
  /** The once-only practice sheet. Never saved, never counted. */
  practice?: boolean;
};

/** What the sheet gives back once the counts hold. */
export type Reveal = { title: string; line: string };

export function puzzleOf(day: Day, date: string): Puzzle {
  return {
    date,
    issue: issueNumber(date),
    fold: day.fold,
    cols: day.cols,
    rows: day.rows,
    need: countsOf(day, targetOf(day)),
    cuts: day.pairs.length + 1,
  };
}

export function dayFor(days: Day[], date: string): Day {
  return days[dayIndex(date, days.length)] as Day;
}

/** The reveal is only handed over for the exact sheet. */
export function revealOf(day: Day, open: string[]): Reveal | null {
  const target = targetOf(day);
  const given = new Set(open);
  if (given.size !== target.size) return null;
  for (const key of target) if (!given.has(key)) return null;
  return { title: day.title, line: day.line };
}

export { keyOf };
