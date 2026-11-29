# Changelog
## 0.6 development checkpoint
- Verified actual GitHub PR, previous CI, Cloudflare versions, bindings and D1 counts; added project continuity records. No production modification.
## 0.5
- Studio applications and draft builder, isolated CI successful at d5fafc9f3c15aaab1986ed48449ee146a8da313f.
## 0.4
- Learn catalogue, library, favorites and manual progress.
## 0.3.4
- Google OIDC preview login (prior real login reported); no general registration.
## 0.2 / 0.1
- Core schema / official foundation landing.

- Control candidate: atomic decisions, access gate, audit and functional preview UI; fixed legacy preview 403 regression identified by CI. No live deployment.

## V0.6 gated preview deployment
- Added TOTP first-owner bootstrap with independent proof, AES-GCM encryption, replay prevention, rate limiting, rotation and audit.
- Established verified preview migration baseline, applied 0005/0006 and preserved records.
- First deploy failed old-page smoke tests, rolled back and verified recovery. Fixed missing asset binding via generated exact public asset fallback; redeployed and verified live pages, health and anonymous denial.
- Latest CI 21/21. Administrative activation still disabled.

## V0.6 management, support and recovery checkpoint
- Added atomic account/session management, academy moderation and administrative role revocation.
- Added tenant-isolated support tickets and MFA-protected resolution; support remains disabled pending staffing.
- Added owner offline recovery with fresh OAuth timestamp, mandatory recovery code confirmation at bootstrap, atomic TOTP/recovery code rotation and session invalidation.
- Applied 0007–0009 in isolated preview after successful CI and Time Travel checkpoints. Final CI 24/24; live unauthenticated smoke successful, no actual owner activation.

## V0.6 staff and scoped permissions checkpoint
- Owner-issued one-time staff invitations, independent staff TOTP enrollment, cancellation, revocation and support-only access implemented.
- 0010 applied only on preview, verified database integrity and unchanged account data. CI 25/25, live anonymous smoke successful. No real invite or role granted.

## Owner designation checkpoint — 2026-11-29
The user explicitly approved supportpharmosia@gmail.com as first owner. Read-only D1 review found exactly one active student with verified Google identity, consistent with the single allowed preview email. No owner, elevated roles, bootstrap events, MFA or recovery credentials or enrollment records. D1 quick_check ok. Configured OWNER_BOOTSTRAP_USER_ID in the preview Worker only, inheriting all existing bindings without reading secret values. Preview version bab92a8f-b1b0-4b27-9832-8ef08dc0726f, deployment ab01cf95-b619-4d67-b8a1-0ae01f06d21e (100%). Production unchanged. ADMIN_MFA_ENABLED, OWNER_BOOTSTRAP_ENABLED, CONTROL_ENABLED, STAFF_ENABLED and SUPPORT_ENABLED remain unset. No secret values provisioned; no role granted. Live health configured, account and MFA pages reachable; anonymous Control 403, MFA 401. Application code unchanged (25/25 prior CI). Operator must privately generate and enter ADMIN_MFA_ENCRYPTION_KEY and OWNER_BOOTSTRAP_CODE_HASH; keep raw bootstrap proof and encryption key backup private. Verify bindings by name only, review security and authorize controlled enrollment before enabling bootstrap. Independent review and real authenticated testing remain outstanding.

## Controlled owner enrollment opened — 2026-11-29
Operator confirmed private secret entry. Verified both new secret binding names and types, without reading values; both Google OAuth secret bindings preserved. Verified sole designated active student and no existing owner, bootstrap, MFA or recovery credentials. Enabled ADMIN_MFA_ENABLED and OWNER_BOOTSTRAP_ENABLED in preview only, inheriting existing bindings. CONTROL_ENABLED, STAFF_ENABLED and SUPPORT_ENABLED remain unset; public registration false; production unchanged. Preview version 0dfe2765-408a-41bd-969e-f09f861562b9, deployment ce21e5d0-8305-4961-91b1-830d18437d59 (100%). Live health/auth/MFA UI reachable; anonymous Control 403 and MFA 401. Secret correctness not verified until personal enrollment. Next: operator signs out/in, opens /control/mfa.html within five minutes, enters locally held raw proof, enrolls authenticator, saves and confirms offline recovery code and TOTP. Then verify database owner and audit counts without reading credentials, disable bootstrap and remove proof hash before enabling Control. No live owner grant yet. Independent review, D1 concurrency and authenticated tests still pending; this is a limited preview ceremony, not commercial clearance.

## First owner enrolled; bootstrap closed — 2026-11-29
Verified the explicitly designated active Google account supportpharmosia@gmail.com has Owner and Student roles, one TOTP credential, one recovery credential, one bootstrap event and matching core audit event. No pending MFA enrollment; two prior sessions revoked, no active MFA session at verification. No credential values read. Closed OWNER_BOOTSTRAP_ENABLED, enabled CONTROL_ENABLED in preview only, kept ADMIN_MFA_ENABLED true, and deleted OWNER_BOOTSTRAP_CODE_HASH using the dedicated secret deletion endpoint after settings patch alone retained it. Rechecked absent proof binding and preserved Google and MFA encryption secret binding names. Preview version beebcfec-1057-4816-b363-e31dfcb8778a, deployment 718e0c34-e225-495c-87d4-c97ffb80f81c, 100%. Production unchanged 09327df4-c036-4370-921e-7ee0c2830f0d. Staff/support disabled, registration false, preview true. D1 quick_check ok; foreign_key_check empty at enrollment verification; pending instructor application preserved (1). Live health/account/control/MFA pages reachable; anonymous control access/overview and MFA status return 401. Application code unchanged; previous CI 25/25, not a new CI verification. Owner enrollment verified, but a fresh login and TOTP step-up plus authenticated dashboard read still need personal operator verification. Independent security review, D1 concurrent/recovery QA, multi-identity staff/instructor tests and remaining management workflows are pending. No self-approval, no production or payment activation. Do not roll back to versions containing bootstrap settings/secrets without reviewing the security state; preserve the encryption key and offline recovery code privately.
