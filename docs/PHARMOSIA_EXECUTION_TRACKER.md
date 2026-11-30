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
