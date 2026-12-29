import { describe, expect, it } from "vitest";
import { de } from "../i18n/de.js";
import { LOCALES, localeByCode } from "../i18n/locales.js";

describe("Übersetzungen", () => {
  it.each(LOCALES.map((l) => [l.code, l.messages] as const))("%s ist vollständig", (_code, messages) => {
    expect(Object.keys(messages).sort()).toEqual(Object.keys(de).sort());
    for (const [key, text] of Object.entries(messages)) expect(text.trim(), key).not.toBe("");
  });

  it("findet jede Sprache über ihren Code", () => {
    expect(localeByCode("zh-Hans").path).toBe("/zh/");
    expect(() => localeByCode("xx")).toThrow();
  });

  it("hat Deutsch auf der Startseite und alle anderen in eigenen Ordnern", () => {
    expect(LOCALES.map((l) => l.path)).toEqual(["/", "/en/", "/fr/", "/es/", "/zh/"]);
  });
});
