# Pharmosia promo video | الفيديو الإعلاني

`pharmosia-promo.mp4` is 34 s long, 1920×1080, 30 fps, H.264 + AAC, Arabic (RTL), with an original synthesized soundtrack.

| Time | Scene |
|---|---|
| 0–4.6 s | Logo reveal · Pharmosia فارموسيا · Knowledge. Evolved. |
| 4.6–8.6 s | تعلّم. اكتشف. انمُ مع فارموسيا. |
| 8.6–18.8 s | Inside the app: Home, Discover, Lecture, Progress |
| 18.8–23.8 s | Six key features |
| 23.8–28.2 s | For students and instructors · Arabic/English · browser + Android |
| 28.2–34 s | CTA: open the platform / install the app · pharmosia.pages.dev |

## Edit and re-render
- `promo.html` holds the whole composition. Each motion is a CSS animation on a fixed timeline, so you can edit text, colours and timing there. Open it in a browser to preview it in real time.
- `python3 soundtrack.py` writes `soundtrack.wav` (needs numpy and ffmpeg).
- `node render.js` renders every frame with Playwright/Chromium and encodes `pharmosia-promo.mp4` (needs ffmpeg).
- `node render.js --stills 3.6,12,31` writes PNG stills of single moments.

App screens are illustrative and show sample data, as on the website.
