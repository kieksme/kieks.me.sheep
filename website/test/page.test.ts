import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { localeFor, LOCALES, render } from "../i18n/locales.js";

const template = readFileSync(new URL("../index.html", import.meta.url), "utf8");

describe("localeFor", () => {
  it.each([["/", "de"], ["/en/", "en"], ["/fr", "fr"], ["/es/?x=1", "es"], ["/zh/index.html", "zh-Hans"], ["/entwurf", "de"]])(
    "%s → %s", (url, code) => expect(localeFor(url).code).toBe(code),
  );
});

describe.each(LOCALES)("Seite $code", (locale) => {
  const html = render(template, locale);

  it("ist vollständig übersetzt und ausgezeichnet", () => {
    expect(html).not.toContain("{{");
    expect(html).toContain(`<html lang="${locale.code}">`);
    expect(html).toContain(`<link rel="canonical" href="https://sheep.kieks.me${locale.path}">`);
    for (const other of LOCALES) expect(html).toContain(`hreflang="${other.code}"`);
    for (const text of Object.values(locale.messages)) expect(text.trim()).not.toBe("");
  });

  it("bietet eine Sprachauswahl mit allen Sprachen und markiert die aktuelle", () => {
    for (const other of LOCALES) {
      expect(html).toContain(`<option value="${other.path}" lang="${other.code}"${other.code === locale.code ? " selected" : ""}>${other.label}</option>`);
    }
    expect(html.match(/ selected>/g)).toHaveLength(1);
    expect(html).toContain("<noscript>");
  });

  it("verlinkt Impressum und Datenschutz", () => {
    expect(html).toContain('href="https://kieks.me/impressum"');
    expect(html).toContain(`href="${locale.privacy}"`);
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

it("füllt keine unbekannten Platzhalter stillschweigend", () => {
  expect(() => render("{{gibtsNicht}}", LOCALES[0])).toThrow();
});
