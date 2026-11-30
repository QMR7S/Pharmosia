# Pharmosia Prism V2.2 preview

- Scope: existing public website and its credential-free offline shell.
- Owner decision: the mobile hero illustration follows the action buttons and access notice in reading order. The approved Split B side-by-side presentation starts at 768px.
- PWA: the existing manifest and install entry are preserved. The public cache rotates to `pharmosia-public-prism-v22-2` using the existing activation lifecycle, which replaces the old cache once its controlled tabs close. Private routes remain outside the precache.
- Preview target: existing `pharmosia-auth-preview` Worker and [draft PR #3](https://github.com/QMR7S/Pharmosia/pull/3).
- Rollback target before V2.2: version `a8297512-3da4-4db2-bd3c-af21e1b336d7` at 100% on the preview Worker. The rollback is independent of the branch history and does not require a Git reset or a data migration.

Local verification uses the generated-site check, asset synchronization check, the Phase One and preview asset test suites, and the public-site browser suite. The browser suite includes explicit Arabic and English hero ordering and a public cache upgrade fixture. Live verification records the deployed version, exact public asset bytes, performance, browser results and open requirements.
