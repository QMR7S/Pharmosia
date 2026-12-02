# Pharmosia | فارموسيا
Knowledge. Evolved. — المعرفة بمنظور جديد.

Independent Iraqi multi-discipline education marketplace. This repository is separate from all other projects.

## Status
Pre-launch public information website; commercial payments, accounts and protected videos are not active.

## Architecture
Cloudflare Workers static assets + API (planned), D1, private R2, React/TypeScript for future authenticated application, Telegram Bot and Mini App. Initial public site intentionally dependency-free. See docs/MASTER_BLUEPRINT.md.

## Official website (v4.0)
Obsidian Prism design: app icon with direct **Open platform** and **Install** actions, a measured installer
(real bytes, speed, ETA, pause/resume, SHA-256 verification), illustrative previews, features, updates
timeline, student/instructor journeys, activation and install instructions, official channels, FAQ,
policy guide, Arabic/English and dark/light themes. Build with `python3 scripts/build.py`; see docs/DEPLOYMENT.md.

## Local preview
Run `python3 scripts/build.py && python3 -m http.server 8080 --directory public` and open http://localhost:8080.

## Security
Never commit API keys, merchant credentials, customer records, course videos or bot tokens. Do not activate real payments until merchant and marketplace settlement approvals are verified.
