import { defineConfig } from "astro/config";

// Statische Seiten, eine pro Sprache. Die Simulation liegt in ../src der App und wird von Vite gebündelt.
export default defineConfig({
  site: "https://sheep.kieks.me",
  output: "static",
  build: { inlineStylesheets: "never" },
  vite: { server: { fs: { allow: [".", "../src"] } } },
});
