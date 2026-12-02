# Pharmosia Prism Design Locked Edition

## Design and preview

The verified base is `3ac2114dc419d44f8f505af61298523d93deddcf` on `work/pharmosia-prism-v2`. PR #3 is open and Draft. The approved visual source is the 65,413-byte `Original_Preview.html` in the recovery archive. It matches Stage 27's `baseline/earlier-preview.html` byte for byte. All 82 Stage 27 checksum entries and the 36 SVG assets in both archives matched.

On the authorized Pages preview, use `/design-lock/` for the approved site. The preview root still serves the Prism tour and journeys. Those screens remain available while their placement within the original shell awaits a design decision. The public design preserves the original Alexandria and Inter typography, canvas colors, glass rules, section order and local artwork. The 320 px navbar and social-card reflow from the base branch correct the original horizontal overflow. The documented base also hides the dashboard illustration's fixed progress graphic, replaces sample legal text with links to the existing policy pages, and shortens the installation note.

The Design Lock installation controls now open the inline device guidance and offer the existing authenticated app host's install page. Pages returns the static site shell for `/api/me`, while the app Worker serves the actual API and returns HTTP 401 JSON to an anonymous request. The app host already serves the install page and manifest, and remains responsible for native installation. With a native prompt on the app origin, the capsule is indeterminate while the actual prompt is pending. Repeated clicks leave the active prompt in place, and the browser confirmation takes priority over the initial user-choice result. The public preview does not declare a manifest on a host without the app's account backend.

## Verification

- Chromium rendered the original, the previously hosted Design Lock page, the previously hosted Pages root and the candidate at 320, 375, 768, 1024 and 1440 CSS px, in both languages and both themes. The original exceeded 320 px in all four combinations. The hosted Design Lock and candidate had no horizontal overflow in those 20 combinations and no failed visual asset or page runtime errors.
- The 93 Node tests passed. The full Chromium browser suite passed 68 viewport checks, 17 functional suites and nine automated axe scans. It includes independent HTTPS owner login/logout, Admin Studio permissions and persistence, public content rendering and installation behavior. Browser prompt events are simulated in the regression suite. Physical installation requires device verification.
- The exact 53-check ledger is `PHARMOSIA_PRISM_EXTENDED_QA.csv`. The current Chromium results are distinguished from earlier cross-browser CI and from work that needs the deployed owner account, actual devices or approval.

## Isolated Studio

Cloudflare account ownership and the existing Pages preview mapping were verified. The owner confirmed Workers Free. The isolated `pharmosia-prism-cms-preview` Worker and same-name D1 were provisioned with the three checked-in migrations and the independent owner authentication mode. The service uses the actual Studio build with its assets packaged into the Worker so they are served only through the existing owner gate. Its named `PublishedContent` entrypoint is kept separate from browser access to the management origin.

Initial HTTPS smoke checks returned HTTP 503 with private, no-store and noindex headers while owner enrollment is pending. Follow [owner enrollment](OWNER_AUTH_PREVIEW.md#owner-enrollment-on-android-with-termux) on the owner's device. After testing the real account on the isolated Worker and checking invocation metrics, add the read-only service binding to the Pages Preview environment and retest public data projection. The production Pages branch is `main`.

## Recovery

Roll back the public preview to `https://6997804b.pharmosia.pages.dev/design-lock/` or revert the preview commit with a normal forward commit. The pre-edit bundle covers the fetched branch refs and the exact baseline. The separate historical `f932c82b` archive was verified and imported as a local recovery ref. The `6a3c2fd` object was not present in the remote refs or that historical archive, so this run did not replay it. Its engineering changes already carried on the branch stay in place.

## Accessibility and performance follow-up

Eight dedicated Design Lock axe scans found a visible/accessible name mismatch on the brand and language switch in the initial deployment. The follow-up uses the visible brand text for the link's accessible name and starts each language button's accessible name with its visible selector text. All eight scans passed automated checks after the fix. Contrast remains a manual review item because the design layers gradients and translucent surfaces.

Chromium 143, Firefox 144 and WebKit 26 each passed the 20 Design Lock viewport, language and theme combinations and the interaction regressions. GitHub [cross-browser matrix](https://github.com/QMR7S/Pharmosia/actions/runs/46820893846) and [browser suite](https://github.com/QMR7S/Pharmosia/actions/runs/46820893875) passed on the first preview batch. Local Lighthouse scored 96 on mobile and 100 on desktop. LCP was 2.045 s and 0.444 s, and CLS was 0.061 and 0.051. These are local lab measurements. Field INP remains unverified. The local lab transferred 280,942 bytes with uncompressed files and response headers.

The bundled Studio Worker also passed local workerd owner login, protected asset serving and actual D1 publication via the named read-only service. Posting a newer draft preserved the earlier public revision. The local workerd binary exercised these flows with its latest supported compatibility date, 2026-06-02. Hosted owner and Pages binding acceptance remain pending.
