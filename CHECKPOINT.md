# Pharmosia Prism Extended engineering checkpoint

## Batch 1 — Project Inspection & Recovery

- Target: QMR7S/Pharmosia, work/pharmosia-prism-v2, PR #3 (open Draft), cloud preview workers only.
- Verified remote HEAD: bb5f21a2134c08e956934f5d3712b4f89432f92c; verified source tree: 3af328acc110826cffe43e8d8ad43417f94c35e2.
- Recovered historical 6a3c2fd0838319cc254d1269fd62cc081e3b4800 in a separate recovery ref. Its verified incremental bundle and prerequisites are recorded in the read-only checkpoint. The latest candidate already carries defensive preference validation, optical pointer interactions and the Lucide geometry under assets/lucide. The historical commit does not need replay.
- The checkout was materialized from a verified GitHub recovery artifact plus blob-verified updates. Its index hash matches the remote tree, and the independently reconstructed commit hashes to the approved remote HEAD.
- Baseline verification: public generator check, Worker asset sync check and 71 repository tests passed. No Extended QA results are carried forward from earlier revisions.
- Cloudflare reported two existing D1 databases, Access not enabled and Billing Read unavailable via the connection. Those checks were read-only. Creating preview resources and live owner testing require verified free entitlement and Access configuration.
- Rollback: this batch adds only this record. The previously deployed public preview remains v48. Next: integrate the approved Prism assets and optical surfaces without changing app brand files.

## Batch 2 — Prism Design System

- Integrated the 36 approved Stage 25–27 icon variants and Obsidian/Pearl tokens. The existing logo assets and app styles retain their original paths.
- Replaced the site's top-level modal navigation with an in-flow disclosure. Preserved localized controls, compact desktop navigation, Escape, Back, anchor focus and reduced motion.
- Generator, Worker fallback asset sync, JavaScript syntax and git diff checks passed. Local Chromium launch was blocked by the missing executable behind /usr/bin/chromium. Browser assertions must be verified before release.
- Rollback: revert this batch and regenerate the Worker asset snapshot. Next: verify install destinations and implement native/inline installation behavior.

## Batch 3 — Official Website

- Preserved the deployed app destination /app/ and the real /install/ fallback. The native browser event now uses the in-flow device guide and an indeterminate Liquid Progress state only while waiting for the actual browser choice.
- Kept the manifest id, start_url and scope as well as root service-worker registration. Only new public assets joined the offline allowlist and the cache revision changed.
- Generator, Worker packaging, JavaScript syntax and diff checks passed. Native device installation and browser interaction results are pending.
- Rollback: restore the preceding public asset revision without changing the app manifest. Next: add published-content projection and prepare private legal review materials.

## Batch 4 — Content & Legal Engine

- Added safe bilingual rendering and filtering of actually published CMS entries. Optional empty content stays hidden. Added deep links, real block rendering and the footer Studio destination, which appears only when the protected backend advertises readiness.
- The existing public HTML and help remain usable during backend unavailability. No feature or legal records are seeded. Existing informational legal pages remain available.
- Generator, Worker fallback asset sync, JavaScript syntax and diff checks passed. The private bilingual legal draft needs owner and data-flow review, and live feature/official link evidence is pending.
- Rollback: revert public content assets and generator, keeping existing legal routes. Next: isolated schema, authenticated admin API, and atomic publication operations.

## Batch 5 — Secure CMS Backend

- Added an isolated D1 schema, immutable revisions/publications/audit, guarded atomic draft and publication changes, UTC selection and expiry, bounded PNG media, public media projection, and paginated backup reads.
- The admin Worker checks explicitly configured Cloudflare Access JWT signatures, audience and owner on every request. Critical operations additionally require a short-lived token issued for a separate, MFA-protected Access application. All unsafe requests require the exact admin Origin. The public Service Binding runs a separate read-only entrypoint.
- Four local tests passed against real SQLite and signed RSA test tokens. They cover draft isolation, concurrent edits, scheduling/expiry, recovery, media privacy, hardening, and permissions. Hosted Cloudflare Access and D1 remain unverified.
- Rollback: restore the previous preview Worker version and retain the new CMS database as an isolated resource if provisioned. Migration does not reference platform tables. Next: connect the protected Admin Studio to the API.

## Batch 6 — Admin Studio Pro

