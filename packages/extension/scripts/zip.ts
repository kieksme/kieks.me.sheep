/** Zips dist/ for the Chrome Web Store, Edge Add-ons and App Store Connect. Needs the `zip` command. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const out = fileURLToPath(new URL("../out/", import.meta.url));
const { version } = JSON.parse(readFileSync(`${dist}manifest.json`, "utf8")) as { version: string };
const file = `${out}sheep-extension-${version}.zip`;
mkdirSync(out, { recursive: true });
rmSync(file, { force: true });
execFileSync("zip", ["-qrX", file, "."], { cwd: dist, stdio: "inherit" });
console.log(file);
