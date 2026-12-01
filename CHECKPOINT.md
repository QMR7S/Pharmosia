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
