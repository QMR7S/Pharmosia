# Independent owner authentication — preview only
Do not deploy to production or change existing platform authentication.
Use a separate preview CMS database and apply migration 0002 after 0001.
Set CMS_OWNER_AUTH_MODE=independent only in isolated preview. Set CMS_ADMIN_ORIGIN to its exact HTTPS origin, bind CMS_DB, CMS_ASSETS and CMS_RATE_LIMIT. Store CMS_OWNER_PASSWORD_HASH, CMS_OWNER_PASSWORD_SALT and CMS_OWNER_TOTP_SECRET using Worker secrets, never Git or chat. Owner identity: SupportPharmosia@gmail.com.
Run node --test cms/owner-auth.test.mjs on Node 22 or newer.
Required before activation: real D1 concurrency/replay tests, login/logout/expiry tests, rate-limit denial-of-service review, PBKDF2 CPU budget test on free Workers, critical-operation reauthentication, recovery enrollment/revocation, asset routing and browser accessibility tests. Recovery primitives are not a complete recovery workflow.
Public owner-only button requires a separate authenticated design; do not expose admin URL in public content. Host-only admin cookies cannot authenticate the public origin.
No production deployment, DNS changes or paid services until explicitly approved.
