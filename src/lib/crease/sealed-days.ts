import sheets from "./sealed.json" with { type: "json" };
import { dayIndex, issueNumber } from "./engine.ts";
import type { Puzzle, Reveal } from "./puzzle.ts";
import { openSealed, type SealedSheet } from "./seal.ts";

/** The web build's sheets: shapes and counts only. The answer key is not in the bundle. */
const SHEETS = sheets as SealedSheet[];

function sheetFor(date: string): SealedSheet {
  return SHEETS[dayIndex(date, SHEETS.length)] as SealedSheet;
}

export function sealedPuzzle(date: string): Puzzle {
  const s = sheetFor(date);
  return { date, issue: issueNumber(date), fold: s.fold, cols: s.cols, rows: s.rows, need: s.need, cuts: s.cuts };
}

export function sealedReveal(date: string, open: string[]): Promise<Reveal | null> {
  return openSealed(sheetFor(date), open);
}
