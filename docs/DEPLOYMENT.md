# Deployment — Pharmosia official website v1.0

Static, dependency-free, CSP-strict site in `public/` plus one Pages Function (`functions/api/status.js`).
Hosted on **Cloudflare Pages**: project `pharmosia` → https://pharmosia.pages.dev

## 1. Build (after any change in `public/`)
```
python3 scripts/build.py
```
Injects the icon sprite into `index.html` and `policies.html`, regenerates `public/install-manifest.json`
(exact byte size + SHA-256 of every installable file) and stamps `public/sw.js` with the release hash so
installed copies update. Bump `VERSION` in `scripts/build.py` for each release.

## 2. Deploy from Termux (Android)
```
pkg install -y git nodejs-lts python
git clone https://github.com/QMR7S/Pharmosia && cd Pharmosia
git checkout claude/pharmosia-platform-website-4jsnp0
bash scripts/deploy-termux.sh preview      # test first (installs Ubuntu via proot-distro on first run) → https://preview.pharmosia.pages.dev
bash scripts/deploy-termux.sh production   # after approval → https://pharmosia.pages.dev
```
The script asks for a Cloudflare API token (permission: *Account › Cloudflare Pages › Edit*) and your Account ID.
Nothing is saved to disk. If Wrangler cannot run natively on the phone, the script prints a `proot-distro`
fallback. Set `PAGES_PRODUCTION_BRANCH` if the project's production branch is not `main`.

## 3. Deploy from a computer
```
python3 scripts/build.py && npx wrangler pages deploy public --project-name pharmosia --branch preview
```
Use `--branch main` (the production branch) to publish to pharmosia.pages.dev.

## 4. If the Pages project is connected to GitHub
Build command: `python3 scripts/build.py` · Output directory: `public` · Root: repository root.
Merging into the production branch then deploys automatically (functions/ is picked up from the root).

## Installation — how it works
1. Device check: HTTPS, browser support, free storage (`navigator.storage.estimate`), network
   (`navigator.connection`), home-screen support (`beforeinstallprompt`), notification permission.
2. Download: every file in `install-manifest.json` is streamed; %, speed and ETA come from real bytes.
3. Install: files go to Cache Storage (`pharmosia-app-<version>-<hash>`), persistent storage is requested,
   the service worker serves them offline.
4. Verify: every stored file is read back and checked by size and SHA-256.
5. Home screen: native prompt on Chromium (Android/desktop); exact steps for iOS Safari, Samsung Internet,
   Firefox and Safari macOS. `appinstalled` (or the first launch from the home screen on iOS) triggers a
   system notification through the service worker, if the user allowed notifications.

**Real installation only works on the deployed HTTPS site** (pharmosia.pages.dev or a preview URL). Embedded
previews (iframes/sandboxes) block service workers, install prompts and notifications.

## Release checklist
Mobile + desktop, AR/EN, dark/light, every dropdown, install → pause → resume → verify → add to home screen,
notification on install, offline reload after install, update prompt after a new deploy, `/api/status`
returns JSON, policy links, social links.

## Brand assets
`public/icons/*` and `public/brand/*` are produced from the official brand board without redrawing.
Replace them with exports from the original vector/1024 px master when available.
