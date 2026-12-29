# Landingpage sheep.kieks.me

Statische Seite (Vite + TypeScript) für GitHub Pages.

    pnpm install
    pnpm dev
    pnpm test && pnpm lint && pnpm typecheck && pnpm build

Die Schaf-Simulation wird direkt aus `../src/{sheep,game,draw}.ts` der App importiert.

## Sprachen

DE (`/`), EN, FR, ES und vereinfachtes Chinesisch (`/zh/`). Vorlage: `index.html`, Texte: `i18n/<sprache>.ts`.
Neue Texte zuerst in `i18n/de.ts`; fehlt ein Schlüssel in einer Übersetzung, schlägt der Typecheck fehl.

## Downloads

Die Links in `src/components/Page.astro` zeigen auf die Dateien des Releases `v1.0.0`. Bei einem neuen Release `VERSION` und `RELEASE` dort anpassen.

## Einmalig einrichten (Admin)

1. Settings → Pages → Source: **GitHub Actions**, Custom domain: `sheep.kieks.me`, **Enforce HTTPS**.
2. Cloudflare (Zone `kieks.me`): `CNAME sheep → kieksme.github.io`, Proxy **aus** (DNS only).
3. Empfohlen: `kieks.me` in den GitHub-Organisationseinstellungen unter Pages verifizieren
   (schützt vor Subdomain-Takeover).

Die Domain kommt aus den Repo-Einstellungen; eine `CNAME`-Datei wird bei Actions-Deployments ignoriert.
