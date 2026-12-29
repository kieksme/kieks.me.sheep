import { defineConfig } from "astro/config";

// Static pages, one per language. The simulation lives in the app's ../src and is bundled by Vite.
export default defineConfig({
  site: "https://sheep.kieks.me",
  output: "static",
  build: { inlineStylesheets: "never" },
  // Never ship scripts inline: the CSP only allows 'self' and blocks inline scripts.
  vite: { build: { assetsInlineLimit: 0 }, server: { fs: { allow: [".", "../src"] } } },
});
