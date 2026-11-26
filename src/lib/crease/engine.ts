export type Fold = "vertical" | "horizontal";
export type Cell = [number, number];

export type Day = {
  title: string;
  fold: Fold;
  cols: number;
  rows: number;
  pairs: Cell[];
  pin: Cell;
  line: string;
};

export type Shape = Pick<Day, "fold" | "cols" | "rows">;

export const EPOCH = Date.parse("2026-11-22T00:00:00Z");

export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dayIndex(iso: string, count: number): number {
  const n = Math.round((Date.parse(`${iso}T00:00:00Z`) - EPOCH) / 86_400_000);
  return ((n % count) + count) % count;
}

export function issueNumber(iso: string): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - EPOCH) / 86_400_000) + 1;
}

export function formatDay(iso: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [, month, date] = iso.split("-").map(Number);
  return `${date} ${months[(month ?? 1) - 1]}`;
}

export function previousDate(iso: string): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

export function keyOf(col: number, row: number): string {
  return `${col},${row}`;
}

export function mirrorOf(day: Shape, col: number, row: number): Cell {
  if (day.fold === "vertical") return [day.cols - 1 - col, row];
  return [col, day.rows - 1 - row];
}

export function onOriginHalf(day: Shape, col: number, row: number): boolean {
  if (day.fold === "vertical") return col < day.cols / 2;
  return row < day.rows / 2;
}

export function openingsFor(day: Shape, pairs: Cell[], pin: Cell | null): Set<string> {
  const open = new Set<string>();
  for (const [col, row] of pairs) {
    open.add(keyOf(col, row));
    const [mirrorCol, mirrorRow] = mirrorOf(day, col, row);
    open.add(keyOf(mirrorCol, mirrorRow));
  }
  if (pin) open.add(keyOf(pin[0], pin[1]));
  return open;
}

export function targetOf(day: Day): Set<string> {
  return openingsFor(day, day.pairs, day.pin);
}

export function parOf(day: Day): number {
  return day.pairs.length + 1;
}

export type Counts = { cols: number[]; rows: number[] };

export function countsOf(day: Shape, open: Set<string>): Counts {
  const cols = Array.from({ length: day.cols }, () => 0);
  const rows = Array.from({ length: day.rows }, () => 0);
  for (const key of open) {
    const [col, row] = key.split(",").map(Number);
    cols[col ?? 0] += 1;
    rows[row ?? 0] += 1;
  }
  return { cols, rows };
}

export function countsMatch(have: Counts, need: Counts): boolean {
  return have.cols.every((count, index) => count === need.cols[index]) && have.rows.every((count, index) => count === need.rows[index]);
}

function deducePin(day: Day, cols: number[], rows: number[]): Cell | null {
  if (day.fold === "vertical") {
    const oddRows = rows.flatMap((count, index) => (count % 2 === 1 ? [index] : []));
    if (oddRows.length !== 1) return null;
    const diffs: [number, number, number][] = [];
    for (let col = 0; col < day.cols / 2; col += 1) {
      const mirror = day.cols - 1 - col;
      const delta = (cols[col] ?? 0) - (cols[mirror] ?? 0);
      if (delta !== 0) diffs.push([col, mirror, delta]);
    }
    if (diffs.length !== 1 || Math.abs(diffs[0]?.[2] ?? 0) !== 1) return null;
    const [left, right, delta] = diffs[0] as [number, number, number];
    return [delta > 0 ? left : right, oddRows[0] ?? 0];
  }
  const oddCols = cols.flatMap((count, index) => (count % 2 === 1 ? [index] : []));
  if (oddCols.length !== 1) return null;
  const diffs: [number, number, number][] = [];
  for (let row = 0; row < day.rows / 2; row += 1) {
    const mirror = day.rows - 1 - row;
    const delta = (rows[row] ?? 0) - (rows[mirror] ?? 0);
    if (delta !== 0) diffs.push([row, mirror, delta]);
  }
  if (diffs.length !== 1 || Math.abs(diffs[0]?.[2] ?? 0) !== 1) return null;
  const [top, bottom, delta] = diffs[0] as [number, number, number];
  return [oddCols[0] ?? 0, delta > 0 ? top : bottom];
}

