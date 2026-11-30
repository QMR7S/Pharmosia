# Pharmosia Prism V2 QA report

The original public production and auth preview Workers are distinct. Read-only recovery established that the phase-one branch HTML matched the existing main view on the auth preview host. The standalone handoff was preserved and tested as a design reference.

## Delivery audit

| Item | State | Evidence or remaining decision |
| --- | --- | --- |
| Public redesign | Implemented and browser-tested | Site navigation, hero, academic sections, two journeys, public help, installation and footer are integrated in the original project. |
| Content and routes | Bilingual and browser-tested | Ten new public information routes. Catalog requires sign-in. Preview application and approved-account policy are stated. |
| Branding | Implemented using existing official artwork | Local licensed typefaces, phase-one icons and a derivative share image. Original 1024px asset, true vector master and sanitized real app screenshots need approved sources. |
| Language and theme | Verified for tested desktop/mobile cases | Early preferences, CSS-selected locale, direct toggles, stored choice and system restoration. |
| Public cache | Tested locally | No account/API response cached; native install and update from prior deployment still pending. |
| Legal | Interim copy and reviewed paths | Owner/legal review of terms, privacy, content rights and retention required before production acceptance. |
| SEO and sharing | Preview indexing disabled | Local scores in test evidence. Canonical, production sitemap, locale indexing and platform share rendering await approved production origin. |
| Security | Local regression passed | Existing auth source unchanged, header and cache checks passed. Live authenticated flows and independent security review remain pending. |
| Release | Draft PR #3 | GitHub branch `work/pharmosia-prism-v2`, stacked on `work/pharmosia-phase-1`. No candidate deployed to either Worker. |

See `PHARMOSIA_TEST_EVIDENCE.md` for numbers, `PHARMOSIA_REQUIREMENTS_MATRIX.json` for individual status and remaining issues, `PHARMOSIA_HANDOFF.md` for reproducibility, `PHARMOSIA_RELEASE_NOTES.md` for recovery and `PHARMOSIA_NEXT_STEPS.md` for the continuation prompt.

The requirement percentage counts individually verified registry entries. It does not infer verification from section headers, estimates, partial states or implementation alone.

## RC final audit — `78df68e`

The browser showed Phase 1 on the live preview. The candidate below was reviewed locally through the existing Worker fallback in both languages and themes. See the screenshots and raw reports beside the QA summary and the links in `PHARMOSIA_TEST_EVIDENCE.md`.

| Public surface | Verified in the current round | Outstanding |
| --- | --- | --- |
| Navigation | Keyboard skip, modal Escape and Back, existing section anchors and short landscape flow | Physical safe areas and screen readers |
| Hero | Balanced language-specific heading, four locale/theme variants and 200% narrow reflow | Owner visual acceptance |
| Product showcase | Nine labeled demo panels, keyboard and simulated touch, scoped horizontal scrolling | Permission-cleared product captures |
| Academic ecosystem | Signed-in catalog entry, accessible public copy and no public catalog exposure in the source diff | Approved public data contract before live loading, empty, and error states |
| Students and instructors | Existing signup URLs and role parameter respond, documented current access policy | Authenticated OAuth handoff on the deployed candidate |
| How it works | Both journeys, current registration policy and localized layout | Owner review of intended launch policy |
| Trust and security | Local public headers and cache isolation, auth regression | Live Prism header checks and legal review |
| Installation | Prompt feedback, profiles and synthetic cache update, 11 offline public pages | Native installs and migration from the deployed preview and production identities |
| Help | Search, categories, missing result and direct FAQ anchors | Live deployment smoke |
| Footer and legal pages | Bilingual views and internal route health, official link configuration and YouTube destination | Instagram and Telegram destinations, approval of legal text |

The acceptance status is a draft release candidate. Approval for staging is the next runnable release gate.
