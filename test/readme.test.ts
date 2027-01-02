import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const readme = readFileSync(new URL("README.md", root), "utf8");

/** Targets of Markdown links plus HTML src, srcset and href attributes. */
const targets = [...readme.matchAll(/\]\(([^)\s]+)\)|(?:src|srcset|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2] ?? "");

/** GitHub's heading anchors: lower case, punctuation and emoji dropped (but joiners inside emoji stay), spaces become hyphens. */
const anchors = [...readme.matchAll(/^#+ (.+)$/gm)].map(
  (m) => "#" + (m[1] ?? "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\u200d\s_-]/gu, "").replace(/\s/g, "-"),
);

describe("README", () => {
  it("only points to files that exist", () => {
    const files = targets.filter((target) => !/^(https?:|#)/.test(target));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((file) => !existsSync(new URL(file, root)))).toEqual([]);
  });

  it("only jumps to headings that exist", () => {
    const jumps = targets.filter((target) => target.startsWith("#"));
    expect(jumps.filter((jump) => !anchors.includes(jump))).toEqual([]);
  });
});
