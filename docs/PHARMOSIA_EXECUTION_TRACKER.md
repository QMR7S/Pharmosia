# Pharmosia Prism execution tracker

## Phase 00 — recovered baseline

- Original repository: QMR7S/Pharmosia. Public-site base: `c62c63727c6dcd058c28b4cc7d48895acd37bcfb` (PR #2), descendant of auth branch PR #1. Public production repository main: `7d4d5d14ffd0ecd32dd441aaf72efcdca16c06d2`.
- GET / returned 200 on both Workers. Preview HTML response matched the phase-one file byte-for-byte. Preview Worker `42ab144c-5884-4268-baff-c129f11cbcf5`, production Worker `09327df4-c036-4370-921e-7ee0c2830f0d`. Cloudflare listed two separate Workers and no Workers custom domains. Preview app identity /app/, production legacy identity / (implicit).
- The seven handoff files were extracted. The two prototype HTML files are identical by SHA-256. The prototype is standalone and embeds a cropped reference logo. Its supplied QA is static.
- Full 49-section specification recovered from the shared thread and committed before implementation. Local restore tag `prism-v2-baseline`.
- Phase-one already provides licensed local fonts, official brand assets, PWA and Google entry links. The existing catalog is session-gated. The release candidate targets the preview lineage. Production remains a separate release decision because its installed manifest identity differs.

## Phases 01–05 — integrated public-site candidate

- Reused phase-one fonts, bitmap brand master and icons; added a 1200×630 share derivative, Prism tokens, adaptive glass, device illustrations and differentiated academic, student and instructor sections.
- Built shared bilingual public templates, direct language and theme controls, accessible mobile navigation, nine demo tabs, six-step journeys, installation guidance, full help and official info pages. Social configuration distinguishes the channel from contact.
- Isolated offline public cache; Preview manifest and private source preserved. Maintained the existing account paths and used a gated catalog explanation.

## Phases 06–08 — verification and review

- Chromium, axe, Node regression and Lighthouse completed in the local Worker harness. Recorded the findings and fixes in `PHARMOSIA_TEST_EVIDENCE.md`. The review candidate is held in draft PR #3.
- No deployment or D1 write. Remaining approvals and device tests are in `PHARMOSIA_NEXT_STEPS.md`. GitHub branch history contains the recoverable checkpoint, implementation and verification edits.

## RC continuation — 30 November 2026

- Resumed at verified remote `62faf20ee9827ef1b7000a1305618e18323aa38b`, with PR #3 open as a mergeable draft against `work/pharmosia-phase-1`. The prior local checkout matched that remote tree. The remote commit and local tag `prism-v2-rc-baseline-62faf20` are recovery points.
- Read back both Cloudflare deployments. The live preview serves Phase 1. The Prism candidate is in GitHub at `78df68e1dc58d2dc9adf1fe8b70b9cdb05ccf187`. The two Workers and PWA identities are documented in `PHARMOSIA_PUBLIC_WEBSITE_STATUS.md`.
- Refined headline wrapping and short landscape navigation. Isolated tab scrolling from page scrolling. Fixed horizontal page overflow at 320 CSS px with simulated 200% text scaling in both languages. Made the install prompt failure actionable and localized offline fallback content.
- Cached all 11 fixed public pages without credentials. Tested normal activation with a synthetic prior worker, public route fallback and private cache isolation. The real installed-app migration and native device checks remain release gates.
- Recaptured browser evidence and reran Node, browser, axe and Lighthouse. GitHub Actions completed successfully for the public browser and auth regression checks. See `PHARMOSIA_TEST_EVIDENCE.md`.

## Published staging candidate

- The owner approved deployment to `pharmosia-auth-preview`. Starting version 41 was recorded before activating the initial Prism release. The refined version 43 was activated after local regression and strict binding comparison. The [staging report](PHARMOSIA_STAGING_REPORT.md) records both restores, evidence, findings and production gates.
- Improved localized page descriptions and share metadata, added the missing footer exploration link and exercised the cache update on the live origin.
- Preserved and classified all 1,274 requirements in the matrix. Verified totals require a cited observation, while material, manual, policy and out-of-scope dependencies remain visible.

## V2.1 refinement

- Reproduced mobile header displacement and delayed product art in deployed version 43. Preserved the current public build, routes and approved artwork.
- Published version 44, then version 45 after a live review of navigation action visibility and the showcase tab overflow treatment.
- Established an attributed checklist, addendum and separate V2.1 registry. [Release, test and rollback evidence](PHARMOSIA_V21_REPORT.md) and [owner decisions](PHARMOSIA_V21_OWNER_DECISIONS.md) record the handoff.
