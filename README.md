# Halfsheet

A daily folded sheet. Everyone gets the same paper. Match the window counts, and the sheet opens.

The sheet is folded once, down the middle. A pair cut lands on both layers. One pin does not. The counts along the edge are the only clues. When they hold, the far half turns over and the picture is yours, with one line set on the paper.

A new sheet is dealt at midnight UTC.

## Play

1. Choose **Pair cut** or **Pin**.
2. Tap the paper. Pair cuts sit on the top layer and mirror across the crease. The pin does not.
3. Watch the row and column counts. A count turns paper-white when it holds.
4. When every count holds, the sheet opens by itself.
5. Copy the result. It is three lines and spoils nothing.

Each solved day becomes a closed slip in the stack of the last seven.

Twelve sheets are authored. Do not read `src/lib/crease/days.ts` before you play. That file is the answer key. The tests in `tests/` prove every sheet has exactly one answer.

## Run it

```bash
npm install
npm run dev     # http://localhost:8080
npm test        # solver + save tests
npm run build
```

## On Reddit

`devvit/` wraps the same game as a Devvit Web app: an inline card in the feed, the game in the expanded view, the answer key kept on the server, and each player's save and journey kept in Redis. See `devvit/README.md`.

## Stack

React 19, TanStack Start, Tailwind. No account. On the web the save lives in the browser.

Halfsheet was called Crease until 26 Nov 2026. Saves under the old key `crease-save-v2` still load. Code paths (`src/lib/crease`, `CreaseGame`) keep the old name internally.
