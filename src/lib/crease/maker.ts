import { countsOf, keyOf, mirrorOf, onOriginHalf, openingsFor, type Cell, type Day, type Fold } from "./engine.ts";

/** A sheet a player drew in the maker. */
export type Draft = { fold: Fold; cols: number; rows: number; pairs: Cell[]; pin: Cell | null; title: string; line: string };

export const MAKER_LIMITS = { minCols: 4, maxCols: 6, minRows: 4, maxRows: 8, title: 24, line: 80, minPairs: 3 } as const;

/**
 * Every open-window set a player could make (pair cuts on the near layer, mirrored, plus one pin)
 * that matches these counts. Stops once `limit` different sheets are found.
 */
export function solutionsOf(
  day: Pick<Day, "fold" | "cols" | "rows">,
  need: { cols: number[]; rows: number[] },
  limit = 2,
  budget = 5_000_000,
): string[] {
  let steps = 0;
  const vertical = day.fold === "vertical";
  const halfCols = vertical ? day.cols / 2 : day.cols;
  const halfRows = vertical ? day.rows : day.rows / 2;
  const cells: Cell[] = [];
  for (let r = 0; r < halfRows; r += 1) for (let c = 0; c < halfCols; c += 1) cells.push([c, r]);
  const found = new Set<string>();
  for (let pc = 0; pc < day.cols && found.size < limit; pc += 1) {
    for (let pr = 0; pr < day.rows && found.size < limit; pr += 1) {
      const colLeft = need.cols.slice();
      const rowLeft = need.rows.slice();
      colLeft[pc] = (colLeft[pc] ?? 0) - 1;
      rowLeft[pr] = (rowLeft[pr] ?? 0) - 1;
      if ((colLeft[pc] ?? 0) < 0 || (rowLeft[pr] ?? 0) < 0) continue;
      const chosen: Cell[] = [];
      const walk = (i: number): void => {
        if (found.size >= limit) return;
        if ((steps += 1) > budget) throw new Error("too tangled");
        // Cells run row by row, so once a row is behind us its count (and its mirror's) must be met.
        if (i > 0 && (i === cells.length || (cells[i] as Cell)[1] !== (cells[i - 1] as Cell)[1])) {
          const done = (cells[i - 1] as Cell)[1];
          const twin = mirrorOf(day, 0, done)[1];
          if (rowLeft[done] !== 0 || rowLeft[twin] !== 0) return;
        }
        if (i === cells.length) {
          if (colLeft.every((v) => v === 0) && rowLeft.every((v) => v === 0)) {
            const open = openingsFor(day, chosen, [pc, pr]);
            if (open.size === chosen.length * 2 + 1) found.add([...open].sort().join(" "));
          }
          return;
        }
        const [c, r] = cells[i] as Cell;
        const [mc, mr] = mirrorOf(day, c, r);
        walk(i + 1);
        if ((c === pc && r === pr) || (mc === pc && mr === pr)) return;
        const dec = (d: number) => {
          colLeft[c] = (colLeft[c] ?? 0) - d;
          rowLeft[r] = (rowLeft[r] ?? 0) - d;
          colLeft[mc] = (colLeft[mc] ?? 0) - d;
          rowLeft[mr] = (rowLeft[mr] ?? 0) - d;
        };
        dec(1);
        if ([colLeft[c], rowLeft[r], colLeft[mc], rowLeft[mr]].every((v) => (v ?? 0) >= 0)) {
          chosen.push([c, r]);
          walk(i + 1);
          chosen.pop();
        }
        dec(-1);
      };
      walk(0);
    }
  }
  return [...found];
}

// A short list on purpose: it catches the obvious, and moderators handle the rest.
// Words that hide inside ordinary words (Dickens, Scunthorpe, grape) only match whole.
const ANYWHERE = ["fuck", "shit", "bitch", "nigg", "faggot", "whore", "slut", "porn", "retard", "nazi", "hitler", "pussy", "killyourself"];
const WHOLE = ["cunt", "cunts", "dick", "dicks", "cock", "cocks", "fag", "fags", "kys", "spic", "kike", "chink", "rape", "rapist", "tranny", "bastard"];

