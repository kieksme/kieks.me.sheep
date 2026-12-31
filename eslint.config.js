import js from "@eslint/js";
import ts from "typescript-eslint";

export default ts.config({ ignores: ["dist", "packages/*/dist", "packages/*/out", "website", "src-tauri"] }, js.configs.recommended, ...ts.configs.recommended);
