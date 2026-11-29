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

- Owner recovery uses a one-time 256-bit offline code, domain-separated hash and independent fresh OAuth exchange; requires saving a replacement code and verifying a new TOTP seed. Does not grant an elevated session by itself. Existing sessions auth_at defaults to zero; ordinary access retained, fresh OAuth required for setup/recovery.
- Keep Support role excluded from the broader administrative API until separate scoped MFA enrollment is built; support intake remains off until a real administrator can handle tickets.
- Do not automatically approve the existing pending instructor application or promote the current student. The same account cannot approve its own instructor application; separate controlled test identities may be necessary.

- Staff grants require existing active student-only identity, owner MFA, independent expiring invitation proof and confirmed TOTP, with atomic grant and session revocation. No owner role via invitation. Staff recovery is owner revocation and fresh invitation. Support-only path has explicit server-side scope; cannot resolve own tickets. Staff remains gated until actual owner is established.
- Require explicit designation and owner-controlled secret entry; do not use the single existing preview account as both owner and instructor. Separate test identity requires explicit approval. Fresh app OAuth timestamp is not evidence that Google forced password re-entry.

## Owner designation checkpoint — 2026-11-29
The user explicitly approved supportpharmosia@gmail.com as first owner. Read-only D1 review found exactly one active student with verified Google identity, consistent with the single allowed preview email. No owner, elevated roles, bootstrap events, MFA or recovery credentials or enrollment records. D1 quick_check ok. Configured OWNER_BOOTSTRAP_USER_ID in the preview Worker only, inheriting all existing bindings without reading secret values. Preview version bab92a8f-b1b0-4b27-9832-8ef08dc0726f, deployment ab01cf95-b619-4d67-b8a1-0ae01f06d21e (100%). Production unchanged. ADMIN_MFA_ENABLED, OWNER_BOOTSTRAP_ENABLED, CONTROL_ENABLED, STAFF_ENABLED and SUPPORT_ENABLED remain unset. No secret values provisioned; no role granted. Live health configured, account and MFA pages reachable; anonymous Control 403, MFA 401. Application code unchanged (25/25 prior CI). Operator must privately generate and enter ADMIN_MFA_ENCRYPTION_KEY and OWNER_BOOTSTRAP_CODE_HASH; keep raw bootstrap proof and encryption key backup private. Verify bindings by name only, review security and authorize controlled enrollment before enabling bootstrap. Independent review and real authenticated testing remain outstanding.
