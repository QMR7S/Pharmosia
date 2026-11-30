# V0.6 Renewal — actual D1 concurrency verification

Date: 2026-11-29. Exact source: c51ec2c7a81d9bbde2865365cb3c4a48e9b527d5. Tests used the Cloudflare D1 REST API against an unbound disposable database, with all fourteen project migrations and four synthetic users. No original project records or paid products were created. Initial seed failed the MFA CHECK due to one extra second; the entire seed batch rolled back, verified zero users/sessions/MFA/courses. Corrected seed succeeded. Concurrent requests dispatched with Promise.all, distinct redemption IDs for the same account-bound code; D1 persisted results and database reads verified outcomes.

| Scenario | Concurrent attempts | Success | Expected denial | Unexpected |
|---|---:|---:|---:|---:|
| Initial instructor license | 6 | 1 | 5 | 0 |
| Instructor renewal | 6 | 1 | 5 | 0 |
| Initial course grant | 6 | 1 | 5 | 0 |
| Course renewal | 6 | 1 | 5 | 0 |

Instructor extension exactly 30 days (2592000 seconds); course extension exactly 5 days (432000 seconds). Wrong account denied. Course renewal/revoke both succeeded, leaving zero active grants for that course. Instructor renewal/cancel race: renewal denied and cancellation succeeded; zero active licenses, unrelated student lifetime grant remained active. Expired restart created new four-day grant. Lifetime replacement rejected. Integrity OK, no foreign-key errors; 8 redemptions, 5 renewals, corresponding audits. QA database 181a2cc0-7194-4d25-ac54-e162afab6cdf deleted only after checking exact name, no non-QA users and no official Worker binding; re-list confirmed exactly original Preview and production databases retained.

Evidence summary: `docs/evidence/D1_RENEWAL_QA_20261129.json`. This is a captured execution result summary, not an independent Cloudflare audit export. Actual browser, full Worker API concurrency and broader load/security tests remain mandatory. No billing read permission; no new paid service activated.
