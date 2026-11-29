# Next steps
1. Review V0.6 candidate code and CI, validate migration in isolated DB.
2. Implement and independently test owner bootstrap and MFA (prefer phishing-resistant WebAuthn), recovery/revocation; no account elevation by email.
3. Complete admin UI and moderation/permissions, verify atomic audit and no publish bypass.
4. Snapshot preview, reconcile schema migration baseline and config, then deploy gated preview retaining secrets; smoke-test old routes and role denial.
5. Perform deliberate owner setup with owner participation before administrative access.
6. Proceed to Pay only after Control acceptance.
