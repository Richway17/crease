import { verifyDay, type Day, type Fold } from "./engine.ts";

/**
 * The answer key. Do not read before you play.
 *
 * Each sheet is drawn as text: `#` is a window opened by a pair cut (it must mirror across the
 * crease), `*` is the one pin, `.` is paper. The open windows draw the picture.
 */
function sheet(title: string, line: string, fold: Fold, art: string[]): Day {
  const rows = art.length;
  const cols = art[0]?.length ?? 0;
  const pairs: [number, number][] = [];
  let pin: [number, number] | null = null;
  art.forEach((text, row) => {
    if (text.length !== cols) throw new Error(`${title}: row ${row} is ${text.length} wide, not ${cols}`);
    [...text].forEach((mark, col) => {
      const mirror = fold === "vertical" ? art[row]?.[cols - 1 - col] : art[rows - 1 - row]?.[col];
      const near = fold === "vertical" ? col < cols / 2 : row < rows / 2;
      if (mark === "#") {
        if (mirror !== "#") throw new Error(`${title}: window ${col},${row} has no mirror`);
        if (near) pairs.push([col, row]);
      } else if (mark === "*") {
        if (pin) throw new Error(`${title}: two pins`);
        pin = [col, row];
      } else if (mark !== ".") throw new Error(`${title}: unknown mark ${mark}`);
    });
  });
  if (!pin) throw new Error(`${title}: no pin`);
  return { title, line, fold, cols, rows, pairs, pin };
}

const V = "vertical" as const;
const H = "horizontal" as const;

