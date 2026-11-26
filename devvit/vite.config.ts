import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { devvit } from "@devvit/start/vite";

// The game itself lives one folder up and is shared with the web build, unchanged.
const shared = fileURLToPath(new URL("../src", import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": shared },
    dedupe: ["react", "react-dom"],
  },
  plugins: [react(), tailwind(), devvit()],
});
