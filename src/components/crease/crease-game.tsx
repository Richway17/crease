import { useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { CreaseMark } from "@/components/crease/mark";
import { DAYS } from "@/lib/crease/days";
import {
  countsMatch,
  countsOf,
  dayIndex,
  formatDay,
  issueNumber,
  keyOf,
  mirrorOf,
  onOriginHalf,
  openingsFor,
  parOf,
  previousDate,
  targetOf,
  utcToday,
  type Cell,
  type Day,
} from "@/lib/crease/engine";

type Save = {
  version: 2;
  date: string;
  pairs: string[];
  pin: string | null;
  given: string[];
  pinGiven: boolean;
  hints: number;
  solved: boolean;
  streak: number;
  lastSolved: string | null;
};

const SAVE_KEY = "crease-save-v2";

function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Save;
    return parsed.version === 2 ? parsed : null;
  } catch {
    return null;
  }
}

function parseCell(key: string): Cell {
  const [col, row] = key.split(",").map(Number);
  return [col ?? 0, row ?? 0];
}

function Clue({ have, need }: { have: number; need: number }) {
  const met = have === need;
  const tone = met ? "text-fg" : have > need ? "text-fg" : "text-muted";
  return (
    <span className={`text-center text-xs font-medium tabular-nums ${tone}`}>{met ? need : `${have}/${need}`}</span>
  );
}

