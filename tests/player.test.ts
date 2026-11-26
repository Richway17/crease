import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSheet, parseStored, playerPuzzle, playerReveal, postTitle, type SheetStore, type StoredSheet } from "../devvit/src/server/player.ts";
import { targetOf } from "../src/lib/crease/engine.ts";

const tree = {
  fold: "vertical", cols: 6, rows: 5,
  pairs: [[2, 0], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2], [2, 3]],
  pin: [4, 4], title: "Little tree", line: "Somebody left a present under it.",
};

function memory(fail = false) {
  const counters = new Map<string, number>();
  const sheets = new Map<string, StoredSheet>();
  const posts: { title: string; sheet: StoredSheet }[] = [];
  const store: SheetStore = {
    bump: async (k, by) => {
      const v = (counters.get(k) ?? 0) + by;
      counters.set(k, v);
      return v;
    },
    expire: async () => undefined,
    put: async (s) => void sheets.set(s.id, s),
    submit: async (s) => {
      if (fail) throw new Error("reddit down");
      posts.push({ title: postTitle(s.maker, s.date), sheet: s });
      return { id: "t3_abc", url: "https://reddit.com/r/x/comments/abc" };
    },
  };
  return { store, counters, sheets, posts };
}

const who = { userId: "t2_maker", username: "papercut" };
let n = 0;
const id = () => `sheet${(n += 1).toString().padStart(3, "0")}`;

test("a good sheet is posted, credited, and the title gives nothing away", async () => {
  const m = memory();
  const r = await makeSheet(m.store, who, tree, "2026-12-01", id);
  assert.ok(r.ok);
  assert.equal(m.posts.length, 1);
  assert.match(m.posts[0]!.title, /u\/papercut/);
  assert.doesNotMatch(m.posts[0]!.title, /tree/i);
  assert.equal(m.sheets.get(r.ok ? r.id : "")?.postId, "t3_abc");
});

test("one sheet per maker per day", async () => {
  const m = memory();
  assert.ok((await makeSheet(m.store, who, tree, "2026-12-01", id)).ok);
  const again = await makeSheet(m.store, who, tree, "2026-12-01", id);
  assert.equal(again.ok, false);
  if (!again.ok) assert.match(again.reason, /One sheet a day/);
  assert.ok((await makeSheet(m.store, who, tree, "2026-12-02", id)).ok);
  assert.ok((await makeSheet(m.store, { userId: "t2_other", username: "other" }, tree, "2026-12-01", id)).ok);
});

test("logged-out, ambiguous and unkind sheets are refused without using the day's slot", async () => {
  const m = memory();
  assert.equal((await makeSheet(m.store, {}, tree, "2026-12-01", id)).ok, false);
  const twoWays = { ...tree, cols: 4, rows: 4, pairs: [[0, 0], [1, 1], [0, 3]], pin: [2, 2] };
  assert.equal((await makeSheet(m.store, who, twoWays, "2026-12-01", id)).ok, false);
  assert.equal((await makeSheet(m.store, who, { ...tree, line: "what the fuck" }, "2026-12-01", id)).ok, false);
  assert.equal((await makeSheet(m.store, who, "nonsense", "2026-12-01", id)).ok, false);
  assert.equal(m.posts.length, 0);
  assert.ok((await makeSheet(m.store, who, tree, "2026-12-01", id)).ok);
});

test("a failed Reddit post hands the slot back", async () => {
  const m = memory(true);
  const r = await makeSheet(m.store, who, tree, "2026-12-01", id);
  assert.equal(r.ok, false);
  assert.equal(m.counters.get("made:t2_maker:2026-12-01"), 0);
});

test("solvers get the counts only; the reveal needs the exact sheet", async () => {
  const m = memory();
  const r = await makeSheet(m.store, who, tree, "2026-12-01", id);
  const sheet = parseStored(JSON.stringify(m.sheets.get(r.ok ? r.id : "")))!;
  const puzzle = playerPuzzle(sheet);
  const sent = JSON.stringify(puzzle);
  assert.doesNotMatch(sent, /tree|present|pairs|pin"/i);
  assert.deepEqual(Object.keys(puzzle).sort(), ["cols", "cuts", "date", "fold", "issue", "maker", "need", "rows", "sheet"]);
  assert.equal(puzzle.maker, "papercut");
  const open = [...targetOf(sheet.day)];
  assert.equal(playerReveal(sheet, open.slice(1)), null);
  assert.deepEqual(playerReveal(sheet, open), { title: "Little tree", line: "Somebody left a present under it." });
});

import { pickBest, pickLine } from "../devvit/src/server/player.ts";

test("the community pick: solves plus comments, earliest wins a tie, none is fine", () => {
  const c = (id: string, solves: number, comments: number, createdAt: number) => ({ id, title: `T${id}`, maker: `m${id}`, url: `u${id}`, solves, comments, createdAt });
  assert.equal(pickBest([]), null);
  assert.equal(pickLine(null), "");
  assert.deepEqual(pickBest([c("a", 3, 1, 5), c("b", 1, 4, 9), c("c", 2, 1, 1)]), { title: "Tb", maker: "mb", url: "ub" });
  assert.deepEqual(pickBest([c("a", 2, 2, 7), c("b", 4, 0, 3)]), { title: "Tb", maker: "mb", url: "ub" });
  assert.deepEqual(pickBest([c("z", 0, 0, 2)]), { title: "Tz", maker: "mz", url: "uz" });
  const line = pickLine({ title: "Little [tree]", maker: "papercut", url: "https://www.reddit.com/r/x/comments/1" });
  assert.equal(line, "**From the sub yesterday:** [Little tree](https://www.reddit.com/r/x/comments/1) by u/papercut");

});
