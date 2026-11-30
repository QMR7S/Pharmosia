# Pharmosia public website status

| Surface | Confirmed baseline |
| --- | --- |
| Production Worker | `pharmosia` on `pharmosia.mahmoudqmr7s.workers.dev`, version `09327df4-c036-4370-921e-7ee0c2830f0d`. Legacy static manifest starts at `/` with implicit identity. |
| Auth preview Worker | `pharmosia-auth-preview.mahmoudqmr7s.workers.dev`, version `42ab144c-5884-4268-baff-c129f11cbcf5`. Live home matched phase-one head. Manifest ID and entry `/app/`, scope `/`. |
| Candidate | `work/pharmosia-prism-v2`, based on `c62c637` from PR #2. PR #1 is its auth ancestor. Candidate assets work through the preview fallback with the current CSP. |
| Catalog | Existing Learn API and UI require a session. Site presents a sign-in entry and a labeled explanation when public data is unavailable. No catalogue endpoint or anonymous projection was introduced. |
| Brand | Established phase-one icon, app icons and brand art. New public social preview crop. Master vector, 1024px app icon and real product screenshots pending source. |
| Links | All four explicitly approved destinations are centralized. YouTube returned HTTP 200 and its page title was Pharmosia, Instagram required login, Telegram rejected the direct verification request. |

Production HTML and its manifest are served from a different Worker. Do not promote the whole preview branch to production. Review proposed production entry, registration messaging, canonical domain and PWA manifest identity first.
