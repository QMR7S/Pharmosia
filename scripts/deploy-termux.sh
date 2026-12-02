#!/data/data/com.termux/files/usr/bin/bash
# Deploy the Pharmosia website to Cloudflare Pages from Termux (Android).
#
#   bash scripts/deploy-termux.sh preview      → https://preview.pharmosia.pages.dev  (safe test URL)
#   bash scripts/deploy-termux.sh production   → https://pharmosia.pages.dev
#
# Wrangler's runtime has no Android build, so the upload runs inside a small Ubuntu (proot-distro)
# that Termux installs once (~150 MB). Needs a Cloudflare API token with
# "Account › Cloudflare Pages › Edit" and your Account ID; both are asked for and never saved.
set -euo pipefail
MODE="${1:-preview}"
cd "$(dirname "$0")/.."
echo "› Pharmosia deploy ($MODE)"
command -v python >/dev/null && command -v git >/dev/null || pkg install -y python git
echo "› Building (icons sprite, install manifest, service worker version)…"
python scripts/build.py

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then read -rsp "Cloudflare API token: " CLOUDFLARE_API_TOKEN; echo; fi
if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then read -rp "Cloudflare Account ID: " CLOUDFLARE_ACCOUNT_ID; fi

command -v proot-distro >/dev/null || pkg install -y proot-distro
if ! proot-distro login ubuntu -- true 2>/dev/null; then
  echo "› Installing Ubuntu inside Termux (first run only, a few minutes)…"
  proot-distro install ubuntu
fi
proot-distro login ubuntu --bind "$PWD:/site" -- env \
  CLOUDFLARE_API_TOKEN="$CLOUDFLARE_API_TOKEN" CLOUDFLARE_ACCOUNT_ID="$CLOUDFLARE_ACCOUNT_ID" \
  PAGES_PROJECT="${PAGES_PROJECT:-pharmosia}" PAGES_PRODUCTION_BRANCH="${PAGES_PRODUCTION_BRANCH:-main}" \
  bash /site/scripts/deploy-proot.sh "$MODE"
