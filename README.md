# Pharmosia | فارموسيا
Knowledge. Evolved. — المعرفة بمنظور جديد.

Independent Iraqi multi-discipline education marketplace. This repository is separate from all other projects.

## Status
Pre-launch public information website; commercial payments, accounts and protected videos are not active.

## Architecture
Cloudflare Workers static assets + API (planned), D1, private R2, React/TypeScript for future authenticated application, Telegram Bot and Mini App. Initial public site intentionally dependency-free. See docs/MASTER_BLUEPRINT.md.

## Official website (v1.0)
Approved brand identity (Midnight Navy, Aurora Mint, Emerald, Prestige Gold; Tajawal + Inter). Brand fixed on the
left of the header; official app icon with direct **Open platform** and **Install** actions; real, measured
installer (device check, bytes/speed/ETA, pause/resume, SHA-256 verification, home-screen step, system
notification); phone-frame previews; 30-feature catalogue; v1.0 release notes and roadmap; live system status
(`/api/status` Pages Function); journeys; guide center; official community hub; searchable FAQ; full policies
(`policies.html`). Build: `python3 scripts/build.py`. Deploy: docs/DEPLOYMENT.md (Termux script included).

## Local preview
Run `python3 scripts/build.py && python3 -m http.server 8080 --directory public` and open http://localhost:8080 (the `/api/status` measurement only works on Cloudflare Pages).

## Security
Never commit API keys, merchant credentials, customer records, course videos or bot tokens. Do not activate real payments until merchant and marketplace settlement approvals are verified.

## Branches (do not merge them)
| Branch | Contents | On push |
|---|---|---|
| `main` | The official website (this branch) | Cloudflare Pages publishes pharmosia.pages.dev |
| `Cloud-Farmosia` | The platform: server, app, database migrations, tests, Android app, docs | Checks (server + interface tests) |
| `deploy/production` | Copy of Cloud-Farmosia to release | Publishes the platform |

The website and the platform share folder names (`public/`, `database/`, `wrangler.jsonc`), so they live on separate
branches. Website changes go through a pull request into `main`. Do not merge PR #1.

## License

Original source code and project documentation authored by Mahmoud Al-Nuaimi in this repository are licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) and [LICENSE_SCOPE.md](LICENSE_SCOPE.md) for the applicable terms and scope.

The Pharmosia name, brand identity, logos, icons, artwork, other visual assets, and third-party materials are not covered by this code license unless a separate notice expressly says otherwise. No trademark or brand-use rights are granted.
