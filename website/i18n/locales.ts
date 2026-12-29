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

export const localeByCode = (code: string): Locale => {
  const locale = LOCALES.find((l) => l.code === code);
  if (!locale) throw new Error(`Unbekannte Sprache: ${code}`);
  return locale;
};
