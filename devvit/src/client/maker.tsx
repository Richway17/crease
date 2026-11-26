import { useMemo, useState, type CSSProperties } from "react";
import { context, navigateTo } from "@devvit/web/client";
import { CreaseMark } from "@/components/crease/mark";
import { countsOf, keyOf, mirrorOf, onOriginHalf, openingsFor, type Cell, type Fold } from "@/lib/crease/engine";
import { MAKER_LIMITS, checkDraft, type Draft } from "@/lib/crease/maker";

type Sent = { ok: true; url: string } | { ok: false; reason: string };

function who(): { user?: string; sub?: string } {
  try {
    return { user: context.username, sub: context.subredditName };
  } catch {
    return {};
  }
}

const parse = (key: string) => key.split(",").map(Number) as Cell;

/**
 * The sheet maker. Same paper, same rules: pair cuts mirror across the crease, one pin does not.
 * What the maker draws here stays on the server; solvers only ever get the counts.
 */
export function Maker({ onBack }: { onBack?: () => void }) {
  const [fold, setFold] = useState<Fold>("vertical");
  const [cols, setCols] = useState(6);
  const [rows, setRows] = useState(6);
  const [tool, setTool] = useState<"pair" | "pin">("pair");
  const [pairs, setPairs] = useState<string[]>([]);
  const [pin, setPin] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [note, setNote] = useState("");

  const { user, sub } = who();
  const shape = { fold, cols, rows };
  const pairCells = pairs.map(parse);
  const pinCell = pin ? parse(pin) : null;
  const open = openingsFor(shape, pairCells, pinCell);
  const counts = countsOf(shape, open);
  const draft: Draft = { fold, cols, rows, pairs: pairCells, pin: pinCell, title, line };
  const check = useMemo(() => checkDraft(draft), [JSON.stringify(draft)]); // eslint-disable-line react-hooks/exhaustive-deps

  function resize(next: { fold?: Fold; cols?: number; rows?: number }) {
    const f = next.fold ?? fold;
    let c = next.cols ?? cols;
    let r = next.rows ?? rows;
    // The crease falls between windows: keep the folded side even.
    if (f === "vertical" && c % 2) c += 1;
    if (f === "horizontal" && r % 2) r += 1;
    setFold(f);
    setCols(Math.min(c, MAKER_LIMITS.maxCols));
    setRows(Math.min(r, MAKER_LIMITS.maxRows));
    setPairs([]);
    setPin(null);
    setNote("");
    setSent(null);
  }

  function tap(col: number, row: number) {
    setSent(null);
    const key = keyOf(col, row);
    const [mc, mr] = mirrorOf(shape, col, row);
    const twin = keyOf(mc, mr);
    if (tool === "pin") {
      if (pairs.includes(key) || pairs.includes(twin)) return setNote("A pair cut already opens that window.");
      setPin((p) => (p === key ? null : key));
      return setNote("");
    }
    if (!onOriginHalf(shape, col, row)) return setNote(fold === "vertical" ? "Pair cuts go on the left layer." : "Pair cuts go on the top layer.");
    setPin((p) => (p === key || p === twin ? null : p));
    setPairs((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
    setNote("");
  }

  async function post() {
    setBusy(true);
    setSent(null);
    try {
      const res = await fetch("/api/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      setSent((await res.json()) as Sent);
    } catch {
      setSent({ ok: false, reason: "That didn't reach Reddit. Try again in a moment." });
    } finally {
      setBusy(false);
    }
  }

  const cells = [];
  for (let row = 0; row < rows; row += 1)
    for (let col = 0; col < cols; col += 1) {
      const key = keyOf(col, row);
      const state = open.has(key) ? (pin === key ? "pin" : "cut") : "paper";
      const near = onOriginHalf(shape, col, row);
      cells.push(
        <button
          key={key}
          type="button"
          className="crease-cell"
          data-state={state}
          aria-pressed={open.has(key)}
          aria-label={`Window ${col + 1}, ${row + 1}, ${near ? "top layer" : "under layer"}${state === "pin" ? ", pin" : state === "cut" ? ", cut" : ""}`}
          onClick={() => tap(col, row)}
        >
          <span className="crease-window" />
        </button>,
      );
    }

  const ready = check.ok;
  const status = pairs.length === 0 && !pin ? "Draw a picture in windows. The counts are all anyone else will see." : check.ok ? "Only your picture fits these counts." : check.reason;

  return (
    <section className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <CreaseMark className="size-14 shrink-0" />
        <div className="min-w-0">
          <h1 className="wordmark text-2xl leading-none text-fg">Make a sheet</h1>
          <p className="mt-1 text-sm font-semibold text-muted">One a day. It goes up as a post in the sub.</p>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        <div className="maker-row" role="group" aria-label="Fold">
          <span className="maker-label">Fold</span>
          <button type="button" className="maker-chip" aria-pressed={fold === "vertical"} onClick={() => resize({ fold: "vertical" })}>Down the middle</button>
          <button type="button" className="maker-chip" aria-pressed={fold === "horizontal"} onClick={() => resize({ fold: "horizontal" })}>Across</button>
        </div>
        <div className="maker-row" role="group" aria-label="Width">
          <span className="maker-label">Wide</span>
          {[4, 5, 6].map((n) => (
            <button key={n} type="button" className="maker-chip" aria-pressed={cols === n} disabled={fold === "vertical" && n % 2 === 1} onClick={() => resize({ cols: n })}>{n}</button>
          ))}
        </div>
        <div className="maker-row" role="group" aria-label="Height">
          <span className="maker-label">Tall</span>
          {[4, 5, 6, 7, 8].map((n) => (
            <button key={n} type="button" className="maker-chip" aria-pressed={rows === n} disabled={fold === "horizontal" && n % 2 === 1} onClick={() => resize({ rows: n })}>{n}</button>
          ))}
        </div>
      </div>

      <div className="maker-board" style={{ "--cols": cols, "--rows": rows } as CSSProperties}>
        <div className="maker-top" aria-label="Column counts">
          {counts.cols.map((n, i) => <span key={i} className="crease-clue" data-met="true">{n}</span>)}
        </div>
        <span />
        <div className="maker-paper" data-fold={fold}>
          {cells}
          <span className="maker-crease" data-fold={fold} aria-hidden="true" />
        </div>
        <div className="maker-side" aria-label="Row counts">
          {counts.rows.map((n, i) => <span key={i} className="crease-clue" data-met="true">{n}</span>)}
        </div>
      </div>

      <div className="crease-tools" data-tool={tool} role="group" aria-label="Tool">
        <span className="thumb" />
        <button type="button" data-tool="pair" aria-pressed={tool === "pair"} onClick={() => setTool("pair")}>Pair cut</button>
        <button type="button" data-tool="pin" aria-pressed={tool === "pin"} onClick={() => setTool("pin")}>Pin</button>
      </div>

      <p className="min-h-10 text-sm font-semibold text-fg" aria-live="polite">{note || status}</p>

      <label className="maker-field">
        <span className="maker-label">Title</span>
        <input value={title} maxLength={MAKER_LIMITS.title} onChange={(e) => setTitle(e.target.value)} placeholder="What the windows draw" />
      </label>
      <label className="maker-field">
        <span className="maker-label">The line</span>
        <input className="maker-line" value={line} maxLength={MAKER_LIMITS.line} onChange={(e) => setLine(e.target.value)} placeholder="One line, set on the paper when it opens" />
      </label>

      {sent?.ok ? (
        <div className="flex flex-col gap-3">
          <p className="text-lg font-bold text-fg">It's up. Only the counts show until someone opens it.</p>
          <button type="button" className="crease-primary" onClick={() => navigateTo(sent.url)}>See your post</button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted">
            This posts to {sub ? `r/${sub}` : "the sub"} from your account{user ? ` (u/${user})` : ""}. Your username shows on the post. The title and line stay hidden until someone opens the sheet.
          </p>
          <button type="button" className="crease-primary disabled:opacity-40" disabled={!ready || busy} onClick={post}>
            {busy ? "Checking the counts…" : user ? `Post as u/${user}` : "Post as me"}
          </button>
          {sent && !sent.ok ? <p className="text-sm font-semibold text-fg">{sent.reason}</p> : null}
        </div>
      )}

      <div className="flex items-center justify-between">
        <button type="button" className="h-11 px-1 text-sm font-semibold text-muted" onClick={() => resize({})}>Clear</button>
        {onBack ? <button type="button" className="h-11 px-1 text-sm font-semibold text-fg" onClick={onBack}>Back to today's sheet</button> : null}
      </div>
    </section>
  );
}
