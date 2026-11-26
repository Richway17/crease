import type { CreaseHost } from "@/components/crease/crease-game";
import type { Puzzle } from "@/lib/crease/puzzle";
import type { Save } from "@/lib/crease/save";

export type Today = { puzzle: Puzzle; opened: number; username: string | null };

export async function fetchToday(): Promise<Today> {
  const res = await fetch("/api/today");
  if (!res.ok) throw new Error(`today ${res.status}`);
  return (await res.json()) as Today;
}

let pending: number | undefined;

/** Reddit build: the server holds the answer key and keeps each player's save in Redis. */
export const redditHost: CreaseHost = {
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
};
