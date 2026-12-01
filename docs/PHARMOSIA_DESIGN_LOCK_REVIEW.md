# Pharmosia Prism design-lock review

The approved source is `baseline/earlier-preview.html` in the Stage 27 pack. It is byte-identical to the page inside the supplied Smoked Glass ZIP. The checksum manifest validated all 82 entries. The review route is `/design-lock/` on the existing Pages work-branch preview. It is scoped to the review and excluded from the generated authenticated Worker fallback.

## Integration and source choices

- The review imports the original HTML structure, section order, bilingual copy, custom inline SVG, gradients, glass surfaces and layout rules. It uses the original logo variants and the original Alexandria and Inter fonts served locally. The approved social vector artwork is also served locally under the existing CSP.
- The original dark and light canvas values are `#101218` and `#e9edf4`. The Stage 27 component prototype and the previous engineering branch use `#0b1420` and `#e5ebf2`. Glass R2 and R3 are material demonstrations with different transparency, blur and depth controls. Their palette and material controls have not been treated as a replacement for the Smoked Glass home page.
- Current Stage 27 announcements and content filters hook into the existing published-content endpoint. The illustrative fixed dashboard progress is hidden. The installation UI shows indeterminate Liquid Progress only while the browser is handling a native request. Installation guides open inline and the verified preview application is at the existing app route.
- The original 320 px navbar and social cards exceed the viewport. The review allows the brand text and social handles to wrap at this width while retaining the original control order and grid.
- The original privacy and terms cards point to the existing public routes rather than republishing prototype policy copy. Legal approval for production is separate.
- Current Admin Studio remains independent and uses the existing owner credential, TOTP, recovery and step-up flows. It has no visitor-facing entry point. Its comparison uses a local protected fixture and the Stage 27 Studio mockup.

## Release gate

Review the original and the implementation at the same viewport and language/appearance before applying the review route to the Pages root. The current branch homepage includes an expanded product tour and student/instructor journeys with no matching placement in the approved Smoked Glass page. Keep those existing routes available and obtain owner approval for their placement in the approved shell before a root switchover.

A rollback for this review can return to the previous immutable preview or revert the review commit. A production release requires explicit approval, a hosted owner verification, approved policy and feature contents, and verified install and upgrade behavior. The Stage 27 secure Admin Worker uses an isolated D1 and requires confirmation of the account's Workers Free plan and owner-secret enrollment before release. See [owner enrollment](OWNER_AUTH_PREVIEW.md).
