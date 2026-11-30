# Pharmosia Prism security review

The public redesign reuses the existing Worker, preview fallback and authentication routes. Auth, account, role, app internals, database and Cloudflare bindings are outside the patch. Private sources are checked against the baseline diff. Tests exercise app and authentication entry paths.

- Public content and controls load from the same origin under the existing CSP. No third-party JavaScript, remote fonts, HTML injection or new API exposure. Locale display uses CSS and textual attributes. Metadata changes use textContent and safe attributes.
- A preview noindex header is included on static and fallback responses. Public-rendered pages include noindex metadata. robots.txt disallows private route groups; API responses remain protected by the existing authentication boundary.
- The public service worker pre-caches an explicit public shell using omitted credentials and redirect rejection. Excludes app/auth HTML and all private/API responses from storage. Failed app navigations show a generic offline message. Network responses remain authoritative when online.
- Existing OAuth role entry was exercised by the repository mock test. Manual authenticated login and platform session integration were not exercised in Chromium. No live auth action was performed.
- No live Worker deployment, configuration change, payment activation, or database access was made in this phase. Independent external security sign-off remains a release gate.
