# Deployment — Pharmosia official website (v4.0)

The website is fully static (`public/`), dependency-free and CSP-strict (no inline scripts or styles).

## Build
```
python3 scripts/build.py
```
Run this after **any** change in `public/`. It injects the icon sprite into `index.html`, regenerates
`public/install-manifest.json` (exact byte size + SHA-256 of every installable file) and stamps
`public/sw.js` with the release hash so installed copies receive the update. A stale manifest makes the
installer's integrity check fail by design.

## Cloudflare Pages (pharmosia.pages.dev)
- Build command: `python3 scripts/build.py` (or none if you commit the built files — they are committed)
- Build output directory: `public`
- Or from a machine authenticated with Wrangler: `npx wrangler pages deploy public --project-name pharmosia`

`public/_headers` is applied by Pages (security headers + CSP). Cloudflare redirects `/index.html` to `/`,
which is why the install manifest lists `/`.

## Cloudflare Workers static assets (alternative)
`wrangler.jsonc` still points `assets.directory` at `./public`; `npx wrangler deploy` publishes the same files.

## How installation works
1. `install-manifest.json` lists the files and their sizes → total shown in the hero card.
2. Files are streamed with `fetch()`; progress, speed and ETA come from the real bytes received.
3. Each file is written to Cache Storage (`pharmosia-app-<version>-<hash>`) and the service worker is registered.
4. Every cached file is read back and checked against its size and SHA-256.
5. The browser's native install prompt (Android/desktop Chromium) or the iOS "Add to Home Screen" guide finishes the install.

The service worker is registered **only** when a visitor installs; plain visitors store nothing.

## Preflight
Mobile and desktop, RTL/LTR, dark/light, all dropdowns, install → pause → resume → verify, offline reload
after install, social links, policy links (`<platform>/<slug>/`). Replace `public/icons/*` with exports from a
high-resolution (≥1024 px) original of the approved icon when available — the current PNGs are upscaled from
the 120 px embedded original.
