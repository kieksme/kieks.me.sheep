#!/bin/zsh -il
cd "${0:A:h}" || exit 1
pnpm install && pnpm start
