import { test } from "node:test";
import assert from "node:assert/strict";
import { solutionsOf } from "../src/lib/crease/maker.ts";
import { countsOf, openingsFor } from "../src/lib/crease/engine.ts";
import { DAYS } from "../src/lib/crease/days.ts";
import { PRACTICE, coachLine } from "../src/lib/crease/practice-sheet.ts";

test("the practice sheet has exactly one answer", () => {
  const open = openingsFor(PRACTICE, PRACTICE.pairs, PRACTICE.pin);
  assert.equal(open.size, 5);
  assert.equal(solutionsOf(PRACTICE, countsOf(PRACTICE, open), 3).length, 1);
});

test("the practice sheet is not any daily sheet", () => {
  for (const day of DAYS) assert.ok(day.cols !== 3 || day.rows !== 4, day.title);
});

test("the coach describes what happened and never names a window", () => {
  const lines = [
    coachLine({ pairs: 0, pin: false, holding: false, tool: "pair" }),
    coachLine({ pairs: 1, pin: false, holding: false, tool: "pair" }),
    coachLine({ pairs: 2, pin: false, holding: false, tool: "pair" }),
    coachLine({ pairs: 2, pin: false, holding: false, tool: "pin" }),
    coachLine({ pairs: 2, pin: true, holding: false, tool: "pin" }),
    coachLine({ pairs: 2, pin: true, holding: true, tool: "pin" }),
  ];
  assert.equal(new Set(lines).size, lines.length);
  for (const line of lines) assert.doesNotMatch(line, /\d|row \d|column \d|left|right|middle|corner/i);
});
