#!/usr/bin/env node
// Checks the finished build: one page per language with the correct lang, hreflang links and no requests to third parties.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const pages = { "index.html": "de", "en/index.html": "en", "fr/index.html": "fr", "es/index.html": "es", "zh/index.html": "zh-Hans" };
const problems = [];

for (const [file, lang] of Object.entries(pages)) {
  const html = readFileSync(join(dist, file), "utf8");
  if (!html.includes(`<html lang="${lang}">`)) problems.push(`${file}: lang fehlt oder falsch`);
  const alternates = (html.match(/hreflang="[^"]+"/g) ?? []).length;
  if (alternates < 6) problems.push(`${file}: zu wenige hreflang-Links (${alternates})`);
  // Loaded resources (src and <link>) must come from us. Download links are navigation and may point externally.
  for (const match of html.matchAll(/<(?:script|img)[^>]*\ssrc="(https?:\/\/[^"]+)"|<link[^>]*href="(https?:\/\/[^"]+)"/g)) {
    const url = match[1] ?? match[2];
    if (!/^https:\/\/(sheep\.kieks\.me|kieks\.me)\b/.test(url)) problems.push(`${file}: Fremdressource ${url}`);
  }
  if (/\{\{|undefined/.test(html)) problems.push(`${file}: Platzhalter nicht ersetzt`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`check-dist: ${Object.keys(pages).length} Seiten ok`);
