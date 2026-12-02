# Pharmosia Prism security review

The public redesign reuses the existing Worker, preview fallback and authentication routes. Auth, account, role, app internals, database and Cloudflare bindings are outside the patch. Private sources are checked against the baseline diff. Tests exercise app and authentication entry paths.

- Public content and controls load from the same origin under the existing CSP. No third-party JavaScript, remote fonts, HTML injection or new API exposure. Locale display uses CSS and textual attributes. Metadata changes use textContent and safe attributes.
- A preview noindex header is included on static and fallback responses. Public-rendered pages include noindex metadata. robots.txt disallows private route groups; API responses remain protected by the existing authentication boundary.
- The public service worker pre-caches an explicit public shell using omitted credentials and redirect rejection. Excludes app/auth HTML and all private/API responses from storage. Failed app navigations show a generic offline message. Network responses remain authoritative when online.
- Existing OAuth role entry was exercised by the repository mock test. Manual authenticated login and platform session integration were not exercised in Chromium. No live auth action was performed.
- No live Worker deployment, configuration change, payment activation, or database access was made in this phase. Independent external security sign-off remains a release gate.

## RC verification — `78df68e`

- Chromium asserted candidate noindex metadata and headers, CSP frame and object restrictions, MIME sniffing protection, frame blocking and geolocation policy on public routes. The app entry and signup URLs retained `no-store`. The auth workflow passed on the same commit. Auth source, manifest, private app directories and Worker configuration match the target branch.
- The service worker precaches an explicit, credential-free list of public routes and static assets. It rejects redirects during precache population and stores no navigation response from the online fetch handler. App entry with or without a trailing slash gets a generic offline document. The cache scan found no account, learning, instructor, control, support or API content.
- The live Phase 1 preview returned CSP, no-store, referrer, permissions and frame/MIME protections on the homepage. Its homepage response omitted both X-Robots-Tag and robots meta. The Prism candidate sends both from the local Worker fallback. Verify both on the actual host after an authorized preview deployment.
- The published preview and production Workers differ. Preview reports a D1 binding and no R2 binding. The production Worker reported no application bindings, and neither Worker had an account-level Workers custom domain entry. Binding values and credentials were excluded from this review.

## Published staging

Confirmed the active staging Worker serves `471a4c2a-83c2-4047-8d9f-f544d6de1a36` at 100%. The prior version's 19 binding definitions, runtime and handlers matched the uploaded version. Verified SHA-256 for all retained Worker modules. Live responses carry noindex and the tested CSP, referrer, permissions, MIME and frame policies. The updated Service Worker delivered offline public help and a generic app fallback in an existing browser profile. The app and auth sources remained outside the release diff.

## Prism V2.1

[The V2.1 report](PHARMOSIA_V21_REPORT.md) records the current live preview version 45, before/after review, the tested scope and remaining release gates. Earlier sections preserve the V2 baseline.
