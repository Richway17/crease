// Independent brute-force check of every authored day. It does not reuse the engine's solver.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS } from "../src/lib/crease/days.ts";
import { countsOf, countsMatch, targetOf, dayIndex, issueNumber, utcToday, previousDate, formatDay } from "../src/lib/crease/engine.ts";

type D = (typeof DAYS)[number];

/** Every distinct open-window set a player can make (pairs on the near half + one pin) that matches the counts. */
function allSolutions(day: D): string[] {
  const need = countsOf(day, targetOf(day));
  const vertical = day.fold === "vertical";
  const halfCols = vertical ? day.cols / 2 : day.cols;
  const halfRows = vertical ? day.rows : day.rows / 2;
  const found = new Set<string>();
  for (let pc = 0; pc < day.cols; pc += 1) {
    for (let pr = 0; pr < day.rows; pr += 1) {
      const colLeft = need.cols.slice();
      const rowLeft = need.rows.slice();
      colLeft[pc]! -= 1;
      rowLeft[pr]! -= 1;
      const chosen: [number, number][] = [];
      const mirror = (c: number, r: number): [number, number] => (vertical ? [day.cols - 1 - c, r] : [c, day.rows - 1 - r]);
      const cells: [number, number][] = [];
      for (let r = 0; r < halfRows; r += 1) for (let c = 0; c < halfCols; c += 1) cells.push([c, r]);
      const walk = (i: number) => {
        if (colLeft.some((v) => v < 0) || rowLeft.some((v) => v < 0)) return;
        if (i === cells.length) {
          if (colLeft.every((v) => v === 0) && rowLeft.every((v) => v === 0)) {
            const keys = new Set<string>([`${pc},${pr}`]);
            for (const [c, r] of chosen) {
              const [mc, mr] = mirror(c, r);
              keys.add(`${c},${r}`);
              keys.add(`${mc},${mr}`);
            }
            if (keys.size === chosen.length * 2 + 1) found.add([...keys].sort().join(" "));
          }
          return;
        }
        const [c, r] = cells[i]!;
        const [mc, mr] = mirror(c, r);
        // skip: the pin cell may not be a pair cut or its mirror
        walk(i + 1);
        const clash = (c === pc && r === pr) || (mc === pc && mr === pr);
        if (clash) return;
        colLeft[c]! -= 1; rowLeft[r]! -= 1; colLeft[mc]! -= 1; rowLeft[mr]! -= 1;
        chosen.push([c, r]);
        walk(i + 1);
        chosen.pop();
        colLeft[c]! += 1; rowLeft[r]! += 1; colLeft[mc]! += 1; rowLeft[mr]! += 1;
      };
      walk(0);
    }
  }
  return [...found];
}

for (const day of DAYS) {
  test(`${day.title} has exactly one sheet that matches its counts`, () => {
    const target = [...targetOf(day)].sort().join(" ");
    const sols = allSolutions(day);
    assert.equal(sols.length, 1, `${day.title}: ${sols.length} solutions`);
    assert.equal(sols[0], target);
    assert.ok(countsMatch(countsOf(day, targetOf(day)), countsOf(day, targetOf(day))));
  });
  test(`${day.title} is well formed`, () => {
    assert.ok(day.fold === "vertical" ? day.cols % 2 === 0 : day.rows % 2 === 0, "the crease sits between cells");
    assert.ok(day.cols <= 6, "at most 6 columns so phone windows stay at least 44 px");
    const vertical = day.fold === "vertical";
    for (const [c, r] of day.pairs) {
      assert.ok(vertical ? c < day.cols / 2 : r < day.rows / 2, "pairs sit on the near layer");
      assert.ok(c >= 0 && r >= 0 && c < day.cols && r < day.rows);
    }
    assert.ok(day.pin[0] < day.cols && day.pin[1] < day.rows);
    assert.ok(day.line.length > 0 && day.title.length > 0);
  });
}

test("day rollover, issue number and dates are UTC", () => {
  assert.equal(issueNumber("2026-11-22"), 1);
  assert.equal(issueNumber("2026-12-08"), 17);
  assert.equal(dayIndex("2026-11-22", 12), 0);
  assert.equal(dayIndex("2026-12-04", 12), 0);
  assert.equal(dayIndex("2026-11-21", 12), 11);
  assert.equal(utcToday(new Date("2026-11-26T23:59:59Z")), "2026-11-26");
  assert.equal(utcToday(new Date("2026-11-27T00:00:00Z")), "2026-11-27");
  assert.equal(utcToday(new Date("2026-11-27T00:30:00+01:00")), "2026-11-26");
  assert.equal(previousDate("2026-12-01"), "2026-11-30");
  assert.equal(previousDate("2027-01-01"), "2026-12-31");
  assert.equal(formatDay("2026-12-08"), "8 Dec");
  assert.equal(issueNumber("2027-03-29"), 128); // across DST in other zones, still whole days
});

test("every date from 27 Nov 2026 to 5 Jan 2027 gets a different sheet", () => {
  const seen = new Set<string>();
  for (let t = Date.parse("2026-11-27T00:00:00Z"); t <= Date.parse("2027-01-05T00:00:00Z"); t += 86_400_000) {
    const day = DAYS[dayIndex(new Date(t).toISOString().slice(0, 10), DAYS.length)]!;
    assert.ok(!seen.has(day.title), `${day.title} repeats`);
    seen.add(day.title);
  }
  assert.ok(DAYS.length >= 45);
});

test("no two sheets draw the same picture", () => {
  const pics = DAYS.map((d) => `${d.fold}${d.cols}x${d.rows}:${[...targetOf(d)].sort().join(" ")}`);
  assert.equal(new Set(pics).size, pics.length);
});
