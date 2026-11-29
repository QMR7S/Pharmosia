# Known issues
- First owner not configured; Control, MFA, staff and support disabled. Explicit owner ceremony, independent review and live authenticated E2E remain pending.
- Single allowlisted Google test account has pending instructor application; owner cannot approve itself. A separate explicitly authorized identity and narrow allowlist change needed for real staff and instructor tests.
- Staff invitation and Support scope implemented; staff recovery requires owner revocation/reinvite; general multi-admin key rotation, phishing-resistant MFA and real concurrent D1/recovery QA remain pending.
- Remaining management gaps: discipline/entitlement lists read-only, settings, course rights/content review, support notification/retention and commercial workflows incomplete.
- Native static ASSETS binding unavailable after content-only upload; verified generated fallback covers 21 UTF-8 files; standard Wrangler deployment remains release QA task.
- Production D1 still base schema without migration ledger; do not modify until separate release readiness review. Payment/storage/Telegram not implemented. CI checkout action Node 20 deprecation warning.
