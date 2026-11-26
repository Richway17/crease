import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { context, createServer, getServerPort, reddit, redis } from "@devvit/web/server";
import type { TriggerResponse, UiResponse } from "@devvit/web/shared";
// The answer key stays on the server. The client never imports it.
import { DAYS } from "../../../src/lib/crease/days.ts";
import { formatDay, previousDate, utcToday } from "../../../src/lib/crease/engine.ts";
import { dayFor, puzzleOf, revealOf } from "../../../src/lib/crease/puzzle.ts";
import { parseSave, type Save } from "../../../src/lib/crease/save.ts";
import { SHEET_ID, makeSheet, parseStored, pickBest, pickLine, playerPuzzle, playerReveal, postTitle, type Candidate, type Pick, type StoredSheet } from "./player.ts";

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

type FlairIds = { daily?: string; player?: string };
const FLAIR_LOOK = {
  daily: { backgroundColor: "#12161c", textColor: "light" as const },
  player: { backgroundColor: "#f4efe4", textColor: "dark" as const },
};

/** Finds or makes a mod-only post flair template with exactly this text. */
async function templateFor(text: string, kind: keyof FlairIds): Promise<string> {
  const subredditName = context.subredditName ?? "";
  const found = (await reddit.getPostFlairTemplates(subredditName)).find((t) => t.text === text);
  if (found) return found.id;
  return (await reddit.createPostFlairTemplate({ subredditName, text, modOnly: true, ...FLAIR_LOOK[kind] })).id;
}

/** Makes sure the sub has the two post flair templates the app uses. Silent when not allowed. */
async function ensureFlairs(): Promise<FlairIds> {
  const ids: FlairIds = {};
  try {
    ids.daily = await templateFor("No.", "daily");
    ids.player = await templateFor("Player sheet", "player");
    await redis.set(`flairs:${context.subredditName ?? ""}`, JSON.stringify(ids));
  } catch (error) {
    console.error(`flair templates unavailable: ${error}`);
  }
  return ids;
}

async function flairIds(): Promise<FlairIds> {
  const raw = await redis.get(`flairs:${context.subredditName ?? ""}`);
  if (raw) {
    try {
      return JSON.parse(raw) as FlairIds;
    } catch {
      // fall through and rebuild
    }
  }
  return ensureFlairs();
}

/**
 * Applies flair by template id. The daily template says "No." and the app (a moderator) writes the number in;
 * if Reddit keeps the template's own text, an exact "No. N" template is used instead. Gives up quietly.
 */
async function applyFlair(postId: `t3_${string}`, kind: keyof FlairIds, text: string) {
  const subredditName = context.subredditName ?? "";
  try {
    const id = (await flairIds())[kind];
    if (!id) throw new Error("no template");
    await reddit.setPostFlair({ subredditName, postId, flairTemplateId: id, text });
    const shown = (await reddit.getPostById(postId)).flair?.text;
    if (shown !== text) await reddit.setPostFlair({ subredditName, postId, flairTemplateId: await templateFor(text, kind), text });
    console.log(`flair ${postId}: ${shown === text ? text : `${text} (exact template)`}`);
  } catch (error) {
    console.error(`flair failed: ${error}`);
  }
}

/** Yesterday's best player sheet, picked once when today's sheet is dealt. */
async function pickFor(date: string): Promise<Pick | null> {
  const day = previousDate(date);
  const ids = await redis.zRange(`sheets:${day}`, 0, -1).catch(() => []);
  const candidates: Candidate[] = [];
  for (const { member: id, score } of ids) {
    const sheet = await loadSheet(id);
    if (!sheet?.postId) continue;
    try {
      const post = await reddit.getPostById(sheet.postId as `t3_${string}`);
      if (post.removed || post.spam) continue;
      candidates.push({
        id,
        title: sheet.day.title,
        maker: sheet.maker,
        url: `https://www.reddit.com${post.permalink}`,
        solves: Number((await redis.get(`opened:sheet:${id}`)) ?? 0),
        // Leave out the app's own pinned comment.
        comments: Math.max(0, post.numberOfComments - 1),
        createdAt: score,
      });
    } catch {
      // A deleted post drops out.
    }
  }
  const pick = pickBest(candidates);
  if (pick) await redis.set(`pick:${context.subredditName ?? "sub"}:${date}`, JSON.stringify(pick));
  return pick;
}

