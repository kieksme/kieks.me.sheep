# Landing page for sheep.kieks.me

Static site (Astro + TypeScript) for GitHub Pages.

    pnpm install
    pnpm dev
    pnpm test && pnpm lint && pnpm typecheck && pnpm build

The sheep simulation is imported directly from the app's `../src/{sheep,game,draw}.ts`.

## Languages

DE (`/`), EN (`/en/`), FR (`/fr/`), ES (`/es/`) and Simplified Chinese (`/zh/`). Template: `src/components/Page.astro`, texts: `i18n/<locale>.ts`.
Add new texts to `i18n/de.ts` first. If a key is missing in a translation, the test and typecheck fail.

## Downloads

The links in `src/components/Page.astro` point to the files of release `v1.0.0`. For a new release, update `VERSION` and `RELEASE` there.

## One-time setup (admin)

1. Settings → Pages → Source: **GitHub Actions**, custom domain: `sheep.kieks.me`, **Enforce HTTPS**.
2. Cloudflare (zone `kieks.me`): `CNAME sheep → kieksme.github.io`, proxy **off** (DNS only).
3. Recommended: verify `kieks.me` under the GitHub organization's Pages settings
   (protects against subdomain takeover).

The domain comes from the repository settings. A `CNAME` file is ignored for Actions deployments.
