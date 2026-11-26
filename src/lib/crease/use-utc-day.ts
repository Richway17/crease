import { useEffect, useState } from "react";
import { utcToday } from "./engine.ts";

/** Today's UTC date. Moves on at midnight UTC even if the tab stays open. */
export function useUtcDay(): string {
  const [today, setToday] = useState(() => utcToday());
  useEffect(() => {
    const check = () => setToday((current) => {
      const now = utcToday();
      return now === current ? current : now;
    });
    const timer = window.setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  return today;
}
