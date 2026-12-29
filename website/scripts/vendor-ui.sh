#!/usr/bin/env bash
# Baut die Pakete @kieksme/kieksme-tokens und @kieksme/kieksme-astro aus einem festen Commit
# von kieksme/kieks.me.ui und legt die Tarballs in vendor/ ab. Nur neu ausführen, wenn der SHA sich ändert.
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
