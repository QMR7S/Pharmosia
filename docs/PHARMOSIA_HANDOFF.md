# Pharmosia Prism handoff

## Reproduce

1. Check out branch `work/pharmosia-prism-v2` in the original repository.
2. Run `python3 scripts/build-public-prism.py --check` and `node scripts/sync-control-preview-assets.mjs --check`.
3. Run `node tests/public-prism-server.mjs` and visit `http://127.0.0.1:8765/`. The local server uses the preview Worker fallback and its security headers. It does not configure login or contact live infrastructure.
4. Run `node --test tests/*.test.mjs`. The pull request workflow installs Chromium and axe, then runs `tests/public-prism-browser.cjs` against the local Worker harness.
5. After editing templates, run `python3 scripts/build-public-prism.py` followed by `node scripts/sync-control-preview-assets.mjs`.

File map: `scripts/build-public-prism.py` and `config/pharmosia-official-links.json` define the public content and account links. `public/site.css`, `public/app.js` and `public/site/` supply public styles and site behavior. `public/sw.js` contains the revised public cache policy. `public/{about,help,install,privacy,terms,subscriptions,instructor-policy,content-policy,contact,accessibility}/` contains generated routes. `src/preview-control-assets.mjs` is generated for the preview fallback.
