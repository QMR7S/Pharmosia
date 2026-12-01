# Pharmosia Prism V3.3.1 — Recovery Checkpoint

**Recorded:** 2026-12-01 UTC  
**Repository:** QMR7S/Pharmosia  
**Branch:** `work/pharmosia-prism-v2`  
**Pull request:** #3 — Open / Draft / Not merged  
**Expected baseline:** `faa56a25a331aa3e6696e569133bb9fe5422d2dd`

## Recovery status

The original local commit `6a3c2fd` could not be found in GitHub or in the four Termux Git repositories and archive paths inspected. It is not represented as recovered. Its documented engineering scope is being rebuilt as new, reviewable commits on top of the verified remote baseline.

## Rebuilt batch 1 — verified Lucide icon geometry

- New commit: `1737a9f30d93d991c00aa6206fc59c1a101a83e9`
- Parent: `faa56a25a331aa3e6696e569133bb9fe5422d2dd`
- Added 22 Lucide 0.456.0 vector geometry fragments and the ISC license/provenance record.
- Updated the public-site generator and all 11 generated public routes plus the component review page.
- The generator's `--check` step and the public-site Chromium browser workflow both passed in GitHub Actions run 20: https://github.com/QMR7S/Pharmosia/actions/runs/46595623800

## Rebuilt batch 2 — optical interactions and defensive preferences

This checkpoint includes the next additive source changes:
- A mapped optical-glass layer for the actual public-site selectors, preserving layout and hit areas.
- A single passive Pointer Events layer for hover/press light, pointer-position highlights and safe cancellation.
- Defensive validation and cleanup of unsupported stored language/theme values.
- Public-only service-worker cache revision `pharmosia-public-prism-v331`, with corresponding regression-test fixtures.
- Regenerated `src/preview-control-assets.mjs` from the 60 public assets, including the updated 11 HTML routes, CSS, JS, preferences and service worker.

The second batch is not considered verified until its GitHub Actions checks complete successfully.

## Deployment and safety baseline

Read-only Cloudflare verification before this batch recorded:
- Preview Worker `pharmosia-auth-preview`: version 48 at 100%, annotated with baseline commit `faa56a25...`.
- Production Worker `pharmosia`: version 5.
- No Worker deployment was performed during recovery.
- No production, authentication, database, bot or Mini App changes were made.

## Next gates

1. Require the public-site browser workflow to pass.
2. Require `node scripts/sync-control-preview-assets.mjs --check`, JavaScript syntax checks and the existing Node test suite to pass.
3. Review the real preview only after a verified preview deployment; do not treat prototype checks as live-site evidence.
4. Continue the remaining V3.3.1 route integration, Firefox/WebKit, touch, accessibility and performance gates.
5. Keep PR #3 open as Draft. Never force-push or merge without owner approval.
6. Save a verified Git Bundle for each successful engineering batch before continuing.
