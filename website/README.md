# Landingpage sheep.kieks.me

Statische Seite (Vite + TypeScript) für GitHub Pages.

    pnpm install
    pnpm dev
    pnpm test && pnpm lint && pnpm typecheck && pnpm build

`src/sim/` ist eine unveränderte Kopie von `src/{sheep,game,draw}.ts` der App.
Sobald die App in `main` liegt, kann die Seite direkt von dort importieren.

## Einmalig einrichten (Admin)

1. Settings → Pages → Source: **GitHub Actions**, Custom domain: `sheep.kieks.me`, **Enforce HTTPS**.
2. Cloudflare (Zone `kieks.me`): `CNAME sheep → kieksme.github.io`, Proxy **aus** (DNS only).
3. Empfohlen: `kieks.me` in den GitHub-Organisationseinstellungen unter Pages verifizieren
   (schützt vor Subdomain-Takeover).

Die Domain kommt aus den Repo-Einstellungen; eine `CNAME`-Datei wird bei Actions-Deployments ignoriert.
