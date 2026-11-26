// Player-made sheets. Pure logic with its storage passed in, so it can be tested off Reddit.
import { countsOf, formatDay, openingsFor, type Day } from "../../../src/lib/crease/engine.ts";
import { checkDraft, type Draft } from "../../../src/lib/crease/maker.ts";
import type { Puzzle, Reveal } from "../../../src/lib/crease/puzzle.ts";
import { revealOf } from "../../../src/lib/crease/puzzle.ts";

/** What Redis keeps for a player sheet. Never sent to a client as a whole. */
export type StoredSheet = { id: string; day: Day; maker: string; makerId: string; date: string; postId?: string };

export type SheetStore = {
  /** Atomic add; returns the new value. */
  bump: (key: string, by: number) => Promise<number>;
  expire: (key: string, seconds: number) => Promise<void>;
  put: (sheet: StoredSheet) => Promise<void>;
  submit: (sheet: StoredSheet) => Promise<{ id: string; url: string }>;
};

export type MakeResult = { ok: true; id: string; url: string } | { ok: false; reason: string };

export const SHEET_ID = /^[a-z0-9]{6,24}$/;

export function postTitle(maker: string, date: string): string {
  // The title credits the maker and never names the picture.
  return `Player sheet by u/${maker} · ${formatDay(date)}`;
}

export async function makeSheet(
  store: SheetStore,
  who: { userId?: string; username?: string },
  raw: unknown,
  today: string,
  newId: () => string,
): Promise<MakeResult> {
  if (!who.userId || !who.username) return { ok: false, reason: "Log in to Reddit to post a sheet." };
  const draft = (raw && typeof raw === "object" ? raw : {}) as Draft;
  const check = checkDraft(draft);
  if (!check.ok) return check;
  const limit = `made:${who.userId}:${today}`;
  if ((await store.bump(limit, 1)) > 1) return { ok: false, reason: "One sheet a day each. Come back after midnight UTC with the next one." };
  await store.expire(limit, 60 * 60 * 36);
  const sheet: StoredSheet = { id: newId(), day: check.day, maker: who.username, makerId: who.userId, date: today };
  try {
    await store.put(sheet);
    const post = await store.submit(sheet);
    await store.put({ ...sheet, postId: post.id });
    return { ok: true, id: sheet.id, url: post.url };
  } catch (error) {
    // Hand the day's slot back so a failed post doesn't cost the maker their sheet.
    await store.bump(limit, -1).catch(() => undefined);
    console.error(`player sheet failed: ${error}`);
    return { ok: false, reason: "Reddit didn't take the post just now. Your sheet is fine; try again in a minute." };
  }
}

/** The counts and nothing else. */
export function playerPuzzle(sheet: StoredSheet): Puzzle {
  const open = openingsFor(sheet.day, sheet.day.pairs, sheet.day.pin);
  return {
    date: sheet.date,
    issue: 0,
    fold: sheet.day.fold,
    cols: sheet.day.cols,
    rows: sheet.day.rows,
    need: countsOf(sheet.day, open),
    cuts: sheet.day.pairs.length + 1,
    sheet: sheet.id,
    maker: sheet.maker,
  };
}

export function playerReveal(sheet: StoredSheet, open: string[]): Reveal | null {
  return revealOf(sheet.day, open);
}

export function parseStored(raw: string | undefined | null): StoredSheet | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as StoredSheet;
    return s && typeof s.id === "string" && s.day && Array.isArray(s.day.pairs) ? s : null;
  } catch {
    return null;
  }
}

/** A player sheet from yesterday, with how it did. */
export type Candidate = { id: string; title: string; maker: string; url: string; solves: number; comments: number; createdAt: number };
/** What the daily post says about it: a title, a name and a link. Never the picture, pin or line. */
export type Pick = { title: string; maker: string; url: string };

/** Most solves plus comments wins; on a tie, the sheet posted first. */
export function pickBest(candidates: Candidate[]): Pick | null {
  let best: Candidate | null = null;
  for (const c of candidates) {
    const score = c.solves + c.comments;
    const top = best ? best.solves + best.comments : -1;
    if (!best || score > top || (score === top && c.createdAt < best.createdAt)) best = c;
  }
  return best ? { title: best.title, maker: best.maker, url: best.url } : null;
}

export function pickLine(pick: Pick | null): string {
  return pick ? `**From the sub yesterday:** [${pick.title.replace(/[[\]]/g, "")}](${pick.url}) by u/${pick.maker}` : "";
}
