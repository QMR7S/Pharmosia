# Pharmosia | فارموسيا
Knowledge. Evolved. — المعرفة بمنظور جديد.

Independent Iraqi multi-discipline education marketplace. This repository is separate from all other projects.

## Status
Pre-launch public information website; commercial payments, accounts and protected videos are not active.

## Architecture
Cloudflare Workers static assets + API (planned), D1, private R2, React/TypeScript for future authenticated application, Telegram Bot and Mini App. Initial public site intentionally dependency-free. See docs/MASTER_BLUEPRINT.md.

## Local preview
Run `python3 -m http.server 8080 --directory public` and open http://localhost:8080.

## Security
Never commit API keys, merchant credentials, customer records, course videos or bot tokens. Do not activate real payments until merchant and marketplace settlement approvals are verified.
