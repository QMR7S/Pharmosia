# Engineering decisions
- Continue existing branch, do not merge draft PR or alter production.
- Preserve OAuth secrets and preview-only registration; no role granted based on email alone.
- Treat D1 schema inventory separately from migration history; no blind reapplication or invented migration ledger.
- Control fail-closed until a separately verified MFA issuer and explicit owner provisioning exist. No manual creation of a fake MFA session in shared D1.
- Keep commercial publishing disabled until actual content, rights and delivery are verified.
- No paid services or fixed commission assumed.

- Implemented TOTP (not phishing-resistant) as initial independent MFA factor; prefer WebAuthn and tested recovery/key rotation before commercial release. First owner requires deliberate proof and exact configured internal user ID, fresh Google session and TOTP; no email-only promotion. Enable flags absent in deployed environment.
- Baseline 0001–0004 migration names recorded only after comparing 31 schema definitions and seed roles/disciplines. Applied only additive 0005/0006 on preview.
- Use generated preview asset fallback only if native asset binding is unavailable. Byte-for-byte CI checks; long-term standard Wrangler deployment. First attempted deployment was rolled back before retry.
