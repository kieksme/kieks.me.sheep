import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

describe("index.html", () => {
  it("verlinkt Impressum und Datenschutz", () => {
    expect(html).toContain('href="https://kieks.me/impressum"');
    expect(html).toContain('href="https://kieks.me/datenschutz"');
  });

  it("lädt keine Ressourcen von Drittservern", () => {
    const loaded = [...html.matchAll(/<(?:script|img)[^>]*\ssrc="([^"]+)"|<link[^>]*rel="(?:stylesheet|icon|preconnect)"[^>]*href="([^"]+)"/g)];
    expect(loaded.length).toBeGreaterThan(0);
    for (const [, src, href] of loaded) expect(src ?? href).toMatch(/^\//);
  });

  it("verspricht keinen Download, den es noch nicht gibt", () => {
    expect(html).not.toMatch(/\.(dmg|zip|pkg)"/);
  });
});
