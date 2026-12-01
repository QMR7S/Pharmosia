# Pharmosia Prism — next steps and release gates

**Updated:** 2026-12-01 UTC  
**Repository:** QMR7S/Pharmosia  
**Branch:** `work/pharmosia-prism-v2`  
**Pull request:** [#3 — Pharmosia Prism V3.1.1 public website preview](https://github.com/QMR7S/Pharmosia/pull/3) — keep Open / Draft / Not merged.

## Current verified state

- The source candidate is held on the PR branch. The current branch HEAD at the start of this continuation was `2ade07a954de914db8bed7aeb039887ea6f11f37`; documentation-only checkpoint commits follow it.
- The existing preview Worker `pharmosia-auth-preview` remains on version **48** at 100% of preview traffic. Its active deployment is `a089df73-8c49-4949-a463-a8429382fc61`, deployed from the owner-approved V3.1.1 source `faa56a25a331aa3e6696e569133bb9fe5422d2dd`.
- Production Worker `pharmosia` remains on version **5**, deployment `8a440333-d573-4262-9138-52bda61d371e`. No production or preview deployment was made during this continuation.
- Read-only preview review returned HTTP 200 and retained `noindex, nofollow`. Candidate branch changes after `faa56a25` have not been deployed.
- Latest CI evidence: 68 responsive combinations, 13 functional suites, nine axe scans with zero violations; 71/71 Node tests; 528/528 cases in each of Chromium, Firefox and WebKit (1,584 total); Lighthouse 13.6.0 performance 97 mobile / 98 desktop on the local candidate and 100 mobile / 98 desktop on the current published preview.

## Continue in this order

1. Preserve the current branch and PR lineage. Fetch the latest branch HEAD before every write. Never force-push, merge, or close PR #3.
2. Keep the Lighthouse audit in GitHub Actions. Retain the JSON reports for both the local candidate and the published preview. Treat lab TBT as distinct from field INP.
3. Review the desktop CLS finding (about 0.088 in the latest run). Lighthouse traced it to the existing `space-2.woff2` font loading after the main content. It is below the 0.1 threshold; do not change app/font internals without a separate scope review.
4. Complete native-device acceptance: Android Chrome, iOS Safari, iPadOS Safari, Windows Edge, Samsung Internet, and Telegram in-app browser with external-browser handoff. Test install, standalone launch, update, offline, uninstall/reinstall, and preservation of an existing Phase 1 installation.
5. Complete independent assistive-technology checks with VoiceOver, TalkBack and NVDA. Verify keyboard focus, skip link, mobile menu, anchored pickers, preview tabs, installer guidance, FAQ announcements and 200% text scaling.
6. Confirm the performance target from an independent network and collect field Core Web Vitals/INP only after an authorized rollout. Do not tune against a single proxied lab run.
7. Reconcile the previously mentioned **308-item** acceptance subset to an actual source file before closing it. The repository's current original registry contains **1,274** rows with **465 verified (36.50%)**; the separate V2.1 register contains **72** criteria with **49 verified**. These are different denominators. Do not treat 308 as the total or mark items complete without evidence.
8. Complete owner decisions for source artwork, legal/policy text, catalog/data contract, official destination verification, production hostname, canonical/hreflang/sitemap and production PWA identity. Preserve the legacy production manifest identity.
9. Prepare the final preview approval package. Any deployment of the newer candidate to the preview Worker requires explicit owner approval; production merge/deployment requires a separate approval.

## Recovery and evidence

- The original local commit `6a3c2fd` was not recovered. The documented work was rebuilt as new commits on the verified remote baseline; do not describe the old SHA as restored.
- Keep a verified Git Bundle for the latest branch head after every successful engineering batch. The current continuation also retains the GitHub Actions browser/Lighthouse evidence artifact.
- Start from this file, `PHARMOSIA_PRISM_V331_RECOVERY_CHECKPOINT.md`, `PHARMOSIA_TEST_EVIDENCE.md`, the original requirements matrix, the V2.1 register and the owner-decision register. Do not restart completed stages.
