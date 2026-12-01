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
