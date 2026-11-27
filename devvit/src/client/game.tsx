import "./index.css";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CreaseGame } from "@/components/crease/crease-game";
import { WithPractice } from "@/components/crease/practice";
import { fetchToday, hostFor, type Today } from "./host";
import { Maker } from "./maker";

function Game() {
  const [today, setToday] = useState<Today | null>(null);
  const [failed, setFailed] = useState(false);
  const [making, setMaking] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    fetchToday()
      .then(setToday)
      .catch(() => setFailed(true));
  }, [attempt]);
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pt-5 pb-10">
      {making ? (
        <Maker onBack={() => setMaking(false)} />
      ) : today ? (
        <WithPractice today={today.puzzle.date}>
          {(practice) => (
            <CreaseGame
              key={today.puzzle.sheet ?? today.puzzle.date}
              puzzle={today.puzzle}
              host={hostFor(today.puzzle, () => setMaking(true))}
              onPractice={practice}
            />
          )}
        </WithPractice>
      ) : (
        <div className="mt-24 flex flex-col items-center gap-4 text-center" aria-live="polite">
          <p className="text-base font-semibold text-muted">{failed ? "The sheet didn't load. Check your connection and try again." : "Unfolding today's sheet…"}</p>
          {failed ? (
            <button type="button" className="crease-primary max-w-60" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          ) : null}
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Game />
  </StrictMode>,
);
