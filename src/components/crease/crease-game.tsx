import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { CreaseMark } from "@/components/crease/mark";
import {
  countsMatch,
  countsOf,
  formatDay,
  keyOf,
  mirrorOf,
  onOriginHalf,
  openingsFor,
  previousDate,
  type Cell,
} from "@/lib/crease/engine";
import type { Puzzle, Reveal } from "@/lib/crease/puzzle";
import type { CoachState } from "@/lib/crease/practice-sheet";
import {
  SAVE_KEY,
  loadLocal,
  newerSave,
  shareText,
  storeLocal,
  type Save,
} from "@/lib/crease/save";

/** Where the reward and the save live. The web build answers locally; the Reddit build asks its server. */
export type CreaseHost = {
  reveal: (date: string, open: string[]) => Promise<Reveal | null>;
  loadRemote?: () => Promise<Save | null>;
  saveRemote?: (save: Save) => void;
  /** Shown under the result on Reddit, where the comments sit right below the post. */
  commentPrompt?: string;
  /** A quiet way to follow the daily sheet, offered only after a solve. */
  join?: { label: string; done: string; action: () => Promise<boolean> };
  /** Reddit build: open the sheet maker. */
  make?: () => void;
};

function parseCell(key: string): Cell {
  const [col, row] = key.split(",").map(Number);
  return [col ?? 0, row ?? 0];
}

function inGrid(puzzle: Puzzle, key: string): boolean {
  const [col, row] = parseCell(key);
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    col >= 0 &&
    row >= 0 &&
    col < puzzle.cols &&
    row < puzzle.rows
  );
}

function Clue({ have, need, style }: { have: number; need: number; style: CSSProperties }) {
  const met = have === need;
  return (
    <span className="crease-clue" data-met={met} style={style}>
      {met ? need : `${have}/${need}`}
    </span>
  );
}

/** Track maps for one CSS grid that holds the counts, both halves, the crease and the paper foot. */
function layoutOf(puzzle: Puzzle) {
  const M = "0.55rem";
  const G = "0.4rem";
  const K = "3px";
  const C = "1.9rem";
  const cells = (n: number) => `repeat(${n}, minmax(0, 1fr))`;
  if (puzzle.fold === "vertical") {
    const h = puzzle.cols / 2;
    return {
      columns: `${M} ${cells(h)} ${K} ${cells(h)} ${M} ${G} ${C}`,
      rows: `auto ${G} ${M} repeat(${puzzle.rows}, auto) ${M} auto`,
      col: (c: number) => (c < h ? 2 + c : 3 + c),
      row: (r: number) => 4 + r,
      near: { c0: 1, c1: h + 1, r0: 3, r1: puzzle.rows + 4 },
      crease: { c0: h + 2, c1: h + 2, r0: 3, r1: puzzle.rows + 4 },
      far: { c0: h + 3, c1: 2 * h + 3, r0: 3, r1: puzzle.rows + 4 },
      foot: { c0: 1, c1: 2 * h + 3, r0: puzzle.rows + 5, r1: puzzle.rows + 5 },
      clueTrack: 2 * h + 5,
    };
  }
  const h = puzzle.rows / 2;
  return {
    columns: `${M} ${cells(puzzle.cols)} ${M} ${G} ${C}`,
    rows: `auto ${G} ${M} repeat(${h}, auto) ${K} repeat(${h}, auto) ${M} auto`,
    col: (c: number) => 2 + c,
    row: (r: number) => (r < h ? 4 + r : 5 + r),
    near: { c0: 1, c1: puzzle.cols + 2, r0: 3, r1: h + 3 },
    crease: { c0: 1, c1: puzzle.cols + 2, r0: h + 4, r1: h + 4 },
    far: { c0: 1, c1: puzzle.cols + 2, r0: h + 5, r1: puzzle.rows + 5 },
    foot: { c0: 1, c1: puzzle.cols + 2, r0: puzzle.rows + 6, r1: puzzle.rows + 6 },
    clueTrack: puzzle.cols + 4,
  };
}

