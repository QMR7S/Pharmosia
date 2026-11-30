# Pharmosia Prism execution tracker

## Phase 00 — recovered baseline

- Original repository: QMR7S/Pharmosia. Public-site base: `c62c63727c6dcd058c28b4cc7d48895acd37bcfb` (PR #2), descendant of auth branch PR #1. Public production repository main: `7d4d5d14ffd0ecd32dd441aaf72efcdca16c06d2`.
- GET / returned 200 on both Workers. Preview HTML response matched the phase-one file byte-for-byte. Preview Worker `42ab144c-5884-4268-baff-c129f11cbcf5`, production Worker `09327df4-c036-4370-921e-7ee0c2830f0d`. Cloudflare listed two separate Workers and no Workers custom domains. Preview app identity /app/, production legacy identity / (implicit).
- The seven handoff files were extracted. The two prototype HTML files are identical by SHA-256. The prototype is standalone and embeds a cropped reference logo. Its supplied QA is static.
- Full 49-section specification recovered from the shared thread and committed before implementation. Local restore tag `prism-v2-baseline`.
- Phase-one already provides licensed local fonts, official brand assets, PWA and Google entry links. The existing catalog is session-gated. The release candidate targets the preview lineage. Production remains a separate release decision because its installed manifest identity differs.
