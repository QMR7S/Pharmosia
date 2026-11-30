# Pharmosia Prism V2.1 owner decisions

| Decision | Options and risk | Recommendation and effect |
| --- | --- | --- |
| Source artwork | Keep the approved bitmap derivatives, or supply the source vector, transparent logo, 1024px app icon and permission-cleared UI captures. Upscaling or tracing risks changing the mark. | Keep the approved derivatives for staging. Replace them from verified originals when available. |
| Registration | Keep the existing approved-account workflow or approve a new registration policy before changing public copy. | Keep the current closed-registration notice until the owner confirms a change. |
| Legal policies | Approve the bilingual drafts after review, or provide jurisdiction-specific wording. | Confirm responsible entity, complaint contact, data retained and retention schedule, rights, payment status and effective date. Review privacy, content rights and activation terms together. |
| Public catalog | Leave discovery behind sign-in or authorize a minimal public read model. Anonymous publication risks revealing unpublished information. | Approve the proposed contract below before adding any route or returning anonymous data. |
| OAuth QA | Use an approved disposable QA account and authorize the existing ephemeral attempt write, or limit testing to the UI and mocked security suite. | Run the existing OAuth handoff in staging with a named QA account and a recorded cleanup expectation. |
| Native PWA and assistive technology | Use real iPhone/iPad, Android and Windows browser profiles, or hold these acceptance gates for the next physical-device window. | Test update from Phase 1, native install, standalone, offline help and uninstall/reinstall in disposable profiles. Test VoiceOver, TalkBack and NVDA. |
| Production PWA | Preserve the production implicit `/` identity, or approve an explicit migration. Deploying the preview manifest as-is could create a second app. | Preserve `/` and verify an existing installation survives the eventual production deploy. |
| Production origin and SEO | Keep preview/private routes noindex. Choose and verify the canonical production domain and locale URL policy before indexing. | Approve origin and locale paths, then prepare canonical tags, sitemap, hreflang and absolute sharing data for production-only validation. |
| Merge and release | Review the staging candidate and approve separately, or keep PR #3 in draft. | Close the release checklist before merging or changing any production Worker or Git integration. |

## Bilingual policy review draft

| Topic | العربية | English |
| --- | --- | --- |
| Account and access | يستخدم الزائر حسابه الشخصي. يظل الوصول للمعاينة مقصورًا على الحسابات المعتمدة، وتحدد الصلاحيات والتفعيل محتوى المقرر المتاح. | Use your own account. Preview is limited to approved accounts. Account permissions and activation determine course access. |
| Privacy and support | يُستخدم Google لتسجيل الدخول، وتُستخدم ملفات الارتباط للجلسة. تواصل مع الدعم للاستفسار عن بيانات الحساب وتجنب مشاركة كلمات المرور أو الأكواد. | Google sign-in and session cookies support account access. Contact support about account data and keep passwords and codes private. |
| Content rights | شارك فقط المواد التي تملك حق نشرها أو إذنًا بمشاركتها، وأزل البيانات الشخصية من أمثلة التعليم. | Share only materials you own or have permission to publish. Remove personal data from teaching examples. |
| Instructor approval | يُراجع الطلب وعينة الشرح قبل التفعيل، ويُراجع الكورس قبل نشره. | Applications and teaching samples are reviewed before activation. Courses are reviewed before publication. |

These drafts need owner and legal review. Retention, complaint process, rights requests and effective date require confirmed values.

## Proposed catalog contract

A read-only allowlist can expose only approved public discipline identifiers and bilingual titles, and explicitly published course slugs, titles and approved public descriptions. Use an opaque cursor and bounded page size. Exclude draft or disabled entries, account data, contact details, enrollment, private excerpts, paid materials and codes. Return a published empty collection distinctly from request failure. Keep the current sign-in fallback while the contract is pending. The public product canvas currently uses labeled illustration content and makes no catalog requests.

## OAuth QA plan

Confirm the approved account and preview hostname. Use a disposable browser profile, record the sign-in entry, verify the Google destination and preview callback, confirm the expected account state and test logout. Record the result without account identifiers, cookies or tokens. A live OAuth start creates a transient D1 attempt, so run the flow only with explicit approval for this QA step.
