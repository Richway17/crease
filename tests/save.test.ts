import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSave, newerSave, streakOf, shareText } from "../src/lib/crease/save.ts";
import { DAYS } from "../src/lib/crease/days.ts";
import { dayFor, puzzleOf, revealOf } from "../src/lib/crease/puzzle.ts";
import { targetOf } from "../src/lib/crease/engine.ts";

test("an old live-site save still loads and keeps its streak as a journey", () => {
  const old = { version: 2, date: "2026-11-25", pairs: ["0,0"], pin: null, given: [], pinGiven: false, hints: 0, solved: true, streak: 3, lastSolved: "2026-11-25" };
  const s = parseSave(old)!;
  assert.deepEqual(s.journey, ["2026-11-23", "2026-11-24", "2026-11-25"]);
  assert.equal(streakOf(s.journey!, "2026-11-26"), 3);
  assert.equal(streakOf(s.journey!, "2026-11-27"), 0);
});

test("junk saves are refused", () => {
  assert.equal(parseSave(null), null);
  assert.equal(parseSave({ version: 1 }), null);
  assert.equal(parseSave({ version: 2, date: "nope" }), null);
});

test("the newer save wins and journeys merge", () => {
  const a = parseSave({ version: 2, date: "2026-11-25", pairs: [], solved: true, journey: ["2026-11-25"] })!;
  const b = parseSave({ version: 2, date: "2026-11-26", pairs: ["1,1"], solved: false, journey: ["2026-11-20"] })!;
  const m = newerSave(a, b)!;
  assert.equal(m.date, "2026-11-26");
  assert.deepEqual(m.journey, ["2026-11-20", "2026-11-25"]);
});

test("share text is three lines and spoils nothing", () => {
  const text = shareText("26 Nov 2026");
  assert.equal(text, "Halfsheet\n26 Nov 2026\nThe counts held.");
  for (const day of DAYS) assert.ok(!text.includes(day.title) && !text.includes(day.line));
});

test("the puzzle a player sees carries no cuts, pin, title or line", () => {
  for (const [i, day] of DAYS.entries()) {
    const date = new Date(Date.parse("2026-11-22T00:00:00Z") + i * 86_400_000).toISOString().slice(0, 10);
    assert.equal(dayFor(DAYS, date), day);
    const json = JSON.stringify(puzzleOf(day, date));
    assert.ok(!json.includes(day.title) && !json.includes(day.line) && !json.includes("pairs") && !json.includes("pin\""));
    assert.equal(revealOf(day, []), null);
    assert.deepEqual(revealOf(day, [...targetOf(day)]), { title: day.title, line: day.line });
    assert.equal(revealOf(day, [...targetOf(day)].slice(1)), null);
  }
});

test("a save under the old Crease key still loads", async () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const { loadLocal, storeLocal, SAVE_KEY, LEGACY_SAVE_KEY } = await import("../src/lib/crease/save.ts");
  store.set(LEGACY_SAVE_KEY, JSON.stringify({ version: 2, date: "2026-11-25", pairs: [], solved: true, streak: 1, lastSolved: "2026-11-25" }));
  const s = loadLocal()!;
  assert.equal(s.date, "2026-11-25");
  storeLocal({ ...s, date: "2026-11-26" });
  assert.equal(JSON.parse(store.get(SAVE_KEY)!).date, "2026-11-26");
  assert.equal(loadLocal()!.date, "2026-11-26");
});
