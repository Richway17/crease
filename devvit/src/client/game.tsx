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
  useEffect(() => {
    fetchToday().then(setToday).catch(() => setFailed(true));
  }, []);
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
        <p className="mt-24 text-center text-sm font-semibold text-muted">{failed ? "The sheet did not load. Close and open the post again." : "Unfolding today's sheet…"}</p>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Game />
  </StrictMode>,
);
