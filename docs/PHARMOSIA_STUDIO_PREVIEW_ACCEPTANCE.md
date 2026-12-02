# Pharmosia Admin Studio Pro preview acceptance

The integration resumed from `8c4d3674cbaeea6fde3d074672c267ea97f1f41e` on `work/pharmosia-prism-v2`. Production remains on `main`. PR #3 remains a Draft. The public design source, its assets, styling, motion and interactions did not need changes for this batch.

## Studio and owner authentication

- The owner confirmed a successful live sign-in with the enrolled authenticator. The isolated D1 reported one active session and eight recovery records at preflight. The checks read aggregate counts only.
- The owner preview hosted login and guest boundaries were tested separately from destructive authentication scenarios. Guest requests redirect to the owner login page. Unauthenticated requests for Studio script, session, sensitive session and backup state are denied and carry private, no-store and noindex headers.
- The isolated authentication suite covers invalid credentials, host/origin restrictions, TOTP replay, session rotation and expiry, logout revocation, sensitive-action reauthentication, rate limiting, one-time recovery and atomic revocation. Test passwords, TOTP and recovery codes belong to the isolated local fixture. No live owner code was consumed.
- All 13 Studio sections were opened at 320, 390 and 1440 CSS pixels in Arabic and English with both themes, for 156 rendered cases. The matrix checked current navigation state, keyboard focus, direction, theme and horizontal overflow. It also collected 108 screenshots and 72 WCAG-tagged axe scans. The scans found no automated violations after the accessible name of the language switch was aligned with its visible label. This accessibility change affects no visual assets or styles.
- Exporting a backup through the Studio UI and restoring it into a fresh isolated database passed. The separate content tests cover the editor, search, revisions, scheduling, legal approval, media validation and published-content separation. A local workerd/D1 check exercises the actual named read-only service. These are isolated functional tests. Browser-emulated mobile widths do not replace device testing.

## Integration and resource use

The Pages Preview environment binds `PRISM_PUBLISHED` to the isolated CMS Worker's `PublishedContent` entrypoint. The public route accepts GET and HEAD and discards caller credentials. It does not expose management routes or unpublished records. No sample content was added to the hosted CMS. Content and publication counts were both zero at enrollment preflight. The production Pages deployment ID stayed `3b9d620d-6790-47cd-a515-303b03fd393d` across the configuration change.

Cloudflare's 12-hour sample contained 49 invocations, zero runtime errors, CPU P50 of 0.893 ms and CPU P99 of 7.8 ms. Wall time P99 was 218.7 ms. The measured CPU percentile was under the Workers Free 10 ms request limit. This is an aggregate sample, not a per-operation guarantee. The account held three D1 databases, and the isolated preview database was 147,456 bytes. The owner previously confirmed Workers Free. The subscription query returned HTTP 403 because Billing Read was unavailable. No paid service or plan change was provisioned.

Official references: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

## Review and rollback

Hosted authenticated logout, recovery and step-up should be witnessed in the owner's session if they are required as release evidence. Hosted per-action CPU for heavy media and recovery, device installation, manual accessibility review, approved content and legal versions, placement of the extended platform tour and final approval are open acceptance items.

For an immediate public rollback, use the prior immutable Design Lock preview. For a configuration rollback, remove only `PRISM_PUBLISHED` from the Pages Preview environment and publish a fresh branch preview. The previous Studio Worker version is `947c2eac-0581-4122-9b99-373622446dab`. A Studio code rollback should preserve owner secrets and D1. Production deployment and PR merge remain owner decisions.
