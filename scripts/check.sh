#!/usr/bin/env bash
# All quality and security gates of opngw-console. There is deliberately no CI: run this before every push.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

step "dependencies"
pnpm install --frozen-lockfile
step "format"
pnpm exec prettier --check "**/*.{ts,tsx}"
step "lint"
pnpm lint
step "unit tests"
node --test lib/*.test.mjs
step "typecheck"
pnpm typecheck
step "build"
pnpm build
rm -rf .next/cache
step "Secret scan"
gitleaks dir --no-banner --redact --config .gitleaks.toml .

printf '\n\033[1;32mAll gates green.\033[0m\n'
