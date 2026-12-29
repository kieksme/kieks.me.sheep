import { de, type Messages } from "./de.js";
import { en } from "./en.js";
import { es } from "./es.js";
import { fr } from "./fr.js";
import { zh } from "./zh.js";

export const SITE = "https://sheep.kieks.me";

export interface Locale { code: string; path: string; ogLocale: string; label: string; privacy: string; messages: Messages }

const PRIVACY_DE = "https://kieks.me/datenschutz";
const PRIVACY_EN = "https://kieks.me/en/privacy";

/** Deutsch liegt auf `/`, jede weitere Sprache in einem eigenen Ordner. */
export const LOCALES: Locale[] = [
  { code: "de", path: "/", ogLocale: "de_DE", label: "Deutsch", privacy: PRIVACY_DE, messages: de },
  { code: "en", path: "/en/", ogLocale: "en_US", label: "English", privacy: PRIVACY_EN, messages: en },
  { code: "fr", path: "/fr/", ogLocale: "fr_FR", label: "Français", privacy: PRIVACY_EN, messages: fr },
  { code: "es", path: "/es/", ogLocale: "es_ES", label: "Español", privacy: PRIVACY_EN, messages: es },
  { code: "zh-Hans", path: "/zh/", ogLocale: "zh_CN", label: "中文", privacy: PRIVACY_EN, messages: zh },
];

/** Sprache zu einem URL-Pfad; Unbekanntes ist Deutsch. */
export const localeFor = (url: string): Locale =>
  LOCALES.find((l) => l.path !== "/" && `${url.split(/[?#]/)[0]}/`.startsWith(l.path)) ?? LOCALES[0];

/** Füllt die `{{platzhalter}}` der Vorlage. Ein unbekannter Schlüssel bricht den Build ab. */
export function render(template: string, locale: Locale): string {
  const alternates = [...LOCALES.map((l) => [l.code, l.path]), ["x-default", "/"]]
    .map(([code, path]) => `<link rel="alternate" hreflang="${code}" href="${SITE}${path}">`)
    .join("\n  ");
  const options = LOCALES.map((l) =>
    `<option value="${l.path}" lang="${l.code}"${l === locale ? " selected" : ""}>${l.label}</option>`,
  ).join("");
  // Ohne JavaScript bleibt ein Link pro Sprache sichtbar, der Dropdown ersetzt sie erst mit Script.
  const switcher = `<label class="lang-picker">
        <span class="visually-hidden">${locale.messages.languages}</span>
        <select id="lang" aria-label="${locale.messages.languages}">${options}</select>
      </label>
      <noscript><nav class="langs-fallback" aria-label="${locale.messages.languages}">${LOCALES.map((l) =>
        `<a href="${l.path}" lang="${l.code}" hreflang="${l.code}"${l === locale ? ' aria-current="page"' : ""}>${l.label}</a>`,
      ).join(" ")}</nav></noscript>`;
  const values: Record<string, string> = {
    ...locale.messages,
    lang: locale.code,
    url: `${SITE}${locale.path}`,
    ogLocale: locale.ogLocale,
    privacyUrl: locale.privacy,
    alternates,
    switcher,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Unbekannter Platzhalter: ${key}`);
    return values[key];
  });
}