export function CreaseGame() {
  const today = utcToday();
  const day = DAYS[dayIndex(today, DAYS.length)] as Day;
  const need = useMemo(() => countsOf(day, targetOf(day)), [day]);
  const par = parOf(day);
  const [tool, setTool] = useState<"pair" | "pin">("pair");
  const [pairs, setPairs] = useState<string[]>([]);
  const [pin, setPin] = useState<string | null>(null);
  const [given, setGiven] = useState<string[]>([]);
  const [pinGiven, setPinGiven] = useState(false);
  const [hints, setHints] = useState(0);
  const [solved, setSolved] = useState(false);
  const [streak, setStreak] = useState(0);
  const [lastSolved, setLastSolved] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [rules, setRules] = useState(false);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const saved = loadSave();
    if (saved) {
      const streakStill =
        saved.lastSolved === today || saved.lastSolved === previousDate(today) ? saved.streak : 0;
      setStreak(streakStill);
      setLastSolved(saved.lastSolved);
      if (saved.date === today) {
        setPairs(saved.pairs);
        setPin(saved.pin);
        setGiven(saved.given);
        setPinGiven(saved.pinGiven);
        setHints(saved.hints);
        setSolved(saved.solved);
      }
    }
    setReady(true);
  }, [today]);

  useEffect(() => {
    if (!ready) return;
    const save: Save = {
      version: 2,
      date: today,
      pairs,
      pin,
      given,
      pinGiven,
      hints,
      solved,
      streak,
      lastSolved,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, [ready, today, pairs, pin, given, pinGiven, hints, solved, streak, lastSolved]);

  const made = openingsFor(
    day,
    pairs.map(parseCell),
    pin ? parseCell(pin) : null,
  );
  const have = countsOf(day, made);
  const holding = countsMatch(have, need);
  const vertical = day.fold === "vertical";

  function tap(col: number, row: number) {
    if (solved) return;
    const key = keyOf(col, row);
    const [mirrorCol, mirrorRow] = mirrorOf(day, col, row);
    const mirrorKey = keyOf(mirrorCol, mirrorRow);
    if (tool === "pin") {
      if (pinGiven) return;
      if (pairs.includes(key) || pairs.includes(mirrorKey)) {
        setNote("A pair cut already opens that window.");
        return;
      }
      setPin((current) => (current === key ? null : key));
      setNote("");
      return;
    }
    if (!onOriginHalf(day, col, row)) {
      setNote(vertical ? "Pair cuts go on the left layer." : "Pair cuts go on the top layer.");
      return;
    }
    if (given.includes(key)) return;
    setPin((current) => (current === key || current === mirrorKey ? null : current));
    setPairs((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
    setNote("");
  }

  function openSheet() {
    if (!holding || solved) return;
    setSolved(true);
    setLastSolved((previous) => {
      if (previous === today) return previous;
      setStreak((count) => (previous === previousDate(today) ? count + 1 : 1));
      return today;
    });
  }

  function reset() {
    setPairs(given);
    setPin(pinGiven ? keyOf(day.pin[0], day.pin[1]) : null);
    setNote("");
  }

  function hint() {
    if (solved || holding) return;
    const missing = day.pairs.map(([col, row]) => keyOf(col, row)).find((key) => !pairs.includes(key));
    if (missing) {
      const [col, row] = parseCell(missing);
      const [mirrorCol, mirrorRow] = mirrorOf(day, col, row);
      const mirrorKey = keyOf(mirrorCol, mirrorRow);
      setPairs((current) => (current.includes(missing) ? current : [...current, missing]));
      setGiven((current) => (current.includes(missing) ? current : [...current, missing]));
      setPin((current) => (current === missing || current === mirrorKey ? null : current));
      setHints((count) => count + 1);
      setNote("One cut is marked. The rest is still yours.");
      return;
    }
    const pinKey = keyOf(day.pin[0], day.pin[1]);
    if (pin !== pinKey) {
      setPin(pinKey);
      setPinGiven(true);
      setHints((count) => count + 1);
      setNote("The pin is marked.");
    }
  }

  async function copyResult() {
    const score = hints === 0 ? "clean" : `${hints} ${hints === 1 ? "hint" : "hints"}`;
    const streakLine = streak > 0 ? `\nstreak ${streak}` : "";
    const text = `Crease No. ${issueNumber(today)}\n${score}${streakLine}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  const rule = vertical
    ? "Folded down the middle. A pair cut on the left also opens its match on the right. The pin opens one cell only. The odd row holds the pin. The heavier column of the one uneven pair holds it too."
    : "Folded across the middle. A pair cut on the top also opens its match on the bottom. The pin opens one cell only. The odd column holds the pin. The heavier row of the one uneven pair holds it too.";

  function windowButton(col: number, row: number) {
    const key = keyOf(col, row);
    const punched = made.has(key);
    const pinned = pin === key;
    const under = !onOriginHalf(day, col, row);
    const face = solved
      ? punched
        ? "bg-lamp"
        : "bg-fg"
      : punched
        ? pinned
          ? "bg-lamp"
          : "bg-bg ring-1 ring-lamp"
        : under
          ? "bg-shade"
          : "bg-fg";
    return (
      <button
        key={key}
        type="button"
        aria-label={`Window ${col + 1}, ${row + 1}`}
        aria-pressed={punched}
        disabled={solved}
        onClick={() => tap(col, row)}
        className={`crease-cell aspect-square rounded-cell ${face}`}
      />
    );
  }

  function foldGutter(key: string) {
    return <span key={key} className="h-full w-1.5 justify-self-center self-stretch rounded-full bg-lamp" />;
  }

  const clueCells = Array.from({ length: day.cols }, (_, col) => (
    <Clue key={`col-${col}`} have={have.cols[col] ?? 0} need={need.cols[col] ?? 0} />
  ));
  const clueRow = vertical
    ? [...clueCells.slice(0, day.cols / 2), foldGutter("clue-fold"), ...clueCells.slice(day.cols / 2), <span key="clue-end" />]
    : [...clueCells, <span key="clue-end" />];
  const sheetCells = Array.from({ length: day.rows }, (_, row) => {
    const buttons = Array.from({ length: day.cols }, (_, col) => windowButton(col, row));
    const split = vertical
      ? [...buttons.slice(0, day.cols / 2), foldGutter(`fold-${row}`), ...buttons.slice(day.cols / 2)]
      : buttons;
    const hinge =
      !vertical && row === day.rows / 2 ? (
        <span key="hinge" className="col-span-full my-0.5 h-1 rounded-full bg-lamp" />
      ) : null;
    return [hinge, ...split, <Clue key={`row-${row}`} have={have.rows[row] ?? 0} need={need.rows[row] ?? 0} />];
  }).flat();
  const sheetColumns = vertical
    ? `repeat(${day.cols / 2}, minmax(0, 1fr)) 0.7rem repeat(${day.cols / 2}, minmax(0, 1fr)) 1.75rem`
    : `repeat(${day.cols}, minmax(0, 1fr)) 1.75rem`;

  const issue = issueNumber(today);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <CreaseMark className="size-14 shrink-0" />
        <div className="min-w-0">
          <h1 className="wordmark text-2xl leading-none text-fg">Crease</h1>
          <p className="mt-1 text-sm text-muted">{formatDay(today)}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="wordmark text-lg leading-none text-fg">No. {issue}</p>
          {streak > 0 ? <p className="mt-1 text-sm text-muted tabular-nums">Streak {streak}</p> : null}
        </div>
      </header>

      <div className="rounded-sheet border border-line bg-surface p-4">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <p className="text-sm text-muted">{par} cuts, one of them a pin</p>
          <p className="text-sm text-fg">{vertical ? "Left on top" : "Top layer"}</p>
        </div>
        <div className="grid items-center gap-1" style={{ gridTemplateColumns: sheetColumns }}>
          {clueRow}
          {sheetCells}
        </div>
      </div>

      <div className="flex min-h-16 flex-col justify-center gap-1">
        {solved ? (
          <div className="crease-reveal">
            <p className="wordmark text-3xl leading-none text-fg">{day.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{day.line}</p>
          </div>
        ) : (
          <p className="text-lg font-medium leading-none text-fg">
            {holding ? "The counts hold." : "One pin breaks the mirror."}
          </p>
        )}
        <p className="min-h-5 text-sm text-muted" aria-live="polite">
          {note}
        </p>
      </div>

      {rules ? (
        <div className="rounded-sheet border border-line bg-surface p-4">
          <p className="text-sm leading-relaxed text-muted">{rule}</p>
        </div>
      ) : null}

      {solved ? null : (
        <div className="crease-tools" data-tool={tool}>
          <span className="thumb" />
          <button type="button" data-tool="pair" aria-pressed={tool === "pair"} onClick={() => setTool("pair")}>
            Pair cut
          </button>
          <button type="button" data-tool="pin" aria-pressed={tool === "pin"} onClick={() => setTool("pin")}>
            Pin
          </button>
        </div>
      )}

      {solved ? (
        <button
          type="button"
          onClick={copyResult}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-fg text-sm font-medium text-bg"
        >
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? "Copied" : "Copy result"}
        </button>
      ) : holding ? (
        <button
          type="button"
          onClick={openSheet}
          className="inline-flex h-12 w-full items-center justify-center rounded-full bg-fg text-sm font-medium text-bg"
        >
          Open the sheet
        </button>
      ) : null}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={reset}
          disabled={solved}
          className="h-11 px-1 text-sm font-medium text-muted disabled:opacity-40"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => setRules((open) => !open)}
          aria-expanded={rules}
          className="h-11 px-1 text-sm font-medium text-fg"
        >
          {rules ? "Hide rules" : "Rules"}
        </button>
        <button
          type="button"
          onClick={hint}
          disabled={solved || holding}
          className="h-11 px-1 text-sm font-medium text-muted disabled:opacity-40"
        >
          {hints === 0 ? "Hint" : `${hints} shown`}
        </button>
      </div>
    </section>
  );
}
