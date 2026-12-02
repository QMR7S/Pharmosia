# Pharmosia Prism V2 test evidence



## Performance investigation and localization optimization — 1 December 2026

A repeat Lighthouse run on the pre-optimization candidate exposed a mobile performance regression that must not be hidden by the earlier higher score:

- [Run 46605525625](https://github.com/QMR7S/Pharmosia/actions/runs/46605525625): candidate mobile **82**, LCP 1.895 s, TBT 636 ms, CLS 0.0003; candidate desktop 100. The already-published preview v48 measured 100 mobile / 98 desktop.
- Lighthouse diagnostics on the candidate showed approximately **2,611 DOM elements**, **265 inline SVG elements**, and **1,039 bilingual locale spans**. The large duplicated text-node structure was a concrete optimization target.
- Commit `09a7f309` changes the public-page generator helper to emit one text node with `data-ar` / `data-en` attributes. The existing `public/app.js` language renderer already swaps these text nodes; no auth, database, bot or Mini App code was changed.
- Added a browser regression assertion that the hero text changes to Arabic and English correctly when the language preference changes.
- [Sync workflow 46607452912](https://github.com/QMR7S/Pharmosia/actions/runs/46607452912) regenerated the 11 public pages and the Worker fallback asset manifest. Generated commit: `cc1f112a`.
- Post-generation homepage inventory: **149,930 characters**, 255 spans, 416 localized data attributes, and zero remaining `locale-ar` / `locale-en` spans. The 265 SVGs remain unchanged.
- The first public browser check ran before generated outputs were fully synchronized. It first failed on stale public pages ([run 46607460185](https://github.com/QMR7S/Pharmosia/actions/runs/46607460185)), then on the generated component review page ([run 46607937787](https://github.com/QMR7S/Pharmosia/actions/runs/46607937787)). The sync workflow was corrected to commit both the 11 public pages, the Worker fallback manifest and `docs/PHARMOSIA_PRISM_COMPONENT_REVIEW.html`; the latest sync commit is `6e5fece8`. CI path filters now wait for the generated outputs and run the browser checks on the subsequent docs/PR update. These were generator-ordering failures, not browser assertion failures.

The first browser run after the text-node conversion exposed a related behavior dependency: FAQ, showcase and guide search were reading only visible `textContent`, while the old hidden locale spans had made both languages searchable. The public search helper now indexes the element's visible text plus all descendant `data-ar` / `data-en` values, preserving cross-language search. The existing Arabic query regression remains in place. The Worker fallback manifest was regenerated after the `public/app.js` update in commit `5dd22c9d`. The browser workflows now run after the generated assets are synchronized.

**Post-optimization validation before font preload:**

- [Public browser run 46608752649](https://github.com/QMR7S/Pharmosia/actions/runs/46608752649) passed the viewport, functional and accessibility checks, including the language-switch and cross-language search regressions.
- [Cross-browser run 46608752616](https://github.com/QMR7S/Pharmosia/actions/runs/46608752616) passed **528/528** cases in Chromium, Firefox and WebKit (**1,584/1,584 total**).
- [Auth/security run 46608752633](https://github.com/QMR7S/Pharmosia/actions/runs/46608752633) passed.
- Lighthouse candidate scores: **96 mobile / 97 desktop**. Candidate mobile LCP 1.932 s, TBT 16 ms, CLS 0.0944; desktop LCP 0.503 s, TBT 0 ms, CLS 0.1014. Published preview v48: 100 mobile / 98 desktop.
- The remaining issue is layout shift: candidate desktop CLS is slightly above 0.1. The audit identifies late loading of `/app/space-2.woff2`.

The font preload is now implemented in generator commit `c6357474`; the public pages and Worker fallback manifest were regenerated in commit `3621dbf3`.

**Current status:** DOM reduction, bilingual search preservation, the 1,584-case cross-browser matrix and the first 95+ Lighthouse pass are verified. The font-preload retest is pending; do not close the performance item until candidate CLS is below 0.1 on both mobile and desktop. No preview or production deployment was performed.

## Continuation verification — 1 December 2026

**Candidate branch:** `work/pharmosia-prism-v2`  
**PR:** [#3 — Open / Draft / Not merged](https://github.com/QMR7S/Pharmosia/pull/3)  
**Candidate code under test:** local Worker fallback from the PR branch. The candidate was not deployed to Cloudflare during this continuation.

| Check | Result | Evidence |
| --- | --- | --- |
| Public site browser and build | PASS | [GitHub Actions run 46604893481](https://github.com/QMR7S/Pharmosia/actions/runs/46603548286). Generated-site check passed; 68 viewport combinations (17 widths × 2 locales × 2 themes), 13 functional suites, and nine axe scans with zero violations. |
| Repository/auth regression | PASS | [GitHub Actions run 46604893385](https://github.com/QMR7S/Pharmosia/actions/runs/46603548343). Preview asset sync check and JavaScript syntax checks passed; Node suite: 71 passed, 0 failed. |
| Cross-browser matrix | PASS | [GitHub Actions run 46604893451](https://github.com/QMR7S/Pharmosia/actions/runs/46603548365). Chromium 528/528, Firefox 528/528, WebKit 528/528; total 1,584/1,584, no failures. Motion/hover interaction passed in all three engines. |
| Recovery bundle | PASS | [GitHub Actions run 46604893423](https://github.com/QMR7S/Pharmosia/actions/runs/46603548268). Bundle created and verified for the tested source checkpoint. |
| Read-only live preview check | PASS | Existing preview homepage returned HTTP 200 and retained `noindex, nofollow`. Current preview Worker remains v48; production remains v5. No deployment was performed. |

### Lighthouse 13.6.0 — local candidate vs current published preview

The CI audit is limited to the Performance category and retains JSON reports for both origins and profiles. Scores are lab observations, not field Core Web Vitals.

| Origin | Profile | Performance | FCP/LCP | TBT | CLS |
| --- | --- | ---: | ---: | ---: | ---: |
| Local candidate | Mobile | 98 | 1.953 s | 19 ms | 0.0003 |
| Local candidate | Desktop | 100 | 0.519 s | 0 ms | 0.0041 |
| Published preview v48 | Mobile | 100 | 0.907 s | 35 ms | 0.0003 |
| Published preview v48 | Desktop | 98 | 0.271 s | 0 ms | 0.0890 |

The desktop layout-shift audit identified the main `<main>` element and the late loading of `/app/space-2.woff2` as the cause. The observed CLS remains below 0.1 but is close to the threshold. No application font or auth internals were changed. Field INP was not measured, and the run was not an independent-network measurement.

**Evidence artifact:** [Browser screenshots, browser JSON and four Lighthouse reports](https://github.com/QMR7S/Pharmosia/actions/runs/46604893481/artifacts/15466160143).

**Deployment separation:** The currently published preview v48 was deployed from the owner-approved V3.1.1 source `faa56a25...`. The newer PR candidate remains in GitHub only. Production Worker v5 and the current preview Worker were not changed during this continuation.


Candidate tested through the existing Worker fallback at a local HTTP loopback URL. Cloudflare was inspected read-only. Raw Lighthouse, browser JSON and 14 screenshots are supplied in the standalone browser evidence package.

| Test | Observed outcome |
| --- | --- |
| Supplied prototype | 32 Chromium viewport combinations and 14 functional checks passed after switching to a working Chromium binary and local server. |
| Node repository regression | 71 passed, zero failed, cancelled or skipped. |
| Generated page/assets, JS syntax and diff | Reproducible page and Worker asset generation; syntax and diff whitespace checks passed. |
| Candidate responsive matrix | 44 combinations passed across 11 requested widths, 2 languages and 2 system themes, with no tested overflow, page exception or HTTP resource failure. Portrait mobile plus landscape tablet/desktop viewports. |
| Candidate functionality | 5 suites passed covering persistence, preferences fallback/system change, mobile dialog, keyboard and Back, anchor positioning, 9 showcase views, simulated touch swipe, journey, official routes/literal account links, FAQ filter, app link shell, install guidance, mocked prompt and offline. |
| Accessibility automation | Nine axe checks returned zero violations within the tested WCAG tags. Manual screen readers, text scaling and physical hardware remain pending. |
| PWA | Existing Preview manifest identity and public cache isolation verified. Offline app navigation used a generic offline page, and the offline public shell loaded. Native prompts, OS installation/update and real standalone launch remain pending. |
| Git diff scope | Manifest, auth/app internals, account, Learn, Studio, Control, Support, database migrations, Worker source and deployment configuration match the baseline source. |
| External account links | YouTube title matched Pharmosia. Instagram presented a login wall. Telegram endpoints returned HTTP 403 to the direct client. All four owner-supplied URLs are rendered exactly as configured. |

## Lighthouse 13.6.0

| Profile | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile simulated | 100 | 100 | 100 | 66 | 1.35 s | 0.017 | 74 ms |
| Desktop simulated | 100 | 100 | 100 | 66 | 0.37 s | 0.037 | 0 ms |

The SEO audit failed crawlability because the review candidate declares noindex. Production SEO, multilingual indexing and sharing have not been verified. Measurements came from a local lab run, with simulated throttling. Field INP is unmeasured and is distinct from lab TBT.

Initial validation detected a language button accessible-name mismatch, an unwanted scroll restoration after the modal closed, and a desktop CLS above 0.1. Updated the label, modal history/focus flow and initial language rendering. The table reflects reruns after those corrections.

The first GitHub browser run passed 44 layouts, nine axe checks and four functional suites. Its offline test observed that Chromium 141 can leave the service worker's network target online when Playwright changes the document network state. The fixture now drops loopback document and worker requests at the server during this test. The production service worker is identical to the locally validated implementation.

## RC evidence — commit `78df68e`

| Check | Result | Evidence |
| --- | --- | --- |
| Generated pages, embedded Worker assets, JS syntax and whitespace | PASS | Generator checks, `node --check` on public/Worker sources and `git diff --check`. |
| Repository and auth regression | PASS | 71 tests passed locally. [Auth security checks](https://github.com/QMR7S/Pharmosia/actions/runs/46439964286) passed. |
| Chromium viewport and functional matrix | PASS | 44 viewport combinations, seven functional groups, nine axe scans with zero reported violations. [Public site browser checks](https://github.com/QMR7S/Pharmosia/actions/runs/46439964699) passed and produced screenshots. |
| Reflow and keyboard | PASS | Reproduced and fixed page overflow using 320 CSS px and 200% simulated root font size. Verified both languages, skip link focus and navigation on a short landscape viewport. |
| PWA cache lifecycle | PASS | Synthetic prior worker remains active while a new version waits. Closing the old client activates the candidate and cleans the prior public cache. The unrelated cache remains. All 11 public pages reload offline, including slashless help with a query and FAQ fragment. App entry shows one localized offline heading. |
| PWA device guidance | PASS | Chromium profiles for Pixel 7, iPhone 13, iPad Mini and desktop. Tested selection, prompt success/failure and simulated iOS standalone indicators. |
| Native PWA migration and assistive technology | NOT TESTED | Existing OS installations, native browser prompt/launch/upgrade/uninstall, Telegram In-App Browser and physical Apple/Android, NVDA, VoiceOver and TalkBack. |
| Official social destinations | BLOCKED | All four configured link strings passed. YouTube opened and displayed Pharmosia. Cloud browser could not reach the Telegram pages. Instagram presented a login wall. |
| Live release verification | OWNER APPROVAL REQUIRED | The currently published preview is V3.1.1 on Worker v48 from `faa56a25`; the newer candidate is not deployed. Production remains on Worker v5. |

### Current Lighthouse 13.6.0 lab measurements

| Profile | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile simulated | 100 | 100 | 100 | 66 | 1.36 s | 0.017 | 0 ms |
| Desktop simulated | 100 | 100 | 100 | 66 | 0.36 s | 0.001 | 0 ms |

The review candidate declares noindex. Production indexing and field INP remain unverified. Raw lab JSON and 22 real Chromium captures are included in the RC evidence package.

## Published staging version 43 — `279ac00`

| Check | Evidence |
| --- | --- |
| HTTP and artifact bytes | 30/30 live paths returned 200 and matched their Git files. Checks covered noindex, CSP and no-store. Six paths also passed explicit referrer, permissions, MIME and frame header checks. |
| Route metadata and display | 44 live route, language and theme combinations passed. All 11 paths had one localized main heading and a distinct description in each locale. |
| Full automated source regression | 71 Node tests, 44 responsive combinations, seven functional suites and nine axe checks passed locally. [Browser CI](https://github.com/QMR7S/Pharmosia/actions/runs/46445035626) and [auth CI](https://github.com/QMR7S/Pharmosia/actions/runs/46445035521) passed on deployed source. |
| Full live Chromium suite | Version 43 passed 44 responsive combinations, seven functional groups and nine axe checks with zero findings in the tested rules. Captured 22 screenshots of the live origin in the two languages and themes. |
| Browser/profile update | Live Chromium carried the prior cache across deployment, activated the new public cache, preserved the manifest tuple and then opened Help offline. App signup fell back to the generic offline view. |
| OAuth and native device test | Supported app URLs and sign-in entry rendered. The authenticated flow, physical PWA installation and independent screen readers remain manual. |

### Staging Lighthouse, two lab passes

| Run | Mode | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial | Mobile | 94 | 100 | 100 | 66 | 0.946 s | 0 |
| Initial | Desktop | 92 | 100 | 100 | 66 | 0.301 s | 0.0006 |
| Repeat | Mobile | 89 | 100 | 100 | 66 | 0.936 s | 0 |
| Repeat | Desktop | 94 | 100 | 100 | 66 | 0.298 s | 0.0006 |

The live performance target of 95+ remains open. Lighthouse traces showed the repeat main-document network request finishing around 6.8 s mobile and 3.7 s desktop in the proxied lab. Individual page subresources followed within about 250 ms. The simulated LCP values are distinct from observed lab network timing. Verify the effect of the external network with an authorized independent run before tuning frontend assets. Field INP remains unmeasured.

## Prism V2.1

See [the V2.1 report](PHARMOSIA_V21_REPORT.md) for both live release iterations, explicit comparison with version 43, Lighthouse by profile/run, verification counts and native acceptance gaps. The V2.1 archive contains raw live geometry, screenshot, performance, HTTP and service worker lifecycle evidence.
