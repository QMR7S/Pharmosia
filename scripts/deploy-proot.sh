#!/usr/bin/env bash
# Runs INSIDE proot-distro Ubuntu (started by deploy-termux.sh). Installs a private Node.js 22 once,
# then deploys with Wrangler (whose runtime has a Linux arm64 build, unlike Android).
set -euo pipefail
MODE="${1:-preview}"; PROJECT="${PAGES_PROJECT:-pharmosia}"; PROD_BRANCH="${PAGES_PRODUCTION_BRANCH:-main}"
NODE_VER=v22.12.0
ARCH=$(uname -m); case "$ARCH" in aarch64|arm64) NARCH=arm64;; x86_64) NARCH=x64;; armv7l) NARCH=armv7l;; *) echo "Unsupported CPU: $ARCH"; exit 1;; esac
NODE_DIR=/opt/node-$NODE_VER-linux-$NARCH
if [ ! -x "$NODE_DIR/bin/node" ]; then
  echo "› Installing Node.js $NODE_VER inside Ubuntu (first run only)…"
  apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq curl xz-utils ca-certificates >/dev/null
  curl -fsSL "https://nodejs.org/dist/$NODE_VER/node-$NODE_VER-linux-$NARCH.tar.xz" | tar -xJ -C /opt
fi
export PATH="$NODE_DIR/bin:$PATH"
cd /site
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then read -rsp "Cloudflare API token: " CLOUDFLARE_API_TOKEN; echo; export CLOUDFLARE_API_TOKEN; fi
if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then read -rp "Cloudflare Account ID: " CLOUDFLARE_ACCOUNT_ID; export CLOUDFLARE_ACCOUNT_ID; fi
BRANCH="preview"; [ "$MODE" = "production" ] && BRANCH="$PROD_BRANCH"
echo "› Uploading to Cloudflare Pages ($PROJECT, branch: $BRANCH)…"
mkdir -p /root/.wrangler-tools
[ -x /root/.wrangler-tools/node_modules/.bin/wrangler ] || npm install --prefix /root/.wrangler-tools --no-audit --no-fund wrangler@4.170.0 >/dev/null
WRANGLER_SEND_METRICS=false /root/.wrangler-tools/node_modules/.bin/wrangler pages deploy public --project-name "$PROJECT" --branch "$BRANCH" --commit-dirty=true
echo "✓ Done. Preview: https://preview.$PROJECT.pages.dev   Production: https://$PROJECT.pages.dev"
