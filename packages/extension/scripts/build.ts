/** Bundles the extension into dist/, ready to load unpacked, to zip or to package for Safari. */
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build, type BuildOptions } from "esbuild";
import { manifest } from "./manifest.ts";

const root = new URL("../", import.meta.url);
const at = (path: string) => new URL(path, root);
const { version } = JSON.parse(await readFile(at("../../package.json"), "utf8")) as { version: string };

await rm(at("dist"), { recursive: true, force: true });
await mkdir(at("dist"));
await cp(at("static"), at("dist"), { recursive: true });
await writeFile(at("dist/manifest.json"), `${JSON.stringify(manifest(version), null, 2)}\n`);
const options = {
  absWorkingDir: fileURLToPath(root),
  bundle: true,
  target: ["chrome102", "safari16.4"],
  outdir: "dist",
} satisfies BuildOptions;
// Injected scripts share one scope per page, so a second injection must not redeclare anything
await build({ ...options, entryPoints: ["src/content.ts", "src/background.ts"], format: "iife" });
await build({ ...options, entryPoints: ["src/popup.ts"], format: "esm" });
