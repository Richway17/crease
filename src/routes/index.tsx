import { createFileRoute } from "@tanstack/react-router";
import { CreaseGame, type CreaseHost } from "@/components/crease/crease-game";
import { WithPractice } from "@/components/crease/practice";
import { sealedPuzzle, sealedReveal } from "@/lib/crease/sealed-days";
import { useUtcDay } from "@/lib/crease/use-utc-day";

// The sheet depends on the reader's UTC date, so it renders in the browser only (no midnight hydration mismatch).
export const Route = createFileRoute("/")({ ssr: false, component: Home });

/** The web build has no server, so each reward is sealed with its own solved sheet. */
const localHost: CreaseHost = { reveal: sealedReveal };

function Home() {
  const today = useUtcDay();
  const puzzle = sealedPuzzle(today);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 pt-5 pb-10">
      <WithPractice today={today}>
        {(practice) => <CreaseGame key={today} puzzle={puzzle} host={localHost} onPractice={practice} />}
      </WithPractice>
    </main>
  );
}
