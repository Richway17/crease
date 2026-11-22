import { createFileRoute } from "@tanstack/react-router";
import { CreaseGame } from "@/components/crease/crease-game";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 pt-5 pb-10">
      <CreaseGame />
    </main>
  );
}
