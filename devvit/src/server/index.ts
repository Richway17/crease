import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { context, createServer, getServerPort, reddit, redis } from "@devvit/web/server";
import type { TriggerResponse, UiResponse } from "@devvit/web/shared";
// The answer key stays on the server. The client never imports it.
import { DAYS } from "../../../src/lib/crease/days.ts";
import { formatDay, utcToday } from "../../../src/lib/crease/engine.ts";
import { dayFor, puzzleOf, revealOf } from "../../../src/lib/crease/puzzle.ts";
import { parseSave, type Save } from "../../../src/lib/crease/save.ts";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A post keeps the date it was dealt for. A post without one plays today's sheet. */
function postDate(): string {
  const date = (context.postData as { date?: unknown } | undefined)?.date;
  return typeof date === "string" && ISO.test(date) && date <= utcToday() ? date : utcToday();
}

export const DISCUSSION = [
  "**Talk about the line, not the cuts.**",
  "",
  "When the counts hold, the sheet opens and one line is set on the paper. What does it make you think of? Where have you seen it?",
  "",
  "Please leave cuts, pins and counts out of this thread so everyone can open the sheet themselves.",
].join("\n");

async function dealSheet(date = utcToday()) {
  const puzzle = puzzleOf(dayFor(DAYS, date), date);
  const subredditName = context.subredditName ?? "";
  const flair = `No. ${puzzle.issue}`;
  const post = await reddit.submitCustomPost({
    title: `Halfsheet No. ${puzzle.issue} · ${formatDay(date)}`,
    entry: "default",
    postData: { date },
    flairText: flair,
    textFallback: { text: `Halfsheet No. ${puzzle.issue}. Today's folded sheet. Open it on new Reddit or in the app.` },
  });
  await redis.set(`dealt:${subredditName || "sub"}:${date}`, post.id);
  // Post flair with the sheet number. Best effort: a subreddit can restrict flair.
  await reddit
    .setPostFlair({ subredditName, postId: post.id, text: flair, backgroundColor: "#12161c", textColor: "light" })
    .catch((error) => console.error(`flair failed: ${error}`));
  // A pinned thread about the line, never the cuts.
  try {
    const comment = await reddit.submitComment({ id: post.id, text: DISCUSSION, runAs: "APP" });
    await comment.distinguish(true);
  } catch (error) {
    console.error(`discussion comment failed: ${error}`);
  }
  return post;
}

const api = new Hono();

api.get("/today", async (c) => {
  const date = postDate();
  const puzzle = puzzleOf(dayFor(DAYS, date), date);
  const opened = Number((await redis.get(`opened:${date}`)) ?? 0);
  return c.json({ puzzle, opened, username: context.username ?? null });
});

api.post("/reveal", async (c) => {
  const body = await c.req.json<{ date?: string; open?: unknown }>().catch(() => ({}) as { date?: string; open?: unknown });
  const date = typeof body.date === "string" && ISO.test(body.date) && body.date <= utcToday() ? body.date : null;
  const open = Array.isArray(body.open) ? body.open.filter((k): k is string => typeof k === "string").slice(0, 400) : [];
  if (!date) return c.json({ reveal: null }, 400);
  const reveal = revealOf(dayFor(DAYS, date), open);
  if (!reveal) return c.json({ reveal: null }, 200);
  const user = context.userId;
  if (user) {
    const first = await redis.zAdd(`openers:${date}`, { member: user, score: Date.now() });
    if (first) await redis.incrBy(`opened:${date}`, 1);
  }
  return c.json({ reveal });
});

api.get("/save", async (c) => {
  const user = context.userId;
  if (!user) return c.json({ save: null });
  const raw = await redis.get(`save:${user}`);
  let save: Save | null = null;
  try {
    save = raw ? parseSave(JSON.parse(raw)) : null;
  } catch {
    save = null;
  }
  return c.json({ save });
});

api.post("/save", async (c) => {
  const user = context.userId;
  if (!user) return c.json({ ok: false }, 200);
  const save = parseSave(await c.req.json().catch(() => null));
  if (!save) return c.json({ ok: false }, 400);
  await redis.set(`save:${user}`, JSON.stringify(save));
  return c.json({ ok: true });
});

api.post("/join", async (c) => {
  if (!context.userId) return c.json({ ok: false }, 401);
  try {
    await reddit.subscribeToCurrentSubreddit();
    return c.json({ ok: true });
  } catch (error) {
    console.error(`join failed: ${error}`);
    return c.json({ ok: false }, 200);
  }
});

const internal = new Hono();

internal.post("/menu/post-today", async (c) => {
  try {
    const post = await dealSheet();
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}` });
  } catch (error) {
    console.error(`post-today failed: ${error}`);
    return c.json<UiResponse>({ showToast: "Could not post today's sheet" }, 400);
  }
});

internal.post("/scheduler/daily-sheet", async (c) => {
  const date = utcToday();
  const done = await redis.get(`dealt:${context.subredditName ?? "sub"}:${date}`);
  if (!done) await dealSheet(date);
  return c.json({ status: "ok" });
});

internal.post("/triggers/on-app-install", async (c) => {
  try {
    const post = await dealSheet();
    return c.json<TriggerResponse>({ status: "success", message: `Dealt today's sheet as ${post.id}` });
  } catch (error) {
    return c.json<TriggerResponse>({ status: "error", message: `Could not deal today's sheet: ${error}` }, 400);
  }
});

const app = new Hono();
app.route("/api", api);
app.route("/internal", internal);

serve({ fetch: app.fetch, createServer, port: getServerPort() });
