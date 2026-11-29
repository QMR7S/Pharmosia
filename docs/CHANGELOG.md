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
