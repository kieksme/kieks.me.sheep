import js from "@eslint/js";
import globals from "globals";
import ts from "typescript-eslint";

export default ts.config(
  { ignores: ["dist", ".astro", "vendor"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ["scripts/**/*.mjs", "astro.config.mjs"], languageOptions: { globals: globals.node } },
);