async function pickOf(date: string): Promise<Pick | null> {
  const raw = await redis.get(`pick:${context.subredditName ?? "sub"}:${date}`);
  try {
    return raw ? (JSON.parse(raw) as Pick) : null;
  } catch {
    return null;
  }
}

async function dealSheet(date = utcToday()) {
  const puzzle = puzzleOf(dayFor(DAYS, date), date);
  const subredditName = context.subredditName ?? "";
  const flair = `No. ${puzzle.issue}`;
  const post = await reddit.submitCustomPost({
    title: `Halfsheet No. ${puzzle.issue} · ${formatDay(date)}`,
    entry: "default",
    postData: { date },
    textFallback: { text: `Halfsheet No. ${puzzle.issue}. Today's folded sheet. Open it on new Reddit or in the app.` },
  });
  await redis.set(`dealt:${subredditName || "sub"}:${date}`, post.id);
  // Post flair with the sheet number. Best effort: a subreddit can restrict flair.
  await applyFlair(post.id, "daily", flair);
  const pick = await pickFor(date).catch(() => null);
  // A pinned thread about the line, never the cuts.
  try {
    const text = pick ? `${DISCUSSION}\n\n${pickLine(pick)}` : DISCUSSION;
    const comment = await reddit.submitComment({ id: post.id, text, runAs: "APP" });
    await comment.distinguish(true);
  } catch (error) {
    console.error(`discussion comment failed: ${error}`);
  }
  return post;
}

/** The sheet id when this post is a player-made sheet. */
function postSheet(): string | null {
  const data = context.postData as { kind?: unknown; sheet?: unknown } | undefined;
  return data?.kind === "player" && typeof data.sheet === "string" && SHEET_ID.test(data.sheet) ? data.sheet : null;
}

async function loadSheet(id: string | null): Promise<StoredSheet | null> {
  return id && SHEET_ID.test(id) ? parseStored(await redis.get(`sheet:${id}`)) : null;
}

async function submitPlayerSheet(sheet: StoredSheet) {
  const subredditName = context.subredditName ?? "";
  const post = await reddit.submitCustomPost({
    title: postTitle(sheet.maker, sheet.date),
    entry: "default",
    postData: { kind: "player", sheet: sheet.id, date: sheet.date },
    // The maker typed the title and line, so the post goes up from their account (Devvit user-action rules).
    runAs: "USER",
    userGeneratedContent: { text: `${sheet.day.title}\n${sheet.day.line}` },
    textFallback: { text: `A Halfsheet drawn by u/${sheet.maker}. Open it on new Reddit or in the app.` },
  });
  await applyFlair(post.id, "player", "Player sheet");
  await redis.zAdd(`sheets:${sheet.date}`, { member: sheet.id, score: Date.now() });
  try {
    const comment = await reddit.submitComment({ id: post.id, text: `Drawn by u/${sheet.maker}.\n\n${DISCUSSION}`, runAs: "APP" });
    await comment.distinguish(true);
  } catch (error) {
    console.error(`discussion comment failed: ${error}`);
  }
  await redis.set(`postsheet:${post.id}`, sheet.id);
  return { id: post.id, url: post.url ?? `https://www.reddit.com/r/${subredditName}/comments/${post.id.replace(/^t3_/, "")}` };
}

function saveKeyFor(user: string, sheet: string | undefined | null) {
  return sheet && SHEET_ID.test(sheet) ? `save:${user}:sheet:${sheet}` : `save:${user}`;
}

const api = new Hono();

api.get("/today", async (c) => {
  const id = postSheet();
  if (id) {
    const sheet = await loadSheet(id);
    if (!sheet) return c.json({ error: "missing sheet" }, 404);
    const opened = Number((await redis.get(`opened:sheet:${id}`)) ?? 0);
    return c.json({ puzzle: playerPuzzle(sheet), opened, username: context.username ?? null });
  }
  const date = postDate();
  const puzzle = puzzleOf(dayFor(DAYS, date), date);
  const opened = Number((await redis.get(`opened:${date}`)) ?? 0);
  return c.json({ puzzle, opened, username: context.username ?? null, pick: await pickOf(date) });
});

