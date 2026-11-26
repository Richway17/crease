import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Maker } from "./maker";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pt-5 pb-10">
      <Maker />
    </main>
  </StrictMode>,
);
