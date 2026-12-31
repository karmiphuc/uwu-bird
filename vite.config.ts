import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { threenative } from "create-threenative";
import { defineConfig, loadEnv } from "vite";

// `threenative()` is every plugin the kits share; add the game's own after it.
export default defineConfig({
  // GitHub Pages serves the game from a folder: BASE=/uwu-bird/ pnpm build:web
  base: loadEnv("", ".", "BASE").BASE ?? "/",
  plugins: [threenative(), react(), tailwindcss()],
  // The package store and the other worktrees live in this folder; watching them kept two cores busy.
  server: { watch: { ignored: ["**/.pnpm-store/**", "**/.wt/**", "**/.tools/**", "**/shots/**", "**/.pages/**", "**/tools/**"] } },
});
