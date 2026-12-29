import { defineConfig } from "astro/config";

// Statische Seiten, eine pro Sprache. Die Simulation liegt in ../src der App und wird von Vite gebündelt.
export default defineConfig({
  site: "https://sheep.kieks.me",
  output: "static",
  build: { inlineStylesheets: "never" },
  // Scripts nie inline ausliefern: die CSP erlaubt nur 'self' und blockiert Inline-Skripte.
  vite: { build: { assetsInlineLimit: 0 }, server: { fs: { allow: [".", "../src"] } } },
});
