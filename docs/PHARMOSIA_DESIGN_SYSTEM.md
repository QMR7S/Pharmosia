# Pharmosia Prism design system

The public site combines academic typography, mint accents, midnight surfaces and restrained glass. The adopted palette is Midnight Navy `#080E1D`, Deep Ocean `#14243C`, Emerald `#16CDB3`, Prism Mint `#65EAD7`, Academic Violet `#7056D9`, Academic Gold `#E8C779` and Pearl White `#F5F7FC`.

- `public/site.css` owns semantic color, contrast, spacing, focus, shadow, radius, timing and layering tokens across the public site. Responsive layouts use mobile-first breakpoints at 640, 850 and 950 CSS px.
- The existing local Cairo and Space Grotesk variable subsets are reused. OFL licenses are in `docs/licenses/`. The app and public site share font files, with independent typography and preference keys.
- `scripts/build-public-prism.py` owns the bilingual public templates and shared header, footer, mock interface, tabs, help and install markup. Published HTML is checked in for Workers Assets and the binding-free preview fallback. Run the generator and preview asset sync after edits.
- Glass blur is limited to the navigation, modal and small overlay with a solid fallback. Focus styles are visible, touch controls are at least 44 CSS px and the animation system respects reduced-motion settings.
- The shipped phase-one icon family and brand master artwork were reused. `public/site/social-preview.webp` is a 1200×630 crop of the existing approved brand artwork. The prototype’s crop was excluded. No new vector master or approved 1024px app asset was supplied. Existing `brand.svg` embeds raster artwork.
- Course, student and instructor visuals use illustrative interface markup. The separate app owns authenticated functions and the catalog.

Reference study used Apple for product-first presentation, Linear for compact navigation and Stripe for section rhythm. Notion and Framer informed content grouping and product demos. Starless and Appstar informed device-specific installation guidance.
