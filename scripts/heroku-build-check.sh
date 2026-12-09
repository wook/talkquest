#!/usr/bin/env bash
# Reproduce the Heroku Node buildpack sequence locally from a clean clone of HEAD:
#   npm ci (with devDependencies) -> heroku-postbuild (vite build) -> prune devDependencies -> node server.js
# Does not touch Heroku. Uses PORT like the dyno does.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'kill ${PID:-0} 2>/dev/null || true; rm -rf "$TMP"' EXIT
git clone -q "$SRC" "$TMP/app"
cd "$TMP/app"
npm ci --no-audit --no-fund
npm run heroku-postbuild
npm prune --omit=dev --no-audit --no-fund
test -f dist/index.html
PORT=${PORT:-5055} node server.js & PID=$!
for i in $(seq 1 30); do curl -sf --noproxy '*' "http://127.0.0.1:${PORT:-5055}/healthz" >/dev/null && break; sleep 0.3; done
curl -sf --noproxy '*' "http://127.0.0.1:${PORT:-5055}/api/health"; echo
code=$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT:-5055}/")
[ "$code" = 200 ] && echo "OK: production-only node_modules served the build (HTTP $code)"
