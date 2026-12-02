#!/data/data/com.termux/files/usr/bin/bash
# Deploy the Pharmosia website to Cloudflare Pages from Termux (Android).
#
#   bash scripts/deploy-termux.sh preview      → https://preview.pharmosia.pages.dev  (safe test URL)
#   bash scripts/deploy-termux.sh production   → https://pharmosia.pages.dev
#
# Needs a Cloudflare API token with the permission "Account › Cloudflare Pages › Edit"
# (dash.cloudflare.com → My Profile → API Tokens → Create Token) and your Account ID
# (dash.cloudflare.com → Workers & Pages → right-hand side). They are asked for once per session
# and never written to disk.
set -euo pipefail
MODE="${1:-preview}"
PROJECT="${PAGES_PROJECT:-pharmosia}"
PROD_BRANCH="${PAGES_PRODUCTION_BRANCH:-main}"
cd "$(dirname "$0")/.."

echo "› Pharmosia deploy ($MODE)"
command -v node >/dev/null && command -v python >/dev/null && command -v git >/dev/null || pkg install -y nodejs-lts python git

echo "› Building (icons sprite, install manifest, service worker version)…"
python scripts/build.py

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then read -rsp "Cloudflare API token: " CLOUDFLARE_API_TOKEN; echo; export CLOUDFLARE_API_TOKEN; fi
if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then read -rp "Cloudflare Account ID: " CLOUDFLARE_ACCOUNT_ID; export CLOUDFLARE_ACCOUNT_ID; fi

# Wrangler's local dev runtime has no Android build, so install without its post-install step;
# "pages deploy" only needs the uploader and esbuild (which supports Android arm64).
if [ ! -x .tools/node_modules/.bin/wrangler ]; then
  echo "› Installing wrangler locally (first run only)…"
  npm install --prefix .tools --no-audit --no-fund --ignore-scripts wrangler@4 esbuild >/dev/null
  (cd .tools/node_modules/esbuild && node install.js) || true
fi

BRANCH="preview"; [ "$MODE" = "production" ] && BRANCH="$PROD_BRANCH"
echo "› Uploading to Cloudflare Pages ($PROJECT, branch: $BRANCH)…"
if ! .tools/node_modules/.bin/wrangler pages deploy public --project-name "$PROJECT" --branch "$BRANCH" --commit-dirty=true; then
  cat <<'MSG'

✗ Wrangler could not run natively in Termux on this device.
  Fallback (runs a small Ubuntu inside Termux):
    pkg install -y proot-distro && proot-distro install ubuntu
    proot-distro login ubuntu --bind "$PWD:/site" -- bash -c \
      "apt update && apt install -y nodejs npm && cd /site && CLOUDFLARE_API_TOKEN=$CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID=$CLOUDFLARE_ACCOUNT_ID npx -y wrangler@4 pages deploy public --project-name pharmosia --branch preview"
MSG
  exit 1
fi
echo "✓ Done. Preview: https://preview.$PROJECT.pages.dev   Production: https://$PROJECT.pages.dev"
