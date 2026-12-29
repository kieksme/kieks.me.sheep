import { defineConfig, type Plugin } from "vite";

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

export default defineConfig({ base: "/", plugins: [csp], build: { assetsInlineLimit: 0 } });
