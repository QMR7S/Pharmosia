# Known issues
- Control disabled until safe owner enrollment and recovery/key rotation review; no first owner configured.
- Additional administrator enrollment, Owner/Admin/Support role management, user suspension workflows, academy management, support and subscription operations incomplete.
- Real browser Google login regression and instructor/admin end-to-end testing outstanding.
- Static native ASSETS binding unavailable after content-only upload; fallback covers 19 UTF-8 files; normal Wrangler asset deployment/recovery should be validated before launch.
- Production D1 still base schema without migration ledger; do not modify until separate release readiness review.
- Commercial publication disabled, payments/storage/Telegram not implemented. TOTP not phishing resistant; WebAuthn/recovery review needed. CI runner checkout action has Node 20 deprecation warning.
