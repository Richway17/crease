import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DAYS } from "../src/lib/crease/days.ts";
import { targetOf } from "../src/lib/crease/engine.ts";
import { openSealed, type SealedSheet } from "../src/lib/crease/seal.ts";

const raw = readFileSync(new URL("../src/lib/crease/sealed.json", import.meta.url), "utf8");
const sealed = JSON.parse(raw) as SealedSheet[];

test("the web build's sheets match the answer key and are up to date", async () => {
  assert.equal(sealed.length, DAYS.length, "run npm run seal");
  for (const [i, day] of DAYS.entries()) {
    const s = sealed[i]!;
    assert.equal(s.cols, day.cols);
    assert.deepEqual(await openSealed(s, targetOf(day)), { title: day.title, line: day.line });
    const wrong = [...targetOf(day)].slice(1);
    assert.equal(await openSealed(s, wrong), null);
  }
});

test("the web build ships no title, line, cut or pin in readable form", () => {
  for (const day of DAYS) {
    assert.ok(!raw.includes(day.line), day.title);
    assert.ok(!raw.includes(`"${day.title}"`), day.title);
  }
  assert.ok(!raw.includes("pairs") && !raw.includes("pin"));
});
