# Devpost submission: Halfsheet

Each section below maps to a field on the Devpost form or a requirement in CONTEST-RULES.md.

## Project name
Halfsheet

## Tagline (elevator pitch, 200 characters max)
A daily folded-sheet puzzle for Reddit. Match the window counts and the paper turns over to a picture and one line of writing. Players draw new sheets for the sub.

## Required links
- **App listing:** https://developers.reddit.com/apps/halfsheet-daily
- **Demo post:** https://www.reddit.com/r/CreaseDaily_dev/comments/1y6ccn9/halfsheet_no_5_26_nov/ (required public post in a sub under 200 members)
- **Later activity (same sub):** [No. 6 · 27 Nov](https://www.reddit.com/r/CreaseDaily_dev/comments/1y6fbh5/halfsheet_no_6_27_nov/) has a comment on the line; example player sheet [Lamp at dusk](https://www.reddit.com/r/CreaseDaily_dev/comments/1y6hf6j/player_sheet_by_urichwa_y_27_nov/) by u/Richwa_y
- **Test subreddit (public, under 200 members):** https://www.reddit.com/r/CreaseDaily_dev/
- **Repository (optional):** https://github.com/Richway17/crease
- **Video (optional, under 1 minute):** https://youtu.be/ftGkbf1jZjA — upload `video2/halfsheet-demo-v3.mp4` (38 s, 1920×1080; real Reddit footage of No. 6 and a comment on the line is already in the slot). Placeholder until the file is on YouTube or Vimeo.
- **README:** `devvit/README.md` (app root) and `README.md` (repo root)

## About the project

### Inspiration
Fold a sheet of paper, cut a notch through both layers, open it, and you get a symmetric shape. That's an old childhood trick. Halfsheet turns it backwards: you see only how many holes are in each row and column of the opened sheet, and you work out where the cuts were. One extra rule keeps it from being pure symmetry: a single pin goes through one layer only, so exactly one window has no twin.

We wanted a daily game whose reward is something to talk about rather than a score. So the solved sheet is a small picture, and the day's line is what the comments discuss.

### What it does
- **One sheet a day for everyone**, posted at 00:01 UTC with flair `No. N`.
- **Two tools.** A pair cut opens a window on the top layer and its mirror across the crease. The pin opens one window only.
- **Counts are the only clues.** Every sheet is solver-checked to have exactly one answer, so it can always be solved without guessing.
- **The open.** When every count matches, the far half turns over once and the windows form a picture (a lighthouse, a carp, a fir on 25 Dec), with a title and one line set on the paper. There's no pop-up and no confetti.
- **A spoiler-free share** of three lines: `Halfsheet`, the date, `The counts held.`
- **A practice sheet** for first-time players: a 3 × 4 sheet solved in three taps, with one short line of coaching after each move. It can be skipped and replayed from Rules, and it never shows the day's sheet.
- **Make a sheet.** Players draw their own puzzle in the post. The app shows the counts solvers will get, refuses any sheet whose counts fit more than one picture, and posts accepted sheets from the maker's account with flair `Player sheet`. One a day per person, with a word filter on the title and line.
- **From the sub.** Each daily post links yesterday's most-played player sheet (solves plus comments) on its feed card and in its pinned comment.
- **The last seven.** Solved days collect as a row of closed paper slips. There are no streak flames, medals or modes.

### How it's Reddit-native
- The puzzle is the post. The feed card shows the folded sheet, the cut count and how many have opened it, and after solving it shows your opened sheet.
- The pinned comment asks people to **talk about the line, not the cuts**, so the thread stays spoiler-free and has something to say.
- Player sheets are real posts by real users. They can be reported, removed and deleted like any post, and deleting one deletes its stored drawing. Each daily post then credits the best of them.
- Post flair (`No. N`, `Player sheet`) uses mod-only templates the app sets up on install.
- Saves follow the Reddit account across devices. A join button after solving subscribes only when pressed.

### How we built it
- **Devvit Web**: a React 19 client (inline feed card, expanded game, maker) and a Hono server with Redis. A scheduler deals the daily post. Install, upgrade and post-delete triggers set up flair and clean up data.
- **The server holds the answer key.** A client gets only the fold, grid size and counts. The title and line come back only for the exact solved sheet. We grep both client bundles for answer text before every upload.
- **The solver** does a depth-first search over the top layer with row-completion pruning. It runs in under 15 ms on a 6 × 8 sheet, fast enough to check player sheets live in the browser and again on the server.
- **The sheets** are written as small ASCII drawings, and the build checks each one has a unique answer.
- **Web build** (TanStack Start): there's no server, so each day's title and line are sealed with AES-GCM under a key derived from that day's solved windows. The bundle can't spoil the answer.
- 115 automated tests cover every sheet's uniqueness, saves and migration, sealing, the maker, player-sheet posting rules, the community pick and the practice sheet.

### Challenges we ran into
- **Unique answers with real pictures.** Most symmetric drawings have counts that fit several pictures. We ran the solver over every authored sheet and redrew the ones that failed until each had exactly one answer.
- **Keeping it calm.** Every request for "more" (hints, modes, streak fire) would have broken the paper feel. We kept three colours (ink, paper, brass) and one animation.
- **Reddit's rules for user content.** Player sheets contain typed text, so they post as the user, set `userGeneratedContent`, label the button "Post as u/name", and delete stored data when the post is deleted.
- **Flair.** `submitCustomPost` rejects flair text without a template id, and Reddit refuses mod-only templates that users can edit. The app now creates mod-only templates, writes the number in, and reads it back to confirm.

### Accomplishments that we're proud of
- A rule set we haven't seen elsewhere (mirror cuts plus one asymmetric pin), explained in two sentences.
- A reward that people talk about instead of a score.
- Player-made puzzles that can't be unfair, because the solver won't let an ambiguous sheet through.
- Tap targets of 44 px or more on a 390 px phone, reduced-motion support, and no console errors.

### What we learned
Uniqueness is the whole design problem in a counts puzzle. Running the solver in the content pipeline and in the editor turned it from a worry into a guarantee.

### What's next
- A harder weekend sheet each week, with less nested structure.
- A small weekly collection of player sheets chosen by the sub's comments.
- Publishing after the hackathon, once judging is over, as the rules ask.

## Image gallery (upload in this order)

1. `crease/docs/hero.png`: mid-solve, the opened Lighthouse, and the sheet maker.
2. `crease/docs/feed-card.png`: the feed card with yesterday's player pick.
3. `crease/docs/opened.png`: an opened sheet with its title and line.
4. `crease/docs/maker.png`: the maker confirming "Only your picture fits these counts."
5. `crease/docs/guided.png`: the practice sheet teaching the mirror.

## Built with
devvit, devvit-web, reddit-api, redis, hono, react, typescript, tailwindcss, vite, tanstack-start, node.js, web-crypto, playwright

## Notes for judges
- Open the demo post on mobile or desktop. A first visit starts with the three-tap practice sheet; tap **Skip to today's sheet** to go straight to the day.
- **Make a sheet** is on the feed card.
- The app is uploaded and playtest-installed, not published, as the rules ask.