export const DAYS: Day[] = [
  // 22–26 Nov 2026: already dealt, kept as they were.
  { title: "Wick", fold: "vertical", cols: 6, rows: 4, pairs: [[2, 1], [2, 2]], pin: [2, 0], line: "The pin is the flame." },
  { title: "Stake", fold: "vertical", cols: 6, rows: 4, pairs: [[2, 0], [2, 1], [2, 2]], pin: [3, 3], line: "One foot sits off the post." },
  { title: "Rung", fold: "horizontal", cols: 4, rows: 6, pairs: [[1, 0], [2, 0], [1, 1], [2, 1]], pin: [0, 1], line: "A nick in the second bar." },
  {
    title: "Table",
    fold: "vertical",
    cols: 6,
    rows: 4,
    pairs: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
    pin: [3, 3],
    line: "The loose foot is the pin.",
  },
  {
    title: "Rafter",
    fold: "vertical",
    cols: 6,
    rows: 4,
    pairs: [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]],
    pin: [2, 3],
    line: "A stone under the roof.",
  },
  // From 27 Nov 2026: pictures.
  sheet("Toadstool", "A small one came up after the rain.", V, [
    ".####.",
    "######",
    "######",
    "..##..",
    "..##*.",
    "..##..",
  ]),
  sheet("Cup", "The handle has turned toward you.", V, [
    ".####.",
    ".####*",
    ".####.",
    "######",
  ]),
  sheet("Tulip", "One leaf turns to the light.", V, [
    ".####.",
    ".####.",
    "..##..",
    "..##*.",
    "..##..",
    "..##..",
  ]),
  sheet("Croft", "Smoke from one chimney, so someone is in.", V, [
    "....*.",
    "..##..",
    ".####.",
    "######",
    ".####.",
    ".####.",
  ]),
  sheet("Anvil", "A spark flew left and went out.", V, [
    "*.....",
    "######",
    ".####.",
    "..##..",
    ".####.",
  ]),
  sheet("Lamp", "Pull the cord once and go to bed.", V, [
    ".####.",
    "######",
    "..##*.",
    "..##..",
    "..##..",
    ".####.",
  ]),
  sheet("Ladder", "Someone left a paint pot on the second rung.", V, [
    ".#..#.",
    ".####*",
    ".#..#.",
    ".####.",
    ".#..#.",
    ".####.",
    ".#..#.",
  ]),
  sheet("Spoon", "It was stirring something sweet.", H, [
    "......",
    "##...*",
    "######",
    "######",
    "##....",
    "......",
  ]),
  sheet("Acorn", "The stalk points where it fell from.", V, [
    "...*..",
    ".####.",
    "######",
    "######",
    ".####.",
    "..##..",
  ]),
  sheet("Tent", "A lantern hangs from one rope.", V, [
    "..##..",
    ".####.",
    "######",
    "######",
    "*.....",
  ]),
  sheet("Blade", "A nick near the point.", H, [
    ".#....",
    ".#..*.",
    "######",
    "######",
    ".#....",
    ".#....",
  ]),
  sheet("Chime", "It rang once, to the right.", V, [
    "..##..",
    ".####.",
    ".####.",
    ".####.",
    "######",
    "...*..",
  ]),
  sheet("Lighthouse", "One beam is out over the water.", V, [
    "..##..",
    ".####*",
    "..##..",
    "..##..",
    "..##..",
    ".####.",
    ".####.",
    "######",
  ]),
  sheet("Key", "It only turns one way.", H, [
    "##....",
    "######",
    "######",
    "##...*",
  ]),
  sheet("Frost Guest", "His nose points east, toward morning.", V, [
    "..##..",
    "..##*.",
    ".####.",
    ".####.",
    "######",
    "######",
    ".####.",
  ]),
  sheet("Carp", "It is saying something in bubbles.", H, [
    "#....*",
    "#.###.",
    "######",
    "######",
    "#.###.",
    "#.....",
  ]),
  sheet("Umbrella", "The handle hooks to the right.", V, [
    "..##..",
    ".####.",
    "######",
    "..##..",
    "..##..",
    "...*..",
  ]),
  sheet("Pane", "One pane is lit.", V, [
    "######",
    "#*##.#",
    "######",
    "#.##.#",
    "######",
  ]),
  sheet("Comet", "It passed a smaller star.", H, [
    "*...##",
    "..####",
    "######",
    "######",
    "..####",
    "....##",
  ]),
  sheet("Gate", "A fox waits by one post.", V, [
    "######",
    ".#..#.",
    "######",
    ".#..#.",
    ".#..#.",
    ".#..#*",
  ]),
  sheet("Pagoda", "A bell hangs from one eave.", V, [
    "..##..",
    "######",
    "*####.",
    "######",
    ".####.",
    "######",
    ".####.",
  ]),
  sheet("Arch", "A cat sits in the doorway.", V, [
    "######",
    "######",
    "##..##",
    "#....#",
    "#....#",
    "#..*.#",
  ]),
  sheet("Kite", "The tail found the wind.", V, [
    "..##..",
    ".####.",
    "######",
    ".####.",
    "..##..",
    "...*..",
  ]),
  sheet("Pencil", "It wrote one word above the line.", H, [
    ".....*",
    "#####.",
    "######",
    "######",
    "#####.",
    "......",
  ]),
  sheet("Keep", "Someone raised a flag at dawn.", V, [
    "..*...",
    "#.##.#",
    "######",
    "######",
    "######",
  ]),
  sheet("Wayside", "A wreath hangs on one arm.", V, [
    "..##..",
    "######",
    "*.##..",
    "..##..",
    "..##..",
  ]),
  sheet("Parcel", "A tag hangs from the left.", V, [
    ".#..#.",
    "######",
    "######",
    "######",
    "*.....",
  ]),
  sheet("Taper", "The flame leans from the door.", V, [
    "...*..",
    "..##..",
    "..##..",
    "..##..",
    "..##..",
    ".####.",
    "######",
  ]),
  sheet("Fir", "The star never sits quite straight.", V, [
    "..*...",
    "..##..",
    "..##..",
    ".####.",
    ".####.",
    "######",
    "..##..",
    "..##..",
  ]),
  sheet("Ribbon", "One tail hangs lower.", H, [
    "#....#",
    "##..##",
    "######",
    "######",
    "##*.##",
    "#....#",
  ]),
  sheet("Spruce", "A bird took the top branch.", V, [
    "...*..",
    "..##..",
    ".####.",
    "..##..",
    ".####.",
    "######",
    "..##..",
  ]),
  sheet("Toast", "One drop missed the rim.", V, [
    "######",
    "*####.",
    "..##..",
    "..##..",
    "######",
  ]),
  sheet("Message", "It washed up on the left.", V, [
    "..##..",
    "..##..",
    ".####.",
    "######",
    "######",
    "*.....",
  ]),
  sheet("Glider", "One cloud below the wing.", H, [
    "..#...",
    "#.#...",
    "######",
    "######",
    "#.#...",
    "..#.*.",
  ]),
  sheet("Hourglass", "One grain is still falling.", V, [
    "######",
    ".####.",
    "..##..",
    ".*##..",
    ".####.",
    "######",
  ]),
  sheet("Pear", "The stalk leans after the leaf.", V, [
    "....*.",
    "..##..",
    ".####.",
    "######",
    "######",
    ".####.",
  ]),
  sheet("Top", "It wobbled before it fell.", V, [
    "...*..",
    "######",
    ".####.",
    "..##..",
  ]),
  sheet("Vase", "Someone brought one stem.", V, [
    "....*.",
    "..##..",
    "..##..",
    ".####.",
    "######",
    ".####.",
  ]),
  sheet("Apple", "Someone left the stalk.", V, [
    "...*..",
    ".####.",
    "######",
    "######",
    ".####.",
  ]),
  sheet("Fountain", "A coin at the bottom, heads up.", V, [
    "#.##.#",
    "#*##.#",
    "######",
    "..##..",
    "######",
  ]),
];

for (const day of DAYS) verifyDay(day);
