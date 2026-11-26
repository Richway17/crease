import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDraft, isClean, solutionsOf, type Draft } from "../src/lib/crease/maker.ts";
import { DAYS } from "../src/lib/crease/days.ts";
import { countsOf, targetOf } from "../src/lib/crease/engine.ts";

const tree: Draft = {
  fold: "vertical", cols: 6, rows: 5,
  pairs: [[2, 0], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2], [2, 3]],
  pin: [4, 4], title: "Little tree", line: "Somebody left a present under it.",
};

test("a fair player sheet passes", () => {
  const r = checkDraft(tree);
  assert.ok(r.ok, r.ok ? "" : r.reason);
});

test("the maker's solver agrees with every authored sheet", () => {
  for (const day of DAYS) assert.equal(solutionsOf(day, countsOf(day, targetOf(day)), 3).length, 1, day.title);
});

test("a sheet the counts can't pin down is refused gently", () => {
  // Two diagonal pairs: the counts also fit the other diagonal.
  const r = checkDraft({ ...tree, cols: 4, rows: 4, pairs: [[0, 0], [1, 1], [0, 3]], pin: [2, 2] });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.reason, /more than one picture/);
});

test("bad shapes, pins and sizes are refused", () => {
  assert.equal(checkDraft({ ...tree, cols: 8 }).ok, false);
  assert.equal(checkDraft({ ...tree, cols: 5 }).ok, false);
  assert.equal(checkDraft({ ...tree, pin: null }).ok, false);
  assert.equal(checkDraft({ ...tree, pin: [2, 0] }).ok, false);
  assert.equal(checkDraft({ ...tree, pin: [3, 0] }).ok, false);
  assert.equal(checkDraft({ ...tree, pairs: [[4, 0], ...tree.pairs] }).ok, false);
  assert.equal(checkDraft({ ...tree, pairs: tree.pairs.slice(0, 2) }).ok, false);
  assert.equal(checkDraft({ ...tree, title: "" }).ok, false);
  assert.equal(checkDraft({ ...tree, line: "x".repeat(81) }).ok, false);
  assert.equal(checkDraft({ ...tree, fold: "diagonal" as never }).ok, false);
});

test("the word filter catches the obvious and leaves ordinary words alone", () => {
  assert.equal(isClean("sh1t happens"), false);
  assert.equal(isClean("F U C K"), false);
  assert.equal(isClean("you d1ck"), false);
  assert.ok(isClean("Scunthorpe"));
  assert.ok(isClean("A Dickens of a day"));
  assert.ok(isClean("Grapes on the vine"));
  assert.ok(isClean("Little tree"));
  assert.ok(isClean("The fig is ripe"));
  assert.equal(checkDraft({ ...tree, title: "b1tch" }).ok, false);
});
