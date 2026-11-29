# Known issues
- Control disabled until safe owner enrollment and independent MFA/recovery review; no first owner configured.
- Additional administrator enrollment, role grants and dedicated Support-scoped administrative access incomplete; role removal implemented, support inbox limited to one response/closure. No actual support intake enabled.
- User/academy management implemented; discipline/entitlement management read-only. Remaining dashboard/settings, detailed course rights review, support retention/notifications and commercial workflows incomplete.
- Real browser Google login regression and instructor/admin end-to-end testing outstanding; only one existing student identity, with one pending instructor application; owner cannot approve itself.
- Native static ASSETS binding unavailable after content-only upload; verified generated fallback covers 21 UTF-8 files; standard Wrangler deployment remains release QA task.
- Production D1 still base schema without migration ledger; do not modify until separate release readiness review.
- Commercial publication disabled, payments/storage/Telegram not implemented. TOTP not phishing resistant; WebAuthn and general multi-admin recovery/key rotation review pending. CI runner checkout action has Node 20 deprecation warning.
