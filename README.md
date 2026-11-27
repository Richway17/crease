# Halfsheet

**A daily folded-sheet puzzle for Reddit.** Match the window counts and the sheet opens to a small picture and one line of writing.

- Play on Reddit: [r/CreaseDaily_dev](https://www.reddit.com/r/CreaseDaily_dev/) · App: [developers.reddit.com/apps/halfsheet-daily](https://developers.reddit.com/apps/halfsheet-daily)
- Demo post (the required public post in a sub under 200 members): [Halfsheet No. 5 · 26 Nov](https://www.reddit.com/r/CreaseDaily_dev/comments/1y6ccn9/halfsheet_no_5_26_nov/). The next day's sheet, [No. 6 · 27 Nov](https://www.reddit.com/r/CreaseDaily_dev/comments/1y6fbh5/halfsheet_no_6_27_nov/), already has a comment on the line and a [player sheet](https://www.reddit.com/r/CreaseDaily_dev/comments/1y6hf6j/player_sheet_by_urichwa_y_27_nov/) — *Lamp at dusk* by u/Richwa_y.
- Web build (same game, no Reddit features): [crease-richway2.vercel.app](https://crease-richway2.vercel.app)
- 40-second demo: https://youtu.be/ftGkbf1jZjA

![Mid-solve, the opened Lighthouse sheet, and the sheet maker](docs/hero.png)

## The idea

A sheet of paper is folded in half and someone has cut windows through it. You can't see where. You only get the counts: how many windows are open in each row and each column. Cut the same windows. When every count matches, the far half turns over and the windows form a picture, titled, with one line set on the paper.

Everyone in the subreddit gets the same sheet on the same UTC day, so the comments are about the same picture.

## How to play

1. **Pair cut** (default): tap a window on the top layer. The cut goes through both layers, so its mirror image across the crease opens too.
2. **Pin**: switch tools and tap one window. A pin opens that window only. Every sheet has exactly one.
3. **Counts**: the numbers on the edges are the only clues. A count turns paper-white when its row or column matches.
4. **Open**: when all counts match, the sheet opens by itself. No button, no pop-up.
5. **Share**: three lines that spoil nothing: `Halfsheet`, the date, `The counts held.`

First-time players get a three-tap **practice sheet** (3 × 4) that teaches the mirror, the pin and the counts by playing. It can be skipped and replayed from **Rules**. It's a separate sheet and never shows the day's answer.

Every sheet is checked by a solver to have exactly one answer, so it can always be worked out from the counts, without guessing.

## What's Reddit-native

The Devvit app in [`devvit/`](devvit/) runs the game inside posts:

<img src="docs/feed-card.png" alt="The feed card: today's folded sheet, cut count, opened count, and yesterday's player pick" width="390">

- **One post a day** at 00:01 UTC, flaired `No. N`, plus a pinned comment that asks people to talk about the line, not the cuts.
- **Feed card**: today's folded sheet, the cut count, how many people have opened it, and your opened sheet once you've solved it.
- **Make a sheet**: anyone can draw a puzzle (one a day). The app accepts it only if the counts have exactly one answer, then posts it from the maker's account with flair `Player sheet`. Solvers see the counts only. Example: [Lamp at dusk](https://www.reddit.com/r/CreaseDaily_dev/comments/1y6hf6j/player_sheet_by_urichwa_y_27_nov/) by u/Richwa_y.
- **From the sub**: each daily post links yesterday's most-played player sheet (solves plus comments; on a tie, the earliest post wins).
- **Join**: after solving, a quiet button subscribes you to the sub for tomorrow's sheet. It only acts when pressed.
- **Saves** follow your Reddit account across devices.

The answer key stays on the server. A client gets the fold, the grid size and the counts. The title and line come back only for the exact solved sheet.

See [`devvit/README.md`](devvit/README.md) for moderator notes and the data the app keeps.

## Content

45 authored sheets (22 Nov 2026 to 5 Jan 2027), 4 to 6 windows wide, so every window is a 44 px+ tap target on a phone. 40 of them draw pictures: a lighthouse, a carp, a fir for 25 Dec. After 5 Jan the cycle repeats, and player sheets add new puzzles every day.

## Build and test

```bash
npm install
npm test          # solver (every sheet has one answer), saves, sealing, maker, player sheets, practice
npm run build     # web build; seals each day's reward so the bundle holds no answers
npm run dev       # http://localhost:8080

cd devvit
npm install
npm run typecheck && npm run build
npx devvit playtest <test-subreddit>
```

`src/lib/crease/days.ts` is the answer key: don't read it before you play. The web build has no server, so it ships each day's title and line encrypted with a key derived from that day's solved sheet (`scripts/seal.ts`).

## Stack

React 19, Tailwind 4, TanStack Start (web), Devvit Web with Hono and Redis (Reddit). No accounts on the web; the save stays in the browser.

Halfsheet was called Crease until 26 Nov 2026. Saves under the old key `crease-save-v2` still load. Internal code paths (`src/lib/crease`, `CreaseGame`) keep the old name.
