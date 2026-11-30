# Pharmosia Prism V2 staging release candidate

Date 30 November 2026, Asia/Baghdad.

| Item | Verified value |
| --- | --- |
| Public staging | [Existing auth-preview Worker](https://pharmosia-auth-preview.mahmoudqmr7s.workers.dev/) |
| Code deployed | [279ac00980dfeb0a64885262e7d402d42220ec3a](https://github.com/QMR7S/Pharmosia/commit/279ac00980dfeb0a64885262e7d402d42220ec3a) |
| Review branch and target | `work/pharmosia-prism-v2` → `work/pharmosia-phase-1` |
| Review | [Draft PR #3](https://github.com/QMR7S/Pharmosia/pull/3) |
| Active staging version | `471a4c2a-83c2-4047-8d9f-f544d6de1a36`, version 43 |
| Active staging deployment | `8ed04378-1826-44e9-a329-f8d9d61f6bea` |
| Last staging restore | Prism V2 `f601231d-ce12-416b-a220-9735f30399e8`, version 42 |
| Original staging restore | Phase 1 `42ab144c-5884-4268-baff-c129f11cbcf5`, version 41 |
| Production version | `09327df4-c036-4370-921e-7ee0c2830f0d` |

## Findings and changes

- The Git-triggered build belongs to the production-linked Worker. Cloudflare's configured `wrangler preview` requires a `previews` block. The existing `pharmosia-auth-preview` Worker has no Git-triggered build configuration of its own.
- Verified the intended preview config through Wrangler 4.169.1 dry-run. The final bundle is 1229.28 KiB or 569.06 KiB gzip. Deployed to the existing preview Worker through version upload and activation. Replaced only the generated asset module in its live source. The other 30 modules, 19 bindings, compatibility date, usage model and handler inventory matched their previous values. Version readback verified strict inheritance before serving traffic. The R2 binding inventory is empty in this preview Worker.
- The first deployment brought the verified public candidate online. The follow-up refinement gave each official route its own bilingual description, synchronized document titles and share tags with the current language, added the explore link to the footer and rotated the public cache. Source and tests are committed to the original branch.
- Manual browser review covered navigation, hero, showcase, disciplines, student and instructor experiences, journey, trust, install card, help and footer. Verified activation-code and instructor panels, Arabic RTL, dark and light and the code-help deep link. The product interfaces are labeled illustrations.

## Evidence and limits

| Surface | Result |
| --- | --- |
| HTTPS response and artifact fidelity | 30 live responses matched repository bytes. All 30 returned 200 with `noindex`, frame restrictions and `no-store`. Include the public pages, stylesheet, scripts, fonts, icons, manifest and three application entry URLs. |
| Local build and regression | Dry run passed, as did regenerated source checks and 71 Node tests. See [browser CI](https://github.com/QMR7S/Pharmosia/actions/runs/46445035626) and [auth CI](https://github.com/QMR7S/Pharmosia/actions/runs/46445035521). |
| Staging PWA update | An existing Chromium browser profile recorded cache `pharmosia-public-prism-v2-2` before version 43 and confirmed `pharmosia-public-prism-v2-3` as its only public cache after restart. The manifest tuple stayed `/app/`, `/app/`, `/`. Help opened offline and the signup path served a generic offline page. |
| Phase 1 replay | The exact Phase 1 and current public sources were served in an isolated Chromium fixture. The candidate waited for the prior client and maintained the same manifest identity. One transition sample still showed the former cache, so native migration remains open. |
| Access and privacy | App entry and role links loaded. The existing app showed its sign-in control. Auth CI covers the mocked flow. Live OAuth completion and authenticated role journeys remain manual because initiating OAuth writes a D1 attempt and completing login requires an approved test account. |
| Official profiles | The configured channel and support handles are distinct. YouTube displayed the official channel during the review. Telegram was unavailable in the cloud browser and Instagram redirected to login. |
| Branding | Current bitmap logo, app icons and OG image render. The repository SVG wraps a raster image. Original vector/transparent logo, 1024px icon and approved screenshots need source material. |
| Device acceptance | Chromium includes fixture and device emulation. iPhone/iPad Safari, Samsung Internet, Telegram In-App Browser, OS install/reinstall, NVDA, TalkBack and VoiceOver remain manual. |
| Production SEO | Staging sends noindex. Canonical origin, localized indexable URLs, production sitemap and external OG/share validation require approved public routes. Field INP needs real-user samples. |
| Legal and catalog | Bilingual draft legal pages and the protected catalog entry are present. Final legal approval and an authorized public catalog data contract are separate gates. |

The audit preserved **1,274** original rows and classified each one. Evidence-backed verification rose from **167 (13.11%)** to **453 (35.56%)**. See the [matrix](PHARMOSIA_REQUIREMENTS_MATRIX.json) for per-row evidence and dependencies. Status counts include 293 manual, 47 owner approval, 4 blocked and 1 measured performance target failure. Structural and future-roadmap rows remain in the denominator for a like-for-like comparison.

## Rollback

Confirm the active staging version is still version 43. On a staging smoke regression, activate version 42 on `pharmosia-auth-preview` and repeat the public entry, manifest and asset checks. Use version 41 if the first Prism release itself must be reverted. Existing browsers should close all app windows and reopen to allow normal service worker activation. D1 rows are outside Worker version rollbacks.

## Production release gates

Review the published staging candidate and approve the visual baseline. Complete the native device and assistive technology matrix in `PHARMOSIA_NEXT_STEPS.md`. Freeze legal copy, public origin, locales and sharing metadata. Prepare a production-specific deployment that preserves the legacy implicit `/` PWA identity. Run both CI workflows and the staging smoke checklist with the final build. Merge, production deployment and any change to the production Git integration each require authorization. Capture the active production version immediately before an approved release and use it as its rollback point.