function countFills(colNeed: number[], rowNeed: number[]): number {
  const height = rowNeed.length;
  const width = colNeed.length;
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => -1));

  function propagate(): boolean {
    let changed = true;
    while (changed) {
      changed = false;
      for (let row = 0; row < height; row += 1) {
        const unknown: number[] = [];
        let filled = 0;
        for (let col = 0; col < width; col += 1) {
          const cell = grid[row]?.[col];
          if (cell === 1) filled += 1;
          else if (cell === -1) unknown.push(col);
        }
        const need = (rowNeed[row] ?? 0) - filled;
        if (need < 0 || need > unknown.length) return false;
        if (unknown.length > 0 && (need === 0 || need === unknown.length)) {
          for (const col of unknown) {
            const line = grid[row];
            if (line) line[col] = need === 0 ? 0 : 1;
          }
          changed = true;
        }
      }
      for (let col = 0; col < width; col += 1) {
        const unknown: number[] = [];
        let filled = 0;
        for (let row = 0; row < height; row += 1) {
          const cell = grid[row]?.[col];
          if (cell === 1) filled += 1;
          else if (cell === -1) unknown.push(row);
        }
        const need = (colNeed[col] ?? 0) - filled;
        if (need < 0 || need > unknown.length) return false;
        if (unknown.length > 0 && (need === 0 || need === unknown.length)) {
          for (const row of unknown) {
            const line = grid[row];
            if (line) line[col] = need === 0 ? 0 : 1;
          }
          changed = true;
        }
      }
    }
    return true;
  }

  function search(): number {
    if (!propagate()) return 0;
    let pickRow = -1;
    let pickCol = -1;
    for (let row = 0; row < height && pickRow < 0; row += 1) {
      for (let col = 0; col < width; col += 1) {
        if (grid[row]?.[col] === -1) {
          pickRow = row;
          pickCol = col;
          break;
        }
      }
    }
    if (pickRow < 0) return 1;
    let total = 0;
    for (const value of [1, 0]) {
      const snapshot = grid.map((line) => line.slice());
      const line = grid[pickRow];
      if (line) line[pickCol] = value;
      total += search();
      for (let row = 0; row < height; row += 1) {
        const next = snapshot[row];
        if (next) grid[row] = next.slice();
      }
      if (total > 1) return total;
    }
    return total;
  }

  return search();
}

/** A day is fair when the counts force exactly one sheet, and the odd line finds the pin. */
export function verifyDay(day: Day): void {
  const open = targetOf(day);
  if (open.size !== day.pairs.length * 2 + 1) {
    throw new Error(`${day.title} pin sits on a pair cut`);
  }
  const { cols, rows } = countsOf(day, open);
  const pin = deducePin(day, cols, rows);
  if (!pin || pin[0] !== day.pin[0] || pin[1] !== day.pin[1]) {
    throw new Error(`${day.title} pin is not fixed by the counts`);
  }
  const [pinCol, pinRow] = pin;
  let fills = 0;
  if (day.fold === "vertical") {
    const colNeed: number[] = [];
    for (let col = 0; col < day.cols / 2; col += 1) {
      const mirror = day.cols - 1 - col;
      colNeed.push(pinCol === col ? (cols[mirror] ?? 0) : (cols[col] ?? 0));
    }
    const rowNeed = rows.map((count, row) => (row === pinRow ? (count - 1) / 2 : count / 2));
    fills = countFills(colNeed, rowNeed);
  } else {
    const rowNeed: number[] = [];
    for (let row = 0; row < day.rows / 2; row += 1) {
      const mirror = day.rows - 1 - row;
      rowNeed.push(pinRow === row ? (rows[mirror] ?? 0) : (rows[row] ?? 0));
    }
    const colNeed = cols.map((count, col) => (col === pinCol ? (count - 1) / 2 : count / 2));
    fills = countFills(colNeed, rowNeed);
  }
  if (fills !== 1) throw new Error(`${day.title} has ${fills} count-matches`);
}
