# Owner authentication for the isolated Prism preview

The only independent owner identity is `SupportPharmosia@gmail.com`. This preview uses an isolated Worker, D1 database and same-origin assets. The configured preview uses independent authentication and requires neither Cloudflare Access nor Zero Trust. The existing public preview, production application accounts, bot and Mini App are outside this runbook.

## Credential enrollment

1. On a device controlled by the owner, run `node scripts/provision-prism-owner.mjs /absolute/new-private-directory`. Use a new directory outside the repository. Keep the offline password, authenticator key and recovery codes private. Copy the password into a password manager and store the recovery codes offline. Enter the key into a TOTP authenticator with six digits, SHA-1 and a 30-second period.
2. Build Studio assets with `node scripts/build-prism-cms.mjs cms/build/assets`. Prepare a new config with `node scripts/configure-prism-cms.mjs cms/build/wrangler.preview.json <isolated-D1-uuid> https://pharmosia-prism-cms-preview.mahmoudqmr7s.workers.dev`. Verify that the bound D1 name is `pharmosia-prism-cms-preview` and that the account uses the Workers Free plan before provisioning resources.
3. Apply only `cms/migrations` to the isolated CMS database, then import `recovery-hashes.sql` once. Upload the three properties of `worker-secrets.json` through the authenticated Cloudflare secret interface or Wrangler's secret bulk input. Never commit the files or copy their values to a PR, more broadly shared storage or chat. Secure the files under owner control before enabling the preview.
4. Deploy the independent CMS Worker first. On its exact HTTPS host, verify guest and wrong-owner denial, password/TOTP replay, session rotation, the separate sensitive-action verification, one-time factor recovery and revocation. Verify free-plan CPU from the actual Worker metrics. The public Worker's read-only service binding can be enabled after hosted acceptance.
5. Bookmark the independent CMS preview address privately. Public HTML and the public content endpoint do not resolve an owner session or advertise the admin URL. An admin session cookie is restricted to the admin host.

The provisioning utility issues a uniformly random 256-bit password. It deliberately does not accept a human-selected password. Verification uses a SHA-256 digest of the random credential. Web Crypto performs the TOTP MAC and AES-GCM protection of recovery challenges and replacement factors. Login issues a host-only session for at most one hour. Sensitive operations require the password and a fresh unused TOTP, rotate the session, and grant up to five minutes of freshness within the original session expiry. A recovery code cannot sign in by itself. A successful reset requires that code, the owner password and a code from the replacement authenticator. It consumes the recovery code, rotates the TOTP state and revokes existing sessions in one D1 batch.

If the owner loses the password, rotate its verifier through Cloudflare using a newly generated password. Sessions bound to the old verifier will fail. Retain the existing recovery encryption key and current authenticator credentials when rotating the password alone. If both factors and the offline recovery material are lost, recovery requires owner-controlled Cloudflare access and an approved offline re-enrollment for this isolated CMS only.

## Preview and domain boundaries

- `pharmosia.com` must be registered under owner control, and the Cloudflare zone must be active before attaching it to a Worker. Compare Cloudflare's assigned nameservers with the registrar. Confirm the apex and any planned subdomain records, TLS and redirect behavior. The apex, public preview and admin preview each need an explicitly approved routing plan. If a custom admin domain is approved later, add that exact HTTPS origin to the CMS deployment configuration. Sessions must be created again on the new host.
- A Cloudflare zone on the Free Website plan and a Workers account subscription are distinct. Verify the latter before enabling live services, and keep the preview within the published Workers and D1 Free limits.
- Leave the production domain, production Workers and existing platform data unchanged until a separate release approval. A public preview rollback uses the previous public preview Worker version. Disabling the admin preview does not require deleting its database or recovery history.

## Verification

Run `node --test tests/*.test.mjs cms/owner-auth.test.mjs`, the public browser suite, and the three-engine route matrix. The browser suite includes an HTTPS independent-owner test and the existing Stage 27 CMS/public integration. The independent login route requires a fresh credential fingerprint, edge rate limiting, exact Origin and a bounded JSON body before privilege is granted.
