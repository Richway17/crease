import { createFileRoute } from "@tanstack/react-router";
import { CreaseGame, type CreaseHost } from "@/components/crease/crease-game";
import { DAYS } from "@/lib/crease/days";
import { dayFor, puzzleOf, revealOf } from "@/lib/crease/puzzle";
import { useUtcDay } from "@/lib/crease/use-utc-day";

export const Route = createFileRoute("/")({ component: Home });

/** The web build carries its own sheets, so it opens them locally. */
const localHost: CreaseHost = {
  reveal: async (date, open) => revealOf(dayFor(DAYS, date), open),
};

function Home() {
  const today = useUtcDay();
  const puzzle = puzzleOf(dayFor(DAYS, today), today);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 pt-5 pb-10">
      <CreaseGame key={today} puzzle={puzzle} host={localHost} />
    </main>
  );
}
