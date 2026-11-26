# Halfsheet on Reddit (Devvit Web)

The same Halfsheet game, running inside a Reddit post. Nothing about the game changes; this folder only hosts it.

- `src/client/splash.html` is the inline card in the feed: issue number, date, cut count, one button.
- `src/client/game.html` is the expanded view and renders the shared `CreaseGame` from `../src`.
- `src/server/index.ts` holds the answer key. The client gets only the grid size, the fold and the counts. The title and line come back from `/api/reveal` only for the exact sheet.
- Redis keeps each player's save and journey (`save:{userId}`) and how many people opened each day (`opened:{date}`).
- A scheduler task deals a new post at 00:01 UTC. Moderators also get a subreddit menu item, **Post today's Halfsheet**. Installing the app deals today's post.

## Commands

```bash
npm install
npm run build        # vite build -> dist/client + dist/server
npm run typecheck
npx devvit login     # once, opens reddit.com in a browser
npx devvit playtest  # installs to your test subreddit and live-reloads
npx devvit upload    # creates the developers.reddit.com app listing (stays private)
```

Do not run `devvit publish` while the hackathon is open. Upload and playtest only.
