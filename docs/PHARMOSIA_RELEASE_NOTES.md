# Pharmosia Prism V2 review candidate

The public site now has the 11 agreed sections, a direct language and theme switch, nine interactive product examples, student/instructor journeys, installation guidance, a searchable help center and ten bilingual official routes. The public app links point to the established app, student entry and instructor entry. The chosen typefaces and icons were retained from phase one. Rights, terms and privacy pages carry the available preview guidance and require owner/legal review for production.

## Rollback

The source recovery point is `c62c63727c6dcd058c28b4cc7d48895acd37bcfb`. The review branch is stacked on phase one. If a future approved preview release must be reverted, restore Worker version `42ab144c-5884-4268-baff-c129f11cbcf5` or roll back only to the recorded preceding version after validating its assets and bindings. For an already installed candidate worker, test the rollback cache version and offline behavior on-device before rollout. Production baseline remains `09327df4-c036-4370-921e-7ee0c2830f0d`, with separate legacy install identity.

## RC at `78df68e`

- Added offline navigation for every fixed public page and bilingual offline fallback for app entry. Added accessible guidance when the native installation prompt fails.
- Balanced the hero title, constrained decorative graphics at high text scale and kept the header out of the way in short landscape. Tab selection scrolls horizontally within the tab strip.
- Expanded the browser workflow evidence to cover 200% reflow, keyboard skip, simulated device profiles and standalone state, public response headers, update lifecycle and private cache isolation.
- Code restore point for this batch is `62faf20ee9827ef1b7000a1305618e18323aa38b`. Revert the RC code commit on the review branch if needed. Keep the verified Preview Worker version until a preview deployment is approved.

### Release checklist

| Gate | State |
| --- | --- |
| Node, GitHub Actions, Chromium matrix, axe, local Lighthouse | PASS |
| Physical PWA install/update and real screen readers | NOT TESTED |
| Raw vector/transparent master, original 1024px app icon and permission-cleared screenshots | BLOCKED — source assets needed |
| Live Cloudflare Prism smoke and OAuth handoff | OWNER APPROVAL REQUIRED — preview deployment |
| Production canonical, localized indexing and sharing | OWNER APPROVAL REQUIRED — production origin and public routes |
| Production PWA migration | OWNER APPROVAL REQUIRED — preserve legacy identity or approve the migration |
| Public data contract, legal wording, merge and production deployment | OWNER APPROVAL REQUIRED |

## Published preview — version 43

- Bilingual descriptions and share metadata now reflect each official route. Added the footer exploration link and a new public-cache namespace.
- See [the live staging report](PHARMOSIA_STAGING_REPORT.md) for the active deployment, rollback IDs and updated release checklist.

## Prism V2.1 — preview version 45

- Compact fixed-order bilingual controls, anchored grouped navigation with pinned app action, custom glass selection, nine purpose-built showcase examples, visual registration status, differentiated role and trust sections, connected journey, installation, help and grouped footer.
- Source `3da6345cd0973aec2e3bf9a1107f325208f96726`. Release and rollback information is in [the V2.1 report](PHARMOSIA_V21_REPORT.md).