- Added the protected bilingual Studio with real API-backed content panels, block editor, private theme/language/viewport preview, autosave, reorder controls, audit, scheduling, media and destination settings.
- Built Studio assets into an isolated output directory. Added paginated backup export with consistency checking and restoration only into a new local database. A test verifies restoration, pointer preservation and foreign-key rejection on corrupted snapshots.
- Five SQLite/RSA tests, Studio asset packaging, JavaScript syntax and diff checks passed. Browser and real Access login checks remain pending.
- Rollback: restore the preceding Studio Worker release, retaining D1 and immutable history. Next: connect the public preview and execute the acceptance ledger.

## Batch 7 — Integration and Final QA

- Connected the public preview through an exact, preview-only, credential-free Service Binding. Prepared the paired Worker config, legal version history, announcement placement, link controls, content filters, and distinct device guidance.
- 78 Node tests passed, including seven isolated CMS and public-binding tests. Eleven generated routes, 36 imported icon variants, unchanged PWA identity, unchanged protected app/database paths and an estimated 170595 gzip-byte initial asset set were checked. Engineering evidence is recorded in docs/PHARMOSIA_PRISM_EXTENDED_QA.csv.
- Chromium, Firefox and WebKit could not launch locally because the executables are missing. Hosted Access/MFA, physical install, independent links, approved legal text and final owner review need evidence. The owner-facing D1/Worker setup is blocked until free entitlement and Access activation can be verified.
- Rollback: preserve preview v48, leave the production Worker untouched, and use the reversible steps in docs/PHARMOSIA_PRISM_EXTENDED_HANDOFF.md. Next: verify remote branch/PR and CI, then verify Access and free entitlement before creating and connecting the isolated CMS preview.

### Batch 7 verification follow-up

The first hosted browser runners started successfully and stopped at a 404 for the public CMS request. Their local HTTP fixture omitted PUBLIC_ORIGIN, while the actual preview config defines it. The fixture now binds its exact loopback origin. A local HTTP test returned 200 with the empty published projection, preserving the origin check. Browser CI must rerun on this revision.

The second Chromium pass reached the inline navigation checks and exposed a stale sticky-header offset when closing an expanded menu before following an anchor. The menu now recalculates the offset synchronously before scrolling and updating the navigation state. Added a protected Studio browser test using actual CMS routes, SQLite and locally signed test identities. HTTP verification confirmed guest/ordinary denial and owner page/asset availability. The rendered browser scenarios must rerun.

Chromium and Firefox each passed 528 route cases. The separate public browser suite passed 68 viewport checks and nine axe scans before the Studio check exposed an ambiguous label for selects. Studio labels now explicitly reference their controls, so option text is separate from the control label. Browser CI must rerun the Studio scenario. Cloudflare provisioning remains gated on Access activation and verified free entitlement.


## Final QA verification and Cloudflare preflight — 1 December 2026

