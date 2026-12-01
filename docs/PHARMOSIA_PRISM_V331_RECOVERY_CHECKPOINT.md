# Pharmosia Prism V3.3.1 — Recovery Checkpoint

**Recorded:** 2026-12-01 UTC  
**Repository:** QMR7S/Pharmosia  
**Branch:** `work/pharmosia-prism-v2`  
**Pull request:** [#3](https://github.com/QMR7S/Pharmosia/pull/3) — Open / Draft / Not merged  
**Verified source baseline:** `faa56a25a331aa3e6696e569133bb9fe5422d2dd`  
**Latest implementation/test head:** `2ade07a954de914db8bed7aeb039887ea6f11f37`  
**Documentation follow-up:** `4cc8047`, `8c56d81`, `c738ad0`, `c3ab32e`, `93dd308`, and subsequent evidence refresh commits.

## Recovery status

The original local commit `6a3c2fd` was not recovered. It is not represented as restored. Its documented engineering scope was rebuilt as new, reviewable commits on top of the verified remote baseline. The remote branch history is preserved; no force-push was used.

## Rebuilt batch 1 — Lucide icon geometry

- Commit: `1737a9f30d93d991c00aa6206fc59c1a101a83e9`
- Parent: `faa56a25a331aa3e6696e569133bb9fe5422d2dd`
- Added 22 Lucide 0.456.0 vector geometry fragments and the ISC license/provenance record.
- Updated the public-site generator and all 11 generated public routes plus the component review page.
- Generator check and public-site Chromium browser workflow passed.

## Rebuilt batch 2 — optical interactions and defensive preferences

- Commit: `6c267f1` with follow-up accessibility and keyboard corrections in `d94538e3`.
- Added the optical-glass layer for real public-site selectors, a passive Pointer Events layer for hover/press light and pointer-position highlights, safe cancellation, and defensive language/theme preference validation.
- Updated the public-only service-worker cache revision and regenerated the preview asset bundle.
- The generated-site, JavaScript, Node and browser checks now pass on the current branch.

## Rebuilt batch 3 — cross-browser motion verification

The first cross-browser run exposed a test-coordinate error, not a confirmed product interaction defect:
- The test moved the pointer to `x + 2, y + 2`, in the rounded top-left corner of the install control.
- The browser hit-test returned the parent `div.picker`, so the test was waiting for hover on a control the pointer had not actually hit.
- Added a hit-test assertion, then moved the pointer to an interior point (25% of the control width, vertical center). The assertion now guards against repeating this false failure.
- No production CSS or application interaction code was changed for this correction.

## Latest verified CI evidence

| Check | Result | Run |
| --- | --- | --- |
| Public site browser/build | PASS — 68 responsive combinations, 13 functional suites, nine axe scans with zero violations | [46604893481](https://github.com/QMR7S/Pharmosia/actions/runs/46604893481) |
| Repository/auth regression | PASS — 71/71 Node tests, generated Worker asset sync, JavaScript syntax | [46604893385](https://github.com/QMR7S/Pharmosia/actions/runs/46604893385) |
| Cross-browser matrix | PASS — Chromium 528/528, Firefox 528/528, WebKit 528/528; 1,584/1,584 total, no failures | [46604893451](https://github.com/QMR7S/Pharmosia/actions/runs/46604893451) |
| Recovery bundle | PASS — Git Bundle creation and verification | [46604893423](https://github.com/QMR7S/Pharmosia/actions/runs/46604893423) |

## Lighthouse 13.6.0

The GitHub Actions audit now measures both the local candidate fallback and the currently published preview, in mobile and desktop profiles. JSON reports are retained in the browser evidence artifact.

| Origin | Mobile | Desktop |
| --- | ---: | ---: |
| Local candidate | 98 | 100 |
| Published preview v48 | 100 | 98 |

- Candidate mobile: LCP 1.953 s, TBT 19 ms, CLS 0.0003.
- Candidate desktop: LCP 0.519 s, TBT 0 ms, CLS 0.0041 (an earlier cold run measured 0.0882).
- Preview mobile: LCP 0.907 s, TBT 35 ms, CLS 0.0003.
- Preview desktop: LCP 0.271 s, TBT 0 ms, CLS 0.0890.
- The published preview desktop layout-shift audit identified `<main>` and the late load of `/app/space-2.woff2`; its CLS is 0.089, below 0.1 but close. The candidate desktop measured 0.0041 in the latest run after an earlier cold run at 0.0882. No app font or auth internals were changed.
- These are lab runs, not field INP or independent-network measurements.

Evidence: [browser screenshots, functional JSON and Lighthouse reports](https://github.com/QMR7S/Pharmosia/actions/runs/46604893481/artifacts/15466160143).

## Deployment and safety baseline

Read-only Cloudflare verification:
- Preview Worker `pharmosia-auth-preview`: version **48**, deployment `a089df73-8c49-4949-a463-a8429382fc61`, 100% of preview traffic, source `faa56a25...`.
- Production Worker `pharmosia`: version **5**, deployment `8a440333-d573-4262-9138-52bda61d371e`.
- The live preview homepage returned HTTP 200 and retained `noindex, nofollow`.
- No Worker deployment was performed during this continuation. The newer candidate has not been published.
- No production, authentication, database, bot or Mini App changes were made. No Vercel or paid platform was introduced.

## Requirements registry

- Original registry: **1,274** rows; **465 verified (36.50%)**. The remaining rows must not be marked complete without evidence.
- Separate V2.1 register: **72** criteria; **49 verified**. It does not change the original denominator.
- The previously referenced **308-item** subset has not been located as a distinct source file in the current repository. Reconcile it to the actual register before claiming closure.

## Remaining release gates

1. Native install/update/offline/uninstall acceptance on Android Chrome, iOS Safari, iPadOS, Windows Edge, Samsung Internet and Telegram's in-app browser.
2. Independent VoiceOver, TalkBack and NVDA checks, plus 200% text scaling and physical-device navigation.
3. Independent-network performance confirmation and field Core Web Vitals/INP after an authorized rollout.
4. Owner decisions for source artwork, legal/policy text, catalog/data contract, official destination verification and production hostname/SEO/PWA identity.
5. Final review and explicit owner approval before deploying the newer candidate to preview. Production merge and deployment require separate approval.

## Continuation rule

Start from the latest branch HEAD, not from the original local commit. Keep PR #3 open as Draft, do not force-push or merge, preserve the current preview and production deployments, and generate/verify a new Git Bundle after each successful engineering batch.
