# Owner authentication for the isolated Prism preview

The only independent owner identity is `SupportPharmosia@gmail.com`. This preview uses an isolated Worker, D1 database and same-origin assets. The configured preview uses independent authentication and requires neither Cloudflare Access nor Zero Trust. The existing public preview, production application accounts, bot and Mini App are outside this runbook.

## Credential enrollment

1. On a device controlled by the owner, run `node scripts/provision-prism-owner.mjs /absolute/new-private-directory`. Use a new directory outside the repository. Keep the offline password, authenticator key and recovery codes private. Copy the password into a password manager and store the recovery codes offline. Enter the key into a TOTP authenticator with six digits, SHA-1 and a 30-second period.
2. Build Studio assets with `node scripts/build-prism-cms.mjs cms/build/assets`. Prepare a new config with `node scripts/configure-prism-cms.mjs cms/build/wrangler.preview.json <isolated-D1-uuid> https://pharmosia-prism-cms-preview.mahmoudqmr7s.workers.dev`. Verify that the bound D1 name is `pharmosia-prism-cms-preview` and that the account uses the Workers Free plan before provisioning resources.
3. Apply only `cms/migrations` to the isolated CMS database, then import `recovery-hashes.sql` once. Upload the three properties of `worker-secrets.json` through the authenticated Cloudflare secret interface or Wrangler's secret bulk input. Never commit the files or copy their values to a PR, more broadly shared storage or chat. Secure the files under owner control before enabling the preview.
4. Deploy the independent CMS Worker first. On its exact HTTPS host, verify guest and wrong-owner denial, password/TOTP replay, session rotation, the separate sensitive-action verification, one-time factor recovery and revocation. Verify free-plan CPU from the actual Worker metrics. The Pages Preview read-only service binding can be enabled after hosted acceptance.
5. Bookmark the independent CMS preview address privately. Public HTML and the public content endpoint do not resolve an owner session or advertise the admin URL. An admin session cookie is restricted to the admin host.

The provisioning utility issues a uniformly random 256-bit password. It deliberately does not accept a human-selected password. Verification uses a SHA-256 digest of the random credential. Web Crypto performs the TOTP MAC and AES-GCM protection of recovery challenges and replacement factors. Login issues a host-only session for at most one hour. Sensitive operations require the password and a fresh unused TOTP, rotate the session, and grant up to five minutes of freshness within the original session expiry. A recovery code cannot sign in by itself. A successful reset requires that code, the owner password and a code from the replacement authenticator. It consumes the recovery code, rotates the TOTP state and revokes existing sessions in one D1 batch.

If the owner loses the password, rotate its verifier through Cloudflare using a newly generated password. Sessions bound to the old verifier will fail. Retain the existing recovery encryption key and current authenticator credentials when rotating the password alone. If both factors and the offline recovery material are lost, recovery requires owner-controlled Cloudflare access and an approved offline re-enrollment for this isolated CMS only.

## Owner enrollment on Android with Termux

Run credential generation on the owner's phone with Termux's native Node.js. The steps below create files with owner-only permissions in Termux private storage, outside Git. Keep that directory out of Android shared storage and cloud-sync folders.

```sh
pkg install git nodejs-lts
git clone --branch work/pharmosia-prism-v2 https://github.com/QMR7S/Pharmosia.git "$HOME/pharmosia-preview-source"
cd "$HOME/pharmosia-preview-source"
git switch --detach cc2be644fccc177880e63254fcd361cfdf338810
umask 077
mkdir -p "$HOME/.local/share/pharmosia"
node scripts/provision-prism-owner.mjs "$HOME/.local/share/pharmosia/owner-preview"
```

- `owner-offline.txt` stays with the owner. Enroll the TOTP key privately. Keep the password in a password manager and keep the one-time recovery codes separately. The generator prints only a status message.
- `worker-secrets.json` contains the three values that go directly into the **preview Worker** secret interface, after that Worker has been prepared. Enter each value using a Cloudflare secret field or bulk import from a supported Wrangler terminal. Keep values out of command arguments, screenshots, Git and chat.
- `recovery-hashes.sql` goes into the **isolated preview D1** once, after migrations. It contains hashes only. Importing it into existing platform databases is outside the preview scope.
- For Termux, use Node only for credential generation. Use the Cloudflare dashboard in the phone browser for secret entry. The Wrangler deploy path is documented separately and is not required on Android.

## Preview domains and promotion gates

- The official public site is `https://pharmosia.pages.dev/` on the existing `pharmosia` Pages project. Its production branch is `main`. Exercise public integration on the current work-branch preview or its deployment-specific URL first. Admin uses the separate free `https://pharmosia-prism-cms-preview.mahmoudqmr7s.workers.dev/` origin once deployed.
- Confirm the account's **Workers Free** subscription in Cloudflare before provisioning isolated resources. The subscription endpoint needs Billing Read. On Free, the published Workers ceiling is 100,000 requests per day and 10 ms CPU per HTTP request. D1 limits include 10 databases, 500 MB per database, 5 GB total storage, 5 million rows read and 100,000 rows written per day. Use the account's existing Free plan without activating any paid plan.
- Build and verify the owner Worker independently with `CMS_OWNER_AUTH_MODE=independent`, the isolated D1 and three owner secrets. First apply the CMS migrations, then seed only recovery hashes. Confirm guest, wrong credentials and replay denial, owner session lifecycle, explicit reauthentication before critical actions, and recovery plus revocation. Test with the owner present and keep credentials private.
- After hosted security checks pass, add a service binding **in the Pages Preview environment only** named `PRISM_PUBLISHED`, targeting service `pharmosia-prism-cms-preview` and the named `PublishedContent` entrypoint. Redeploy the work-branch preview. Verify GET and HEAD published content, legal and media routes, missing-binding fallback, and HTTP 405 for writes. Confirm that cookies and authorization are not forwarded and that no admin URL appears in the public payload.
- Record CPU time from Cloudflare invocation logs for successful and denied login, step-up, recovery and critical routes. Record wall time independently and check for exceeded-CPU outcomes. Use test-published records and disposable fixture content only. Stage results before requesting a separate production approval. A preview rollback can remove its service binding and redeploy or return visitors to the prior immutable Pages preview deployment while preserving the database.

## Verification

Run `node --test tests/*.test.mjs cms/owner-auth.test.mjs`, the public browser suite, and the three-engine route matrix. The browser suite includes an HTTPS independent-owner test and the existing Stage 27 CMS/public integration. The independent login route requires a fresh credential fingerprint, edge rate limiting, exact Origin and a bounded JSON body before privilege is granted.
