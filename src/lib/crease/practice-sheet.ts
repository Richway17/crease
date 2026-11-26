import type { Cell } from "./engine.ts";
import type { Reveal } from "./puzzle.ts";

export type CoachState = { pairs: number; pin: boolean; holding: boolean; tool: "pair" | "pin" };

/** A tiny sheet to learn on. Nothing secret: it is not the daily sheet and never touches the save. */
export const PRACTICE = {
  fold: "horizontal" as const,
  cols: 3,
  rows: 4,
  pairs: [
    [1, 0],
    [1, 1],
  ] as Cell[],
  pin: [2, 2] as Cell,
  reveal: { title: "First cut", line: "Two cuts and a pin. That's the whole game." } satisfies Reveal,
};

/** Says what just happened, never where to cut next. */
export function coachLine({ pairs, pin, holding, tool }: CoachState): string {
  if (holding) return "The counts hold.";
  if (pairs === 0 && !pin) return "Tap a window on the top layer.";
  if (pairs === 1 && !pin) return "The fold carries the cut through. Its twin opens below.";
  if (!pin && tool === "pair") return "Each number counts open windows in its row or column. One window has no twin: switch to Pin.";
  if (!pin) return "A pin goes through one layer only. It opens just one window.";
  return "Make every count match. Tap a cut again to undo it.";
}

