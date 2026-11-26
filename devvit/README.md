# Halfsheet

**A daily folded-sheet puzzle that lives in a Reddit post.**

Every day at midnight UTC, Halfsheet posts one new sheet of paper to the subreddit. The sheet is folded in half, and someone has cut windows through it. You can't see where. All you get are the numbers along the edges: how many windows are open in each row and each column.

Your job is to cut the same windows. When every count matches, the far half of the sheet turns over and the windows form a small picture, with its title and one line of writing set on the paper. That picture is the reward. Everyone in the sub gets the same sheet on the same day, so the comments can talk about it together.

It's for anyone who likes a five-minute logic puzzle with their coffee. There are no timers, no lives, no ads and no accounts beyond Reddit.

## How to play

1. Open today's post and tap **Unfold today's sheet**.
2. **Pair cut** (the default tool): tap a window on the top layer (the left half, or the top half on an across-fold). Because the paper is folded, the cut goes through both layers, so the matching window on the other half opens too.
3. **Pin**: switch to Pin and tap one window. The pin goes through one layer only, so it opens just that window. Every sheet has exactly one pin.
4. Watch the counts. A count turns bright when its row or column matches.
5. When every count matches, the sheet opens by itself. Tap **Copy result** to share three spoiler-free lines (game name, date, "The counts held.").

New players start with a three-tap **practice sheet** that teaches the mirror, the pin and the counts by playing it. It can be skipped, and replayed later from **Rules**. It is its own tiny sheet and never shows the day's answer. Tap **Rules** under the sheet for a one-paragraph reminder. Every sheet is checked by a solver to have exactly one answer, so it can always be worked out from the counts alone, with no guessing.

## What you see in the subreddit

- **One post a day**, titled `Halfsheet No. N · date`, with post flair `No. N`. Posts never name the picture.
- **A pinned comment** on each post invites people to talk about the line, not the cuts, so nobody gets spoiled.
- **From the sub**: each daily post links yesterday's most-played player sheet (solves plus comments; on a tie, the earliest post wins) on the feed card and in the pinned comment. It shows the sheet's title and maker, never its picture or line. With no player sheets, nothing is shown.
- **The feed card** shows the folded sheet, the cut count and how many people have opened it today. After you solve it, the card shows your opened sheet.
- **The last seven**: under the sheet, your last seven days are a row of paper slips; solved days are folded closed.
- **Join prompt**: after solving, a quiet button lets you join the subreddit for tomorrow's sheet. It only subscribes when you press it.

## Make a sheet (player-made puzzles)

Anyone can draw a sheet for the community, one per person per day.

1. Tap **Make a sheet** on the feed card, or **Make a sheet for the sub** after solving.
2. Pick the fold (down the middle or across) and the size (4 to 6 wide, 4 to 8 tall).
3. Draw a picture with pair cuts and exactly one pin. The counts that solvers will see appear around the edges as you draw.
4. Halfsheet checks your sheet as you go. If the counts could fit more than one picture, it tells you, gently, and asks you to add or move a cut. Only sheets with exactly one answer can be posted.
5. Give it a title (up to 24 letters) and one line (up to 80 letters). A basic word filter blocks slurs and obvious profanity.
6. Tap **Post as u/yourname**. The sheet goes up as a new post **from your own account**, with flair `Player sheet` and the title `Player sheet by u/yourname · date`. The picture, pin, title and line stay on the server; solvers only ever see the counts until they open it.

You can delete your post like any other Reddit post. When a post is deleted, Halfsheet deletes the stored picture, title and line too.

## For moderators

- **Installing** the app posts today's sheet straight away.
- **Daily posts** go up automatically at 00:01 UTC. If one is missed, use the subreddit menu item **Post today's Halfsheet**.
- **Player sheets** are normal posts by normal users: report, remove and lock them as usual. Removing or deleting one removes its stored content.
- Flair is set automatically. On install and upgrade the app adds two mod-only post flair templates, `No.` and `Player sheet`, and writes the issue number into the first. If your sub doesn't allow it, posting still works and the flair is skipped.

## Data the app keeps

- Each player's progress on today's sheet and their last solved days (Redis, keyed by Reddit user id). Saves expire 30 days after the last play.
- How many people opened each sheet (a count, plus the list of user ids for 30 days so nobody is counted twice).
- Player-made sheets: the drawing, title, line and the maker's username, until the post is deleted.
- Nothing is sent to any outside service.

## For developers

The game itself lives one folder up (`../src`) and is shared with the web build; this folder hosts it on Reddit.

- `src/client/splash.html` is the inline feed card, `game.html` the expanded game, `maker.html` the sheet maker.
- `src/server/index.ts` holds the answer key and the player sheets. The client gets only the fold, grid size and counts. `/api/reveal` returns the title and line only for the exact sheet.
- `src/server/player.ts` is the player-sheet logic (uniqueness check, one-a-day limit, word filter), tested in `../tests/player.test.ts`.

```bash
npm install
npm run build        # vite build -> dist/client + dist/server
npm run typecheck
npx devvit playtest <your-test-subreddit>
npx devvit upload    # creates the private developers.reddit.com listing
```

The app stays private for the hackathon: upload and playtest only; do not publish.
