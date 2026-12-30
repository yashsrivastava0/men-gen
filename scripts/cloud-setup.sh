#!/usr/bin/env bash
# Get a machine ready for work on the harness, above all a fresh Claude Code cloud session (Linux).
# Safe to run again. It calls no model and needs no key.
set -euo pipefail
cd "$(dirname "$0")/.."

# The harness needs Node 24.3 or later. The cloud image has it beside its default, Node 22.
if [ -d /opt/node24/bin ]; then export PATH="/opt/node24/bin:$PATH"; fi
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 24 || (a === 24 && b >= 3) ? 0 : 1)' \
  || { echo "cloud-setup: Node $(node --version) is too old; 24.3 or later is needed" >&2; exit 1; }

major="$(pnpm --version 2>/dev/null | cut -d. -f1 || true)"
if [ "${major:-0}" -lt 11 ]; then npm install --global pnpm@12.30.1; fi

(cd harness && pnpm install --frozen-lockfile)
(cd harness/template && pnpm install --frozen-lockfile)

missing=()
(cd harness && { pnpm exec playwright install --with-deps chromium || pnpm exec playwright install chromium; }) \
  || missing+=("the test browser: allow cdn.playwright.dev and playwright.download.prss.microsoft.com in the environment's network settings, then run this again")
bash scripts/fetch-references.sh \
  || missing+=("the studied harnesses (see above); the pages in docs/harness-study/analysis/ stand in for them")
if command -v uv >/dev/null; then
  uv sync --frozen || missing+=("the Python side (the harness does not need it)")
fi

if [ "${#missing[@]}" -gt 0 ]; then
  echo "cloud-setup: ready, except:"
  printf '  - %s\n' "${missing[@]}"
else
  echo "cloud-setup: ready"
fi
if [ -d /opt/node24/bin ]; then echo "cloud-setup: start every command with: export PATH=/opt/node24/bin:\$PATH"; fi
