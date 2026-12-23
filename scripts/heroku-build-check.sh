#!/usr/bin/env bash
# Reproduces the Heroku Node buildpack sequence from a clean clone of HEAD:
#   npm ci (with devDependencies) -> heroku-postbuild (vite build) -> prune devDependencies
#   -> release: npm run db:migrate -> web: node server.js (PORT)
# Then checks /healthz, /api/health, /, /games/license/, a child route, /api/license/v1/course and an API 404.
# Does not touch Heroku.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
PORT="${PORT:-5055}"
trap 'kill ${PID:-0} 2>/dev/null || true; rm -rf "$TMP"' EXIT
git clone -q "$SRC" "$TMP/app"
cd "$TMP/app"
npm ci --no-audit --no-fund
npm run heroku-postbuild
npm prune --omit=dev --no-audit --no-fund
test -f dist/index.html
npm run db:migrate
PORT=$PORT node server.js & PID=$!
B="http://127.0.0.1:$PORT"
C=(curl -s --noproxy '*')
for i in $(seq 1 40); do "${C[@]}" -f "$B/healthz" >/dev/null && break; sleep 0.25; done
check() { # url expected-status [grep]
  local code; code=$("${C[@]}" -o /tmp/hb.$$ -w '%{http_code}' "$1")
  [ "$code" = "$2" ] || { echo "FAIL $1 -> $code (want $2)"; exit 1; }
  if [ -n "${3:-}" ]; then grep -q "$3" /tmp/hb.$$ || { echo "FAIL $1 body lacks $3"; exit 1; }; fi
  echo "ok  $code $1"
}
check "$B/healthz" 200 ok
check "$B/api/health" 200 bureung-license
check "$B/" 302
check "$B/games/license/" 200 '부릉면허'
check "$B/games/license/play/zone/signal" 200 '부릉면허'
check "$B/api/license/v1/course" 200 '"zones"'
check "$B/api/license/v1/nope" 404 not_found
check "$B/api/license/v1/admin/overview" 404 not_found
check "$B/games/license/manifest.webmanifest" 200 '"scope": "/games/license/"'
check "$B/games/license/sw.js" 200 'bureung-shell-'
check "$B/games/license/assets/missing.js" 404
ASSET=$(grep -o '/games/license/assets/index-[^"]*\.js' dist/index.html | head -1)
check "$B$ASSET" 200
echo "OK: production-only node_modules served the build"
