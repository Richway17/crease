import { context } from "@devvit/web/client";
import type { CreaseHost } from "@/components/crease/crease-game";
import type { Puzzle } from "@/lib/crease/puzzle";
import type { Save } from "@/lib/crease/save";

export type Today = {
  puzzle: Puzzle;
  opened: number;
  username: string | null;
  /** Yesterday's best player sheet: title, maker and link only. */
  pick?: { title: string; maker: string; url: string } | null;
};

export async function fetchToday(): Promise<Today> {
  const res = await fetch("/api/today");
  if (!res.ok) throw new Error(`today ${res.status}`);
  return (await res.json()) as Today;
}

let pending: number | undefined;

function subredditName(): string | undefined {
  try {
    return context.subredditName;
  } catch {
    return undefined;
  }
}

/** Reddit build: the server holds the answer key and keeps each player's save in Redis. */
export function hostFor(puzzle: Puzzle, make?: () => void): CreaseHost {
  const sheet = puzzle.sheet;
  const saveUrl = sheet ? `/api/save?sheet=${encodeURIComponent(sheet)}` : "/api/save";
  return {
    ...redditHost,
    async reveal(date, open) {
      const res = await fetch("/api/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sheet ? { date, open, sheet } : { date, open }),
      });
      if (!res.ok) return null;
      return ((await res.json()) as { reveal: { title: string; line: string } | null }).reveal;
    },
    async loadRemote() {
      const res = await fetch(saveUrl);
      if (!res.ok) return null;
      return ((await res.json()) as { save: Save | null }).save;
    },
    saveRemote(save) {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        void fetch(saveUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(save) }).catch(() => undefined);
      }, 600);
    },
    make,
  };
}

const redditHost: CreaseHost = {
  async reveal(date, open) {
    const res = await fetch("/api/reveal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, open }),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { reveal: { title: string; line: string } | null }).reveal;
  },
  async loadRemote() {
    const res = await fetch("/api/save");
    if (!res.ok) return null;
    return ((await res.json()) as { save: Save | null }).save;
  },
  saveRemote(save) {
    window.clearTimeout(pending);
    pending = window.setTimeout(() => {
      void fetch("/api/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(save) }).catch(() => undefined);
    }, 600);
  },
  commentPrompt: "Tell the comments what the line means to you. Leave the cuts out.",
  join: {
    label: subredditName() ? `Join r/${subredditName()} for tomorrow's sheet` : "Join for tomorrow's sheet",
    done: "You're in. A new sheet comes at midnight UTC.",
    async action() {
      const res = await fetch("/api/join", { method: "POST" });
      return res.ok && ((await res.json()) as { ok: boolean }).ok;
    },
  },
};