function squash(text: string): string {
  return text
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/0/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z]/g, "");
}

export function isClean(text: string): boolean {
  const raw = text.toLowerCase().split(/[^a-z0-9@$!|]+/).filter(Boolean);
  // Join runs of single letters back up, so "f u c k" reads as one word.
  const words: string[] = [];
  let run = "";
  for (const w of raw) {
    if (w.length === 1) run += w;
    else {
      if (run) words.push(run);
      run = "";
      words.push(w);
    }
  }
  if (run) words.push(run);
  const flat = words.map(squash);
  return !flat.some((w) => WHOLE.includes(w) || ANYWHERE.some((bad) => w.includes(bad)));
}

export type DraftCheck = { ok: true; day: Day; need: { cols: number[]; rows: number[] } } | { ok: false; reason: string };

/** The same check runs in the maker (instant feedback) and on the server (the one that counts). */
export function checkDraft(draft: Draft): DraftCheck {
  const { fold, cols, rows } = draft;
  const L = MAKER_LIMITS;
  if (fold !== "vertical" && fold !== "horizontal") return { ok: false, reason: "Pick a fold." };
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < L.minCols || cols > L.maxCols || rows < L.minRows || rows > L.maxRows)
    return { ok: false, reason: `Sheets are ${L.minCols}–${L.maxCols} wide and ${L.minRows}–${L.maxRows} tall.` };
  if (fold === "vertical" ? cols % 2 !== 0 : rows % 2 !== 0) return { ok: false, reason: "The crease has to fall between windows. Use an even size across the fold." };
  const shape = { fold, cols, rows };
  const seen = new Set<string>();
  const pairs: Cell[] = [];
  for (const cell of Array.isArray(draft.pairs) ? draft.pairs : []) {
    const [c, r] = cell ?? [];
    if (!Number.isInteger(c) || !Number.isInteger(r) || (c as number) < 0 || (r as number) < 0 || (c as number) >= cols || (r as number) >= rows)
      return { ok: false, reason: "A cut fell off the sheet." };
    if (!onOriginHalf(shape, c as number, r as number)) return { ok: false, reason: "Pair cuts go on the top layer." };
    const key = keyOf(c as number, r as number);
    if (!seen.has(key)) pairs.push([c as number, r as number]);
    seen.add(key);
  }
  if (pairs.length < L.minPairs) return { ok: false, reason: `Cut at least ${L.minPairs} pairs so there is a picture to find.` };
  const pin = draft.pin;
  if (!pin || !Number.isInteger(pin[0]) || !Number.isInteger(pin[1]) || pin[0] < 0 || pin[1] < 0 || pin[0] >= cols || pin[1] >= rows)
    return { ok: false, reason: "Every sheet needs one pin." };
  const open = openingsFor(shape, pairs, pin);
  if (open.size !== pairs.length * 2 + 1) return { ok: false, reason: "The pin can't sit on a pair cut." };
  const title = (draft.title ?? "").trim();
  const line = (draft.line ?? "").trim();
  if (!title || title.length > L.title) return { ok: false, reason: `Give it a title, up to ${L.title} letters.` };
  if (!line || line.length > L.line) return { ok: false, reason: `Write one line, up to ${L.line} letters.` };
  if (!isClean(title) || !isClean(line)) return { ok: false, reason: "Let's keep the words kind. Try another title or line." };
  const need = countsOf(shape, open);
  let answers: string[];
  try {
    answers = solutionsOf(shape, need, 2);
  } catch {
    return { ok: false, reason: "These counts are too tangled to check. Try a few more cuts, or fewer." };
  }
  if (answers.length !== 1)
    return {
      ok: false,
      reason: "These counts fit more than one picture, so a solver could open a different sheet. Add or move a cut until only yours fits.",
    };
  return { ok: true, day: { title, line, fold, cols, rows, pairs, pin: [pin[0], pin[1]] }, need };
}