type Area = { c0: number; c1: number; r0: number; r1: number };
const areaStyle = (a: Area): CSSProperties => ({
  gridColumn: `${a.c0} / ${a.c1 + 1}`,
  gridRow: `${a.r0} / ${a.r1 + 1}`,
});

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

export function CreaseGame({
  puzzle,
  host,
  coach,
  onDone,
  onPractice,
}: {
  puzzle: Puzzle;
  host: CreaseHost;
  /** Practice only: a short line under the sheet that follows what the player has done. */
  coach?: (state: CoachState) => ReactNode;
  /** Practice only: where the finished practice sheet leads. */
  onDone?: () => void;
  /** Replays the practice sheet from Rules. */
  onPractice?: () => void;
}) {
  const today = puzzle.date;
  const need = puzzle.need;
  const vertical = puzzle.fold === "vertical";
  // A player-made sheet keeps its own save and never lands in the daily journey.
  const practice = Boolean(puzzle.practice);
  const player = Boolean(puzzle.sheet) || practice;
  const saveKey = player ? `halfsheet-sheet-${puzzle.sheet}` : SAVE_KEY;
  const layout = useMemo(() => layoutOf(puzzle), [puzzle]);
  const [tool, setTool] = useState<"pair" | "pin">("pair");
  const [pairs, setPairs] = useState<string[]>([]);
  const [pin, setPin] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [journey, setJourney] = useState<string[]>([]);
  const [legacy, setLegacy] = useState({ given: [] as string[], pinGiven: false, hints: 0 });
  const [ready, setReady] = useState(false);
  const [turning, setTurning] = useState(false);
  const [opening, setOpening] = useState(false);
  const [rules, setRules] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState<"" | "copied" | "manual">("");
  const [taught, setTaught] = useState(true);
  const [pulse, setPulse] = useState<string | null>(null);
  const [joined, setJoined] = useState<"" | "busy" | "yes">("");
  const hostRef = useRef(host);
  hostRef.current = host;

  function apply(saved: Save | null) {
    if (!saved) return;
    if (!player) {
      setJourney(saved.journey ?? []);
      setTaught(saved.taught === true);
    }
    setLegacy({ given: saved.given, pinGiven: saved.pinGiven, hints: saved.hints });
    if (saved.date !== today) return;
    const pairsOk = saved.pairs.filter(
      (key) => inGrid(puzzle, key) && onOriginHalf(puzzle, ...parseCell(key)),
    );
    setPairs(pairsOk);
    setPin(saved.pin && inGrid(puzzle, saved.pin) ? saved.pin : null);
    setSolved(saved.solved);
    setReveal(saved.reveal ?? null);
  }

  useEffect(() => {
    // The practice sheet starts clean every time and teaches with the first-cut pulse.
    const local = practice ? null : loadLocal(saveKey);
    // A brand-new player has no save at all; they get the first-cut pulse once.
    setTaught(practice ? false : player || (local ? local.taught === true : false));
    apply(local);
    setReady(true);
    if (practice) return;
    let live = true;
    hostRef.current
      .loadRemote?.()
      .then((remote) => {
        if (live && remote) apply(newerSave(loadLocal(saveKey), remote));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // The game is keyed by date, so this runs once per sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lastSolved = journey.length ? (journey[journey.length - 1] ?? null) : null;

  useEffect(() => {
    if (!ready || practice) return;
    const save: Save = {
      version: 2,
      date: today,
      pairs,
      pin,
      given: legacy.given,
      pinGiven: legacy.pinGiven,
      hints: legacy.hints,
      solved,
      streak: 0,
      lastSolved,
      journey,
      reveal,
      taught,
    };
    // `streak` stays in the save so the older build can still read it.
    let n = 0;
    for (
      let day = journey.includes(today) ? today : previousDate(today);
      journey.includes(day);
      day = previousDate(day)
    )
      n += 1;
    save.streak = n;
    storeLocal(save, saveKey);
    hostRef.current.saveRemote?.(save);
  }, [ready, practice, saveKey, today, pairs, pin, solved, journey, reveal, legacy, lastSolved, taught]);

  const made = openingsFor(puzzle, pairs.map(parseCell), pin ? parseCell(pin) : null);
  const have = countsOf(puzzle, made);
  const holding = countsMatch(have, need);

  // When the counts hold, the sheet opens. No button, no modal.
  useEffect(() => {
    if (!ready || solved || !holding || opening) return;
    let live = true;
    setOpening(true);
    const open = [...made];
    const wait = window.setTimeout(async () => {
      const result = await hostRef.current.reveal(today, open).catch(() => null);
      if (!live) return;
      setOpening(false);
      if (!result) {
        setNote("The counts hold, but the sheet would not open. Try again in a moment.");
        return;
      }
      setReveal(result);
      setSolved(true);
      setTurning(!prefersReducedMotion());
      if (!player)
        setJourney((current) => (current.includes(today) ? current : [...current, today].sort()));
    }, 420);
    return () => {
      live = false;
      window.clearTimeout(wait);
      setOpening(false);
    };
    // `made` is derived from pairs and pin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, solved, holding, today, pairs, pin]);

  // A solved sheet from an earlier visit still needs its line.
  useEffect(() => {
    if (!ready || !solved || reveal) return;
    hostRef.current
      .reveal(today, [...made])
      .then((r) => r && setReveal(r))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, solved, reveal, today]);

  function tap(col: number, row: number) {
    if (solved) return;
    const key = keyOf(col, row);
    const [mirrorCol, mirrorRow] = mirrorOf(puzzle, col, row);
    const mirrorKey = keyOf(mirrorCol, mirrorRow);
    if (tool === "pin") {
      if (pairs.includes(key) || pairs.includes(mirrorKey)) {
        setNote("A pair cut already opens that window.");
        return;
      }
      setPin((current) => (current === key ? null : key));
      setNote("");
      return;
    }
    if (!onOriginHalf(puzzle, col, row)) {
      setNote(vertical ? "Pair cuts go on the left layer." : "Pair cuts go on the top layer.");
      return;
    }
    setPin((current) => (current === key || current === mirrorKey ? null : current));
    const adding = !pairs.includes(key);
    setPairs((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
    setNote("");
    // First sheet only: the mirrored window answers the first cut with a soft pulse.
    if (adding && !taught) {
      setTaught(true);
      setPulse(mirrorKey);
      window.setTimeout(() => setPulse(null), 1400);
    }
  }

  function reset() {
    setPairs([]);
    setPin(null);
    setNote("");
  }

  const dateLabel = `${formatDay(today)} ${today.slice(0, 4)}`;
  const share = shareText(dateLabel);

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(share);
      setCopied("copied");
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      // Embedded web views often block the clipboard. Leave the text selectable instead.
      setCopied("manual");
    }
  }

  const rule = vertical
    ? "Folded down the middle. A pair cut on the left also opens its match on the right. The pin opens one window only. The odd row holds the pin. The heavier column of the one uneven pair holds it too."
    : "Folded across the middle. A pair cut on the top also opens its match on the bottom. The pin opens one window only. The odd column holds the pin. The heavier row of the one uneven pair holds it too.";

  function windowCell(col: number, row: number, area: Area, face: "play" | "picture") {
    const key = keyOf(col, row);
    const punched = made.has(key);
    const state =
      face === "picture" || solved
        ? punched
          ? "open"
          : "paper"
        : punched
          ? pin === key
            ? "pin"
            : "cut"
          : "paper";
    const near = onOriginHalf(puzzle, col, row);
    const style: CSSProperties = {
      gridColumn: layout.col(col) - area.c0 + 1,
      gridRow: layout.row(row) - area.r0 + 1,
    };
    const label = `Window ${col + 1}, ${row + 1}, ${near ? "top layer" : "under layer"}${state === "pin" ? ", pin" : state === "cut" ? ", cut" : ""}`;
    if (face === "picture") {
      return (
        <span key={key} className="crease-cell" data-state={state} style={style} aria-hidden="true">
          <span className="crease-window" />
        </span>
      );
    }
    return (
      <button
        key={key}
        type="button"
        aria-label={label}
        aria-pressed={punched}
        disabled={solved}
        onClick={() => tap(col, row)}
        className="crease-cell"
        data-state={state}
        data-pulse={pulse === key ? "true" : undefined}
        style={style}
      >
        <span className="crease-window" />
      </button>
    );
  }

  const nearCells: ReactNode[] = [];
  const farCells: ReactNode[] = [];
  const farPicture: ReactNode[] = [];
  for (let row = 0; row < puzzle.rows; row += 1) {
    for (let col = 0; col < puzzle.cols; col += 1) {
      if (onOriginHalf(puzzle, col, row)) nearCells.push(windowCell(col, row, layout.near, "play"));
      else {
        farCells.push(windowCell(col, row, layout.far, "play"));
        farPicture.push(windowCell(col, row, layout.far, "picture"));
      }
    }
  }

  const flipped = solved;
  const recent = Array.from({ length: 7 }, (_, i) => {
    let day = today;
    for (let k = 0; k < 6 - i; k += 1) day = previousDate(day);
    return day;
  });

  return (
    <section className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <CreaseMark className="size-14 shrink-0" />
        <div className="min-w-0">
          <h1 className="wordmark text-2xl leading-none text-fg">Halfsheet</h1>
          <p className="mt-1 text-sm font-semibold text-muted">{formatDay(today)}</p>
        </div>
        <div className="ml-auto text-right">
          {player ? (
            <>
              <p className="wordmark text-lg leading-none text-fg">{practice ? "Practice" : "Player sheet"}</p>
              {puzzle.maker ? (
                <p className="mt-1 text-sm font-semibold text-muted">by u/{puzzle.maker}</p>
              ) : null}
            </>
          ) : (
            <p className="wordmark text-lg leading-none text-fg">No. {puzzle.issue}</p>
          )}
        </div>
      </header>

      <div className="crease-desk">
        <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
          <p className="text-sm font-semibold text-muted">{puzzle.cuts} cuts, one of them a pin</p>
          <p className="text-sm font-semibold text-fg">{vertical ? "Left on top" : "Top layer"}</p>
        </div>
        <div
          className="crease-sheet"
          data-fold={puzzle.fold}
          style={{ gridTemplateColumns: layout.columns, gridTemplateRows: layout.rows }}
        >
          {Array.from({ length: puzzle.cols }, (_, col) => (
            <Clue
              key={`c${col}`}
              have={have.cols[col] ?? 0}
              need={need.cols[col] ?? 0}
              style={{ gridColumn: layout.col(col), gridRow: 1 }}
            />
          ))}
          {Array.from({ length: puzzle.rows }, (_, row) => (
            <Clue
              key={`r${row}`}
              have={have.rows[row] ?? 0}
              need={need.rows[row] ?? 0}
              style={{ gridColumn: layout.clueTrack, gridRow: layout.row(row) }}
            />
          ))}
          <div className="crease-shadow" style={areaStyle(layout.far)} aria-hidden="true" />
          <div className="crease-half crease-near" style={areaStyle(layout.near)}>
            {nearCells}
          </div>
          <span className="crease-fold" style={areaStyle(layout.crease)} aria-hidden="true" />
          <div className="crease-turn" style={areaStyle(layout.far)}>
            <div
              className="crease-card"
              data-flipped={flipped}
              data-turning={turning}
              onAnimationEnd={() => setTurning(false)}
            >
              <div className="crease-face crease-back" aria-hidden={flipped}>
                {farCells}
              </div>
              <div className="crease-face crease-front" aria-hidden="true">
                {farPicture}
              </div>
            </div>
          </div>
          {solved && reveal && !turning ? (
            <div className="crease-foot" style={areaStyle(layout.foot)}>
              <p className="crease-title">{reveal.title}</p>
              <p className="crease-line">{reveal.line}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-12 flex-col justify-center gap-1">
        {solved ? null : (
          <p className="text-lg font-bold leading-snug text-fg" aria-live={coach ? "polite" : undefined}>
            {coach ? coach({ pairs: pairs.length, pin: pin !== null, holding, tool }) : holding ? "The counts hold." : "One pin breaks the mirror."}
          </p>
        )}
        <p
          className={solved ? "sr-only" : "min-h-5 text-sm font-medium text-muted"}
          aria-live="polite"
        >
          {solved && reveal && !turning
            ? `The sheet is open. ${reveal.title}. ${reveal.line}`
            : note}
        </p>
      </div>

      {rules ? (
        <div className="rounded-xl border border-line p-4">
          <p className="text-sm font-medium leading-relaxed text-muted">{rule}</p>
          {onPractice && !practice ? (
            <button type="button" className="crease-quiet mt-2" onClick={onPractice}>
              Play the practice sheet
            </button>
          ) : null}
        </div>
      ) : null}

      {solved && practice ? (
        <button type="button" onClick={onDone} className="crease-primary">
          On to today's sheet
        </button>
      ) : solved ? (
        <div className="flex flex-col gap-3">
          <button type="button" onClick={copyResult} className="crease-primary">
            {copied === "copied" ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copied === "copied" ? "Copied" : "Copy result"}
          </button>
          <pre className="crease-share" aria-label="Result to share">
            {share}
          </pre>
          {copied === "manual" ? (
            <p className="text-sm font-medium text-muted">
              Copying is blocked here. Select the three lines above.
            </p>
          ) : null}
          {host.commentPrompt ? (
            <p className="text-sm font-semibold text-fg">{host.commentPrompt}</p>
          ) : null}
          {host.join ? (
            <button
              type="button"
              className="crease-quiet"
              disabled={joined !== ""}
              onClick={async () => {
                setJoined("busy");
                const ok = await host.join!.action().catch(() => false);
                setJoined(ok ? "yes" : "");
              }}
            >
              {joined === "yes" ? host.join.done : host.join.label}
            </button>
          ) : null}
          {host.make ? (
            <button type="button" className="crease-quiet" onClick={host.make}>
              Make a sheet for the sub
            </button>
          ) : null}
        </div>
      ) : (
        <div className="crease-tools" data-tool={tool}>
          <span className="thumb" />
          <button
            type="button"
            data-tool="pair"
            aria-pressed={tool === "pair"}
            onClick={() => setTool("pair")}
          >
            Pair cut
          </button>
          <button
            type="button"
            data-tool="pin"
            aria-pressed={tool === "pin"}
            onClick={() => setTool("pin")}
          >
            Pin
          </button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={reset}
          disabled={solved}
          className="h-11 px-1 text-sm font-semibold text-muted disabled:opacity-40"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => setRules((open) => !open)}
          aria-expanded={rules}
          className="h-11 px-1 text-sm font-semibold text-fg"
        >
          {rules ? "Hide rules" : "Rules"}
        </button>
      </div>

      {player ? null : (
        <div className="crease-journey" aria-label="The last seven sheets">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            The last seven
          </p>
          <ol className="crease-slips">
            {recent.map((day, i) => {
              const done = journey.includes(day);
              return (
                <li
                  key={day}
                  className="crease-slip"
                  data-done={done}
                  data-today={day === today}
                  style={{ "--tilt": `${[-3, 2, -1.5, 2.5, -2, 1, -0.5][i]}deg` } as CSSProperties}
                >
                  <span className="sr-only">{`${formatDay(day)}${done ? ", solved" : ""}`}</span>
                  <span className="crease-slip-paper" aria-hidden="true" />
                  <span className="crease-slip-date" aria-hidden="true">
                    {formatDay(day).split(" ")[0]}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
