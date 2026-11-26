import { previousDate } from "./engine.ts";
import type { Reveal } from "./puzzle.ts";

export const SAVE_KEY = "halfsheet-save-v2";
/** The save key from when the game was called Crease. Read once, then carried forward. */
export const LEGACY_SAVE_KEY = "crease-save-v2";

/** Version 2 stays readable by the live site. `journey` and `reveal` are additive. */
export type Save = {
  version: 2;
  date: string;
  pairs: string[];
  pin: string | null;
  given: string[];
  pinGiven: boolean;
  hints: number;
  solved: boolean;
  streak: number;
  lastSolved: string | null;
  journey?: string[];
  reveal?: Reveal | null;
  /** The first-cut pulse has been shown. */
  taught?: boolean;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function parseSave(raw: unknown): Save | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<Save>;
  if (s.version !== 2 || typeof s.date !== "string" || !ISO.test(s.date)) return null;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const lastSolved = typeof s.lastSolved === "string" && ISO.test(s.lastSolved) ? s.lastSolved : null;
  let journey = strings(s.journey).filter((d) => ISO.test(d));
  // Older saves only kept a streak. Rebuild the run of solved days from it.
  if (journey.length === 0 && lastSolved) {
    let day = lastSolved;
    const n = Math.max(1, Math.min(60, Number(s.streak) || 1));
    for (let i = 0; i < n; i += 1) {
      journey.push(day);
      day = previousDate(day);
    }
  }
  journey = [...new Set(journey)].sort();
  return {
    version: 2,
    date: s.date,
    pairs: strings(s.pairs),
    pin: typeof s.pin === "string" ? s.pin : null,
    given: strings(s.given),
    pinGiven: s.pinGiven === true,
    hints: Number(s.hints) || 0,
    solved: s.solved === true,
    streak: Number(s.streak) || 0,
    lastSolved,
    journey: journey.slice(-120),
    reveal:
      s.reveal && typeof s.reveal.title === "string" && typeof s.reveal.line === "string"
        ? { title: s.reveal.title, line: s.reveal.line }
        : null,
    taught: s.taught === true || journey.length > 0,
  };
}

export function loadLocal(key = SAVE_KEY): Save | null {
  try {
    const raw = localStorage.getItem(key) ?? (key === SAVE_KEY ? localStorage.getItem(LEGACY_SAVE_KEY) : null);
    return raw ? parseSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function storeLocal(save: Save, key = SAVE_KEY): void {
  try {
    localStorage.setItem(key, JSON.stringify(save));
  } catch {
    // Private mode or a full disk: play on without a save.
  }
}

/** Consecutive solved days ending today or yesterday. */
export function streakOf(journey: string[], today: string): number {
  const solved = new Set(journey);
  let day = solved.has(today) ? today : previousDate(today);
  let n = 0;
  while (solved.has(day)) {
    n += 1;
    day = previousDate(day);
  }
  return n;
}

/** The newer of two saves for the same player. Remote wins ties so a second device catches up. */
export function newerSave(local: Save | null, remote: Save | null): Save | null {
  if (!local) return remote;
  if (!remote) return local;
  const journey = [...new Set([...(local.journey ?? []), ...(remote.journey ?? [])])].sort();
  const base = remote.date > local.date ? remote : local.date > remote.date ? local : remote.solved || !local.solved ? remote : local;
  return { ...base, journey, taught: Boolean(local.taught || remote.taught) };
}

export function shareText(dateLabel: string): string {
  return `Halfsheet\n${dateLabel}\nThe counts held.`;
}