api.post("/reveal", async (c) => {
  const body = await c.req.json<{ date?: string; open?: unknown; sheet?: string }>().catch(() => ({}) as { date?: string; open?: unknown; sheet?: string });
  if (body.sheet !== undefined) {
    const sheet = await loadSheet(typeof body.sheet === "string" ? body.sheet : null);
    if (!sheet) return c.json({ reveal: null }, 404);
    const open = Array.isArray(body.open) ? body.open.filter((k): k is string => typeof k === "string").slice(0, 400) : [];
    const reveal = playerReveal(sheet, open);
    if (reveal && context.userId) {
      const first = await redis.zAdd(`openers:sheet:${sheet.id}`, { member: context.userId, score: Date.now() });
      if (first) await redis.incrBy(`opened:sheet:${sheet.id}`, 1);
      await redis.expire(`openers:sheet:${sheet.id}`, 60 * 60 * 24 * 30);
    }
    return c.json({ reveal });
  }
  const date = typeof body.date === "string" && ISO.test(body.date) && body.date <= utcToday() ? body.date : null;
  const open = Array.isArray(body.open) ? body.open.filter((k): k is string => typeof k === "string").slice(0, 400) : [];
  if (!date) return c.json({ reveal: null }, 400);
  const reveal = revealOf(dayFor(DAYS, date), open);
  if (!reveal) return c.json({ reveal: null }, 200);
  const user = context.userId;
  if (user) {
    const first = await redis.zAdd(`openers:${date}`, { member: user, score: Date.now() });
    if (first) await redis.incrBy(`opened:${date}`, 1);
    await redis.expire(`openers:${date}`, 60 * 60 * 24 * 30);
  }
  return c.json({ reveal });
});

api.get("/save", async (c) => {
  const user = context.userId;
  if (!user) return c.json({ save: null });
  const raw = await redis.get(saveKeyFor(user, c.req.query("sheet")));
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
  const key = saveKeyFor(user, c.req.query("sheet"));
  await redis.set(key, JSON.stringify(save));
  // Saves fall away after 30 days without play (Devvit data rules recommend auto-deletion).
  await redis.expire(key, 60 * 60 * 24 * 30);
  return c.json({ ok: true });
});

api.post("/sheets", async (c) => {
  const draft = await c.req.json().catch(() => null);
  const result = await makeSheet(
    {
      bump: (key, by) => redis.incrBy(key, by),
      expire: async (key, seconds) => {
        await redis.expire(key, seconds);
      },
      put: async (sheet) => {
        await redis.set(`sheet:${sheet.id}`, JSON.stringify(sheet));
      },
      submit: submitPlayerSheet,
    },
    { userId: context.userId, username: context.username },
    draft,
    utcToday(),
    () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 16),
  );
  return c.json(result, 200);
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

// A deleted player-sheet post takes its picture, title and line with it.
internal.post("/triggers/on-post-delete", async (c) => {
  const body = await c.req.json<{ postId?: string }>().catch(() => ({}) as { postId?: string });
  const postId = body.postId;
  if (postId) {
    const id = await redis.get(`postsheet:${postId}`);
    if (id) await redis.del(`sheet:${id}`, `opened:sheet:${id}`, `openers:sheet:${id}`, `postsheet:${postId}`);
  }
  return c.json<TriggerResponse>({ status: "success" });
});

// On upgrade: make sure the flair templates exist and give recent daily posts their number.
internal.post("/triggers/on-app-upgrade", async (c) => {
  await ensureFlairs();
  let day = utcToday();
  for (let i = 0; i < 3; i += 1, day = previousDate(day)) {
    const postId = await redis.get(`dealt:${context.subredditName ?? "sub"}:${day}`);
    if (postId) await applyFlair(postId as `t3_${string}`, "daily", `No. ${puzzleOf(dayFor(DAYS, day), day).issue}`);
  }
  return c.json<TriggerResponse>({ status: "success" });
});

internal.post("/triggers/on-app-install", async (c) => {
  await ensureFlairs();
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
