// Writes src/lib/crease/sealed.json from the answer key. Run: npm run seal
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { DAYS } from "../src/lib/crease/days.ts";
import { countsOf, targetOf } from "../src/lib/crease/engine.ts";
import { sealReveal, type SealedSheet } from "../src/lib/crease/seal.ts";

const out: SealedSheet[] = [];
for (const [i, day] of DAYS.entries()) {
  const open = targetOf(day);
  // A fixed IV per sheet keeps the file stable between runs; each key is used once.
  const iv = createHash("sha256").update(`iv:${i}:${day.title}`).digest().subarray(0, 12);
  const sealed = await sealReveal(open, { title: day.title, line: day.line }, new Uint8Array(iv));
  out.push({ fold: day.fold, cols: day.cols, rows: day.rows, need: countsOf(day, open), cuts: day.pairs.length + 1, ...sealed });
}
writeFileSync(new URL("../src/lib/crease/sealed.json", import.meta.url), JSON.stringify(out) + "\n");
console.log(`sealed ${out.length} sheets`);
