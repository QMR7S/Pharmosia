# Control V0.6 acceptance — current evidence and gated runbook

## Baseline
V0.6.6 deployed to isolated Preview only. CI 33/33. D1 0016, integrity ok, zero FK errors. Real owner and pending application retained. No real codes or policy changes. Production unchanged.

## Tested in CI (synthetic identities, actual SQLite migrations)
- Resolve principal from hashed test session and DB roles via Worker fetch; deny ambiguous cookies, anonymous access, wrong host, cross-origin mutation, missing/revoked MFA.
- Applicant isolation and revision-safe review; approval is not licensing; instructor cannot enter Studio until licensed.
- Owner issues account-bound synthetic instructor code; wrong account denied, correct account redeemed, Studio usable, revocation blocks Studio; no code/hash leaked in listing.
- Student and support cannot enter Control, support is disabled, logout invalidates synthetic session.
- Policy and renewal tests cover bounded limits, stale version, atomic guards, lifetime, existing term preservation, owner MFA.
- Exact generated static fallback bytes and no-store private assets, configuration assertions.

## Actual Preview read-only evidence
- Health returns exact 0.6.6 and configured authentication, Control/Account page extraction, anonymous Control access/policy/application HTTP 401.
- Live version and bindings compared; no changes/extra bindings; owner binding present, registration/bootstrap closed, staff/support remain disabled.
- No authenticated browser interaction in this run.

## Required controlled acceptance (not executed)
Prerequisite: explicit owner authorization of two distinct test Gmail addresses (instructor, student). No passwords, OTP, recovery codes, OAuth secrets or cookie values requested. Add only approved identities to a narrowly scoped Preview allowlist and OAuth test-user list; do not enable public registration. Preserve owner email/subject binding and existing pending owner application. Verify no test roles granted automatically by login.
1. Owner OAuth and existing MFA; verify policy view, history, account link and client expiry; test cross-origin/revoked session denial, no self-approval.
2. Instructor test identity OAuth and application reference; owner requests information; instructor responds; stale review denied; owner approves; instructor remains unlicensed.
3. Issue a finite instructor code to test instructor only; wrong account denied; correct redeem; duplicate denied; Studio access; renewal extends prior term; revoke at end. No real commercial course publication.
4. Draft academy/course and rights declaration, owner review; verify no publishing or asset access without Stream. Use isolated synthetic fixture for published-course enrollment tests until commercial publishing gate is deliberately reviewed; do not enable actual publication merely for test.
5. Student test identity OAuth; validate own application, course metadata visibility, isolation and no cross-tenant access. Course code issuance/redemption/renewal in synthetic published fixture only until publication allowed.
6. Owner MFA policy update and audit, restore original settings via new audited update only if specifically authorized; keep all real policy values unchanged during read-only acceptance by default. Test policy concurrency in isolated QA, not real live codes.
7. Remove test access via controlled account/session revocation, retain audit, no deletion of real records. Verify owner still active; no other elevated roles.
8. Record browser evidence (no secrets), independent security review, actual cloud concurrency and native asset restoration evidence. Do not mark production ready without these gates.

## Native assets
Current fallback remains verified. Official direct upload requires per-upload JWT authorization; connector does not expose custom headers. Use verified Wrangler or compatible uploader, stage then verify bindings before activating. Keep production unchanged. See official Cloudflare documentation linked in DEPLOYMENT.md.

## V0.6.7 — Controlled Preview identities
Update V0.6.7: two additional distinct test identities explicitly approved and configured in Preview runtime. This satisfies application-side allowlist prerequisite, not actual login. Google project Audience settings not verified or changed. Existing scope is openid profile email, which Google documents as an exception to External Testing test-user list requirement: https://support.google.com/cloud/answer/15549945 . Attempt logins first; if provider denies, check existing Google project Audience and add approved users if applicable, without publishing or expanding scope. Existing owner identity remains fixed; all new users student only. At test end, removing allowlist entries alone does not revoke existing sessions: explicitly revoke sessions/suspend test accounts with audit. No actual user account or role changes performed.

Evidence (2026-11-29 UTC): application commit 64d5a161480e909b3fd494109631bf0d52be926a; https://github.com/QMR7S/Pharmosia/actions/runs/46317972909; Preview version 97aefd29-8aee-43c2-8929-f058a12a44cd, deployment 17221fca-274d-428b-b6f3-c0fcedcfb247 (100%); previous version d4b34e5c-d380-41a4-8eaf-b698630a102c. Production version 09327df4-c036-4370-921e-7ee0c2830f0d unchanged. D1 ledger 0001–0016, quick_check ok, zero FK errors. One user, owner, MFA credential, recovery credential and pending application; zero access codes and policy changes. Original bindings and closed registration/bootstrap preserved. No new paid service enabled; total bill not verified.

## V0.6.7 — Actual multi-identity registration checkpoint (2026-11-29 UTC)
Read-only inspection of live Preview D1 confirms 3 active users, 3 verified Google identities, 3 registration audits (2 distinct verified non-owner registrations), 3 student roles, exactly 1 owner and 0 instructor roles. Original designated owner remains bound to verified Google identity; original pending application remains revision 1 with no action required. One distinct non-owner application is pending revision 1, no action required; two application metadata records, zero application events, instructor profiles, licenses, codes, policy changes, academies, courses or enrollment grants. 14 sessions, 13 revoked, 1 active; 7 recorded MFA stepups, none currently active; one owner MFA and recovery credential retained. D1 ledger 0016, quick_check ok, foreign_key_check empty. No database or deployment writes performed. The two approved additional addresses remain exact in runtime allowlist, but emails are not persisted in DB; match teacher's reference via own Studio before deciding. Actual registrations and submission observed, not direct authenticated browser trace. Next: owner personally performs MFA and request_info on the non-owner test application; teacher responds to revision, owner approves matching updated revision, issues finite license through normal UI. Never bypass MFA or approve owner's application. No Production change; Preview version 30 remains active, public registration/bootstrap closed. No new paid service.
