# Pharmosia Prism V2.1 release candidate

30 November 2026, Asia/Baghdad.

| Release item | Value |
| --- | --- |
| Existing preview | [Pharmosia staging](https://pharmosia-auth-preview.mahmoudqmr7s.workers.dev/) |
| Active Worker version | 45, `a8297512-3da4-4db2-bd3c-af21e1b336d7` |
| Deployment | `e10cf618-7ec3-47f4-8e38-de98c0917b06` |
| Deployed source | `3da6345cd0973aec2e3bf9a1107f325208f96726` |
| Review branch | `work/pharmosia-prism-v2` |
| Review | [Draft PR #3](https://github.com/QMR7S/Pharmosia/pull/3) |
| Previous safe preview | Version 44, `8ef98c0f-3a1a-4125-8839-c2baed98dab2` |
| Original V2 staging baseline | Version 43, `471a4c2a-83c2-4047-8d9f-f544d6de1a36` |

## Before and after

The evidence archive has one pair per section at 390px and 1440px in Arabic dark, plus the opening navigation menu. Additional full-page and interaction captures cover Arabic and English in both appearances. The Before files show Worker 43 and the comparison After files show Worker 45.

| Surface | Observed issue | Published change |
| --- | --- | --- |
| Navigation | At 390px the switch moved the menu trigger from x=321 to x=25 | Fixed visual control order. Final x=323 in both languages. Toolbar height 56px. The menu is anchored below the bar and keeps the open-app action visible above the lower boundary while its items scroll. |
| Hero | English product art began at about y=611px | Product art begins at about y=315px. The product frame has a learning dashboard and lecture insert, with the CTA grid and registration notice below. |
| Showcase | Repeated list-card treatment and abrupt tab overflow | Nine purpose-built canvases, icon-led tabs with overflow hints, visible next/previous paging, swipe and keyboard handling. |
| Academic | Flat text presentation | Asymmetric discipline tiles, catalog status and protected application entry. |
| Students | Reused illustration | A mint-highlighted study path and icon-led entry and activation help. |
| Instructors | Reused illustration | Violet and gold studio workflow, application and review guidance. |
| Journey | Disconnected and repeated step cards | Two segmented journeys with six linked steps and contextual icons. |
| Trust | Text-only trust blocks | Shield, key and rights cues with privacy, rights and support actions. |
| Install | Native unstyled select | Glass device picker and instructions for six contexts, with offline and dismissed-prompt messages. |
| Help | Default disclosure marker | Icon-led native disclosure with animated chevrons, category picker and illustrated search field. |
| Footer | Long ungrouped links | Platform, support, legal and community hierarchy with compact official social rows. |

The shared design guide is [the local component review](PHARMOSIA_PRISM_COMPONENT_REVIEW.html). Its file is under `docs/`, outside Worker public assets. The four official social targets remain in the central link configuration.

## Quality and evidence

| Check | Result |
| --- | --- |
| Repository regression | 71/71 Node tests including auth and protected boundaries. [Browser CI](https://github.com/QMR7S/Pharmosia/actions/runs/46454981592) and [auth CI](https://github.com/QMR7S/Pharmosia/actions/runs/46454981531) passed on deployed source. |
| Chromium | 48 width/locale/theme cases, eight functional groups and nine axe scans passed locally and on the published version. Includes 320px at 200% text scale, short landscape, pinned menu action, active-tab visibility, CDP swipe, pointer pressed style and FAQ state retention. A separate live browser check confirmed backdrop dismissal, restored focus and the mocked install dismissal notice. |
| Live language and themes | 44 runs across 11 routes and four combinations. Tested visible geometry in both languages at 390px. |
| HTTP and security | 30/30 live public paths, assets and app entries matched Git bytes. Existing manifest and private sources match V2. CSP, referrer, permissions, frame protection and noindex remained in place. |
| PWA | Live preview manifest is `/app/`, start `/app/`, scope `/`. Exact Phase 1 files migrated to V2.1 in a loopback Chromium replay. The old client held the update until closing, the old public cache was removed and a local test preference survived. Browser offline coverage includes all 11 public pages and the generic app fallback. |
| Commit and build | Final Wrangler dry run passed. The deployed worker retained 30 byte-for-byte modules and 19 identical bindings, including existing secrets inventory and D1 configuration. |

Physical Android, iOS/iPadOS, Samsung Internet, Edge, system-installed app upgrades and independent screen readers remain manual. Browser Back was tested in Chromium. Native device Back gestures are pending. The current navigation opens with a transition and closes immediately through native dialog dismissal. Public catalog loading and error states remain tied to approval of the data contract. Telegram and Instagram destination verification remains separate from the checked literal hrefs.

## Live performance

| Target and profile | V2 version 43 | V2.1 version 44 | V2.1 version 45 |
| --- | --- | --- | --- |
| Mobile Lighthouse | 94, 89 | 96, 96 | 97, 93 |
| Desktop Lighthouse | 92, 94 | 95, 95 | 97, 94 |
| Accessibility / Best practices | 100 / 100 | 100 / 100 | 100 / 100 |
| Preview SEO | 66 | 66 | 66 |

Final LCP was 0.919–0.951 s for mobile and 0.301–0.316 s for desktop. Final CLS was 0 mobile and 0.0008 desktop. These lab results do not measure field INP. The live Performance 95+ goal still fails in the second run for each profile. The slower final trials show a longer main-document network phase, which the proxied client cannot separate into public edge and proxy processing. Curl measured most of TTFB before completion of TLS rather than after the handshake. Retain the two full runs and confirm origin performance from an independent network before accepting the production target.

## Verification and release gates

- Original registry retains **1,274** rows. Evidence-backed coverage increased from **453** to **465 (36.50%)**.
- The [additive V2.1 registry](PHARMOSIA_V21_REQUIREMENTS.json) has **72** acceptance criteria and **49 verified**. It contributes no rows to the original denominator.
- [Owner decisions](PHARMOSIA_V21_OWNER_DECISIONS.md) include legal and catalog drafts, the QA OAuth plan, official source artwork, native tests, production identity and origin. The OAuth UI entry is covered. Actual login needs explicit QA authorization.
- The existing production-linked Git preview command is a separate integration. The deployment here used direct version upload on the authorized preview Worker with strict inheritance. Production remains version `09327df4-c036-4370-921e-7ee0c2830f0d`.

## Rollback and production plan

For an operational regression confirm which preview version is active, then reactivate version 44 on `pharmosia-auth-preview`. Use version 43 if the V2.1 visual changes as a whole need to be reverted. Repeat the manifest, public assets, menu and offline checks. Allow old browser windows to close for normal Service Worker activation.

Before an approved production launch, complete native device and assistive checks, accept the visuals, review published policies, select production canonical and locale URLs, keep the legacy production PWA identity `/`, and confirm the performance target from an independent network. Record the current production version and obtain separate approval to merge and deploy.
