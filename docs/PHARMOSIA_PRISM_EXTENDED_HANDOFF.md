# Pharmosia Prism Extended engineering handoff

The deployment scope is the existing Draft PR #3 branch, public pharmosia-auth-preview, and protected pharmosia-prism-cms-preview. Production uses a separate configuration. The existing public preview baseline is v48, version 4a4496ff-ad4c-4f54-a6d6-ebed9ecbb5dd, deployment a089df73-8c49-4949-a463-a8429382fc61.

## Hosted gates

1. Confirm Cloudflare free entitlements for Workers, D1 and Access, the Access organization, the owner identity, and management permission for the chosen Access applications. The preflight listed two existing D1 databases. The connector lacked Billing Read and the Access endpoint reported not_enabled.
2. Allocate pharmosia-prism-cms-preview as a separate D1 database. Apply cms/migrations only there. Create the regular owner Access application and the more specific /api/admin/critical/* MFA-protected application. Give the critical app its own audience and require fresh interactive authentication. Verify policy precedence and token issuance on the hostname. Deny everyone outside the owner allowlist. Store the owner email as a secret and leave CMS_ADMIN_READY false until verified.
3. Build the admin assets with node scripts/build-prism-cms.mjs cms/build/assets. Generate a preview-only Wrangler config under cms/build/ with scripts/configure-prism-cms.mjs, the verified database ID, Access issuer and two audience IDs. Set CMS_OWNER_EMAIL securely and verify the binding plan before deployment. Review version URLs and the whole-host Access policy before serving requests.
4. Verify owner, ordinary identity, unauthenticated, forged/expired-token denial and critical reauthentication against the actual deployment. Confirm noindex and no-store for pages, API and assets. Enable CMS_ADMIN_READY only after verification, then update the public preview using wrangler.auth-preview.jsonc. The public service binding is the named read-only entrypoint. It forwards neither cookies nor authorization and retains the static site during backend failure.
5. The public PWA manifest remains id=/app/, start_url=/app/, scope=/. The offline worker precaches only an explicit public shell and never CMS API or private data. Test native installation, browser engines, launch, service-worker update and rollback before declaring the delivery ready.
6. Content starts empty. Bring in owner-approved brand source and verified bilingual content only. Independent checks of all public social accounts, product feature availability, CMS owner onboarding on the hosted preview, and policy approval are tracked in the QA ledger.

## Recovery

Revert a code batch with a normal forward commit. Keep the recovered historical commit and its archive separate. Restore the public Worker to the recorded pre-Extended version to remove the CMS site binding and the public Extended changes. Disable the CMS footer link through readiness if there is an Access incident. Retain the isolated CMS D1 and its audit history.

Export from the Studio's audit section. Verify restore into a new local file with node scripts/restore-prism-cms.mjs backup.json new.sqlite. The script rejects overwrite and validates PNG hashes and the SQLite schema, foreign keys, and integrity. Restore to a new isolated D1 database only via an explicitly reviewed recovery operation. Keep backup files private since they may contain unpublished records and actor identifiers.
