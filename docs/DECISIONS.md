# Engineering decisions
- Continue existing branch, do not merge draft PR or alter production.
- Preserve OAuth secrets and preview-only registration; no role granted based on email alone.
- Treat D1 schema inventory separately from migration history; no blind reapplication or invented migration ledger.
- Control fail-closed until a separately verified MFA issuer and explicit owner provisioning exist. No manual creation of a fake MFA session in shared D1.
- Keep commercial publishing disabled until actual content, rights and delivery are verified.
- No paid services or fixed commission assumed.
