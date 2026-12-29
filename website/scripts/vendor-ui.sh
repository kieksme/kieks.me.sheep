#!/usr/bin/env bash
# Builds the packages @kieksme/kieksme-tokens and @kieksme/kieksme-astro from a pinned commit
# of kieksme/kieks.me.ui and writes the tarballs to vendor/. Only re-run when the SHA changes.
set -euo pipefail
UI_SHA=aaa9166be1b0fba0dbbf3dae2ab84b05be820d58
OUT="$(cd "$(dirname "$0")/.." && pwd)/vendor"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git clone --quiet https://github.com/kieksme/kieks.me.ui "$tmp/ui"
git -C "$tmp/ui" checkout --quiet "$UI_SHA"
(cd "$tmp/ui/packages/tokens" && node scripts/build.mjs && npm pack --pack-destination "$OUT" --silent)
(cd "$tmp/ui/packages/astro" && npm pack --pack-destination "$OUT" --silent)
echo "Vendored kieks.me.ui @ $UI_SHA" > "$OUT/SOURCE.txt"
ls "$OUT"
