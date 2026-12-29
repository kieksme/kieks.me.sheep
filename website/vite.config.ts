import { defineConfig, type Plugin } from "vite";
import { localeFor, LOCALES, render } from "./i18n/locales.js";

/** Eine statische Seite pro Sprache: gut für SEO, funktioniert ohne JavaScript. */
function i18n(): Plugin {
  let build = false;
  return {
    name: "i18n",
    configResolved: (config) => { build = config.command === "build"; },
    transformIndexHtml: {
      order: "post",
      // Dev-Server: Sprache aus der URL. Im Build füllt erst generateBundle die Vorlage.
      handler: (html, ctx) => (build ? html : render(html, localeFor(ctx.originalUrl ?? "/"))),
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const page = bundle["index.html"];
        if (page?.type !== "asset") this.error("index.html fehlt im Bundle");
        const template = String(page.source);
        for (const locale of LOCALES) {
          const source = render(template, locale);
          if (locale.path === "/") page.source = source;
          else this.emitFile({ type: "asset", fileName: `${locale.path.slice(1)}index.html`, source });
        }
      },
    },
  };
}

/** Strikte CSP nur im Build: der Dev-Server braucht Inline-Styles und WebSockets. */
const csp: Plugin = {
  name: "csp",
  apply: "build",
  transformIndexHtml: () => [{
    tag: "meta",
    attrs: {
      "http-equiv": "Content-Security-Policy",
      content: "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
    },
    injectTo: "head-prepend",
  }],
};

// Die Simulation kommt direkt aus ../src der App.
export default defineConfig({ base: "/", server: { fs: { allow: [".", "../src"] } }, plugins: [csp, i18n()], build: { assetsInlineLimit: 0 } });
