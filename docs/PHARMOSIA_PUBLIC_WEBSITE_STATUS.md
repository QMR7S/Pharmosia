# Pharmosia public website status

## Current read-only state — 1 December 2026

| Surface | Confirmed state |
| --- | --- |
| Preview Worker | `pharmosia-auth-preview`, version **48**, deployment `a089df73-8c49-4949-a463-a8429382fc61`, serving 100% of preview traffic. The deployed source is the owner-approved V3.1.1 commit `faa56a25a331aa3e6696e569133bb9fe5422d2dd`. Manifest identity remains `/app/`, start `/app/`, scope `/`. |
| Production Worker | `pharmosia`, version **5**, deployment `8a440333-d573-4262-9138-52bda61d371e`. Production remains separate and unchanged. Preserve its legacy manifest identity at `/`. |
| PR candidate | [PR #3](https://github.com/QMR7S/Pharmosia/pull/3), branch `work/pharmosia-prism-v2`, Open / Draft / Not merged. The newer candidate and its CI evidence are in GitHub; they have not been deployed to either Worker. See `PHARMOSIA_PRISM_V331_RECOVERY_CHECKPOINT.md` for the latest branch HEAD. |
| Live preview check | Read-only homepage fetch returned HTTP 200 and retained `noindex, nofollow`. The current preview was inspected; no Worker was changed. |
| Release separation | No merge, preview deployment, production deployment, D1/R2 change, auth change or Mini App change was performed during this continuation. |

The current candidate has passed its 1,584-case Chromium/Firefox/WebKit matrix, 71 Node tests, the public browser/axe suite and the new Lighthouse CI audit. The performance scores and exact evidence links are recorded in `PHARMOSIA_TEST_EVIDENCE.md`.

**Important:** preview version 48 is the already-published V3.1.1 build from `faa56a25`; it is not the newer GitHub candidate. A later preview deployment requires explicit owner approval. Production release and PR merge remain separate approvals.

| Surface | Confirmed baseline |
| --- | --- |
| Production Worker | `pharmosia` on `pharmosia.mahmoudqmr7s.workers.dev`, version `09327df4-c036-4370-921e-7ee0c2830f0d`. Legacy static manifest starts at `/` with implicit identity. |
| Auth preview Worker | `pharmosia-auth-preview.mahmoudqmr7s.workers.dev`, version `42ab144c-5884-4268-baff-c129f11cbcf5`. Live home matched phase-one head. Manifest ID and entry `/app/`, scope `/`. |
| Candidate | `78df68e` on `work/pharmosia-prism-v2`, based on `c62c637` from PR #2. PR #1 is its auth ancestor. Candidate assets work through the preview fallback with the current CSP. [PR #3](https://github.com/QMR7S/Pharmosia/pull/3) is the draft review venue. |
| Catalog | Existing Learn API and UI require a session. Site presents a sign-in entry and a labeled explanation when public data is unavailable. No catalogue endpoint or anonymous projection was introduced. |
| Brand | Verified PNG 64, 180, 192 and 512px icons and 512px maskable icon. The 1536×864 WebP brand graphic and 1200×630 social art are bitmap assets. `brand.svg` wraps a 120px raster image. A true vector or transparent master, original 1024px icon and real product captures await sources. |
| Links | All four explicitly approved destinations are centralized. YouTube displayed Pharmosia in the browser. Instagram required login. Telegram pages could not be reached in the cloud browser. |

Production HTML and its manifest are served from a different Worker. Do not promote the whole preview branch to production. Review proposed production entry, registration messaging, canonical domain and PWA manifest identity first.

On 30 November both Worker versions were confirmed current at 100%. Preview version has D1 and no R2 binding. The production Worker reported no application bindings. No custom Worker domains were listed for either. The current preview homepage lacks crawler exclusion signals, which the candidate supplies via HTTP header and HTML.

After owner-approved staging deployment, version 43 serves Prism with the existing preview manifest identity and noindex. The version and rollback identifiers are in [the staging report](PHARMOSIA_STAGING_REPORT.md). The preceding paragraphs record the predeployment baseline.

## Prism V2.1

[The V2.1 report](PHARMOSIA_V21_REPORT.md) records the current live preview version 45, before/after review, the tested scope and remaining release gates. Earlier sections preserve the V2 baseline.