- Verified remote branch HEAD: `1f04e42f6c9235cdfb8309e98a0d385ca8532d42`. PR #3 remains Open / Draft / Not merged. No other branch was changed.
- Auth/repository CI run [46702335337](https://github.com/QMR7S/Pharmosia/actions/runs/46702335337): **78/78 Node tests passed**, zero failures, including CMS SQLite/RSA authorization, public Service Binding, backup/restore and regression coverage.
- Public browser CI run [46702335586](https://github.com/QMR7S/Pharmosia/actions/runs/46702335586): **68 viewport checks**, **15 functional suites**, and **9 axe WCAG 2.2 AA scans with zero violations**. It includes the protected Studio browser fixture with guest/ordinary denial, desktop editing, keyboard reorder, mobile/touch navigation and a second browser context reading persisted SQLite data.
- Cross-browser matrix run [46702336035](https://github.com/QMR7S/Pharmosia/actions/runs/46702336035): Chromium **528/528**, Firefox **528/528**, WebKit **528/528** — **1,584/1,584** total. Matrix: 11 public routes × 12 widths × 2 locales × 2 color schemes per engine. Interaction checks also passed for keyboard, pointer/touch cancellation, pen blur cleanup, 200% text resizing, short landscape, reduced motion, invalid stored preferences and denied storage.
- Lighthouse 13.6 lab evidence from run 46702335586: candidate mobile Performance **94** (LCP 2.255 s, TBT 31.5 ms, CLS 0.09434), candidate desktop **100** (LCP 0.514 s, TBT 0 ms, CLS 0); existing preview mobile **100**, desktop **98**. Field INP was not measured.
- Recovery bundle run [46702335837](https://github.com/QMR7S/Pharmosia/actions/runs/46702335837) created artifact [15517093961](https://github.com/QMR7S/Pharmosia/actions/runs/46702335837/artifacts/15517093961), SHA-256 `7f853e09e16b6294a3e7dfb4eef483761bf7c78dfda97672a8bb1a21499bfc2d`.
- The 53-row acceptance ledger is reconciled in `docs/PHARMOSIA_PRISM_EXTENDED_QA.csv`. Status counts: PARTIAL=23, PASS_CI=9, BLOCKED=3, PASS_LOCAL=18. CI results are distinguished from local-only and still-blocked hosted/manual checks.
- Cloudflare was rechecked read-only. Account-level `enforce_twofactor` is false; Access API reports `access.api.error.not_enabled`; the entitlements response is empty; Billing Read is not granted to this connection. The account currently lists two D1 databases (`pharmosia-auth-test` and `pharmosia-core`). Cloudflare's published Workers Free D1 quota is up to 10 databases and 5 GB total storage, but the account's current plan/entitlement could not be confirmed without Billing Read. No CMS D1 database, CMS Worker, Access app or policy was created.
- Existing `pharmosia-auth-preview` remains Worker version **48**, 100% traffic, deployed from `faa56a25...`; its existing D1 binding and auth secrets were not changed. The new public candidate and CMS Worker have not been deployed. Production remains unchanged.
- Remaining release gates: enable Cloudflare Access and require MFA; enforce account MFA; grant Billing Read or provide verified free-plan evidence; provision the isolated CMS D1/Worker and Access applications; run hosted owner/guest/ordinary/critical-step-up tests; verify physical installation, screen readers, independent social destinations, field performance, legal approval, live bot/Mini App and owner acceptance.
- Next action: after Access/MFA and free-plan verification are available, create only the isolated CMS preview resources, configure owner allowlisting and critical MFA, deploy the CMS Worker, verify hosted denial/noindex/no-store and persistence, then update the public preview through the approved preview config. Do not touch production or existing user data.
## Stage 27 continuation

- Studio preserves UTC scheduling inputs across editor rerenders, serializes draft saves and supports cancelling a pending publication while preserving the active revision. Cancellation is recorded in the existing journal and follows the existing legal-content approval boundary.
- The public content center displays release platforms and announcement categories, and wraps long Arabic and English content at narrow widths. The browser fixture exercises the Studio and public Worker on separate origins against the same SQLite database.
- The public offline cache version advanced to refresh the revised content assets. Cloudflare reported Access disabled and Billing Read unavailable. The verified public Worker deployment remains version 48.

## Secure owner preview integration

- Recovery captures Stage 27 `c37d345`, the 20-commit owner branch through `886718a` and original recovery `6a3c2fd`. The two branches stay independently addressable.
- The configured CMS preview uses an isolated owner password, TOTP, session rotation, sensitive-action verification and one-time authenticator recovery. Public content cannot advertise the administration URL.
- Setup, private enrollment, Cloudflare account limits and `pharmosia.com` activation requirements are in [OWNER_AUTH_PREVIEW.md](docs/OWNER_AUTH_PREVIEW.md).

## Pages preview activation preparation

- The official hostname is `pharmosia.pages.dev`. The current Git-integrated Pages build tracks `main` for production and publishes the working branch as a separate preview.
- The Pages Function accepts the narrow preview hostname and path allowlist and reuses the Stage 27 public projection. The admin service binding is configured only after hosted owner acceptance. Without it, the preview returns the existing empty, private-cache-disabled fallback.
- The owner handoff describes native Termux provisioning and preview-only binding, tests and CPU gates.

## Stage 27 design-lock review

- Located the approved source and its identical packaged Smoked Glass page. Verified the 82-entry checksum manifest and compared the material studies and Stage 27 separately.
- Added the approved shell as a Pages review route, imported the approved logo and type assets, and connected the existing preview app, native installation guidance and published-content modules.
- The 320 px reflow adjustment is limited to the navigation, social handles and mock dashboard labels. The established site root and secure CMS remain available during the visual review.
- Review boundaries and the root switchover decision are documented in [the design-lock review](docs/PHARMOSIA_DESIGN_LOCK_REVIEW.md).
