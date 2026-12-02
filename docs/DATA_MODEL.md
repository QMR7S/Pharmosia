# Pharmosia — preview data model (for the one-time migration)

The preview app (`public/app`) runs every role in one browser and keeps its state in
`localStorage` under the `ph.` prefix. Each key below maps to a server table or a field.
The migration plan will be written against this file, and it will run **once, at the end**.
Production D1 is not touched until the owner approves that plan.

Conventions: `cid` = course id, `key` = lesson key inside a course, `by` = user id,
`at` = epoch ms.

## Identity and settings
Live mode (I1): `/api/account/profile` ↔ `ph.user` (name, field→`disc`, university→`uni`, study_year→`stage`,
college, phone); `/api/account/prefs` ↔ `ph.prefs`, `ph.lang`, `ph.theme`, `ph.fs`, `ph.nums`, `ph.goal`,
`ph.autoNext`, `ph.quiet`; `/api/account/notifications` ↔ `ph.nread.<uid>`. Tables: `user_profiles`,
`user_preferences` (JSON, ≤2 KB, whitelisted keys), `notification_reads`.

| Key | Shape | Server target |
|---|---|---|
| `ph.user` | `{ id, name, role, uni, stage, live?, isNew? }` | `users` (live accounts already come from the API) |
| `ph.lang`, `ph.theme` | `'ar'\|'en'`, `'dark'\|'light'` (missing = follow device) | `user_prefs` |
| `ph.prefs`, `ph.quiet`, `ph.remind` | flags and options objects | `user_prefs` |
| `ph.prefs` (Stage 9 fields) | `playSpeed` (1–2), `playQual` ('auto'\|'480'\|'720'\|'1080'), `resume`, `saver`, `aiVoice`, `aiRate`, `motion` ('auto'\|'reduce'), `contrast`, `haptics` | `user_prefs` |
| `ph.autoNext` | boolean | `user_prefs.autoplay_next` |
| `ph.goal`, `ph.goalSet` | daily minutes, boolean | `user_prefs.daily_goal` |
| `ph.nread.<uid>` | `[notificationId]` (last 300) | `notification_reads` |

## Learning
| Key | Shape | Server target |
|---|---|---|
| `ph.enroll` | `{ [cid]: { code, since, ends, done:[key], last? } }` | `enrollments` + `lesson_progress` |
| `ph.pos` | `{ ["cid:key"]: seconds }` resume point | `lesson_progress.position` |
| `ph.dl` | `{ ["cid:key"]: { at, q } }` simulated offline downloads | stays on the device (never synced) |
| `ph.notes` | `{ ["cid:key"]: [{ t, x }] }` time-stamped notes | `lesson_notes` |
| `ph.saved`, `ph.recent` | `[cid]` | `favorites`, `recent_views` |
| `ph.log` | daily study log (minutes, lessons, questions) | `study_log` |
| `ph.qb` | question-bank answers | `qbank_attempts` (question bank is "soon") |

## Lecture interaction (`js/discuss.js` → `PH_DISC`)
Server (I2, `/api/lecture/*`): `ph.disc` → `lesson_threads` + `lesson_replies`; `ph.lqlog` → `lesson_answers`
(picks JSON / text, `correct` computed on the server, self-assessed for short answers); `ph.watch` + `ph.pos` →
`lesson_watch` (position, max, duration, 20-slice map); `ph.notes` → `lesson_notes`; studio `qs` / `ch` / `tools`
→ `lesson_questions` / `lesson_chapters` / `course_tools`. Nudges stay for I3.

| Key | Shape | Server target |
|---|---|---|
| `ph.disc` | `[{ id, cid, key, by, name, k:'q'\|'c', x, at, replies:[{ by:'doc', name, x, at }] }]` | `lesson_threads` + `lesson_replies` |
| `ph.lqlog` | `[{ cid, key, qid, by, pick, ok, at }]` (one per user per question, last 4000) | `lesson_answers` |
| `ph.watch` | `{ ["cid\|key\|by"]: { cid, key, by, max, dur, b:'20 chars of 0/1', at } }` | `watch_stats` (20 slices per lecture) |
| `ph.nudge` | `[{ id, to, cid, x, link, at }]` (last 300) | `notifications` (type `nudge`) |

## Instructor studio (`js/inbox.js` → `PH_INBOX.studio()`)
`ph.studio = { courses: [ { id, t, img (data URL), links, tools, lessons: [...] } ] }`
- `tools = { files, notes, qa, quiz, download, qtypes:['mcq','multi','sa'] }`. The legacy values `tf`/`case` map to `mcq` and `short` maps to `sa`.
- Each lesson holds `qs: [{ id, type:'mcq'|'multi'|'sa', q, opts, ans, why }]` and `ch: [{ t, s }]` (chapters).
- The cover image is a FileReader data URL in the preview. **On migration it uploads to R2 and only the URL is stored.**

Server target: `courses`, `lessons`, `lesson_questions`, `lesson_chapters`, `course_tools`.

## Requests, codes, subscriptions (`PH_INBOX`)
Server (I3): `ph.subs` + `ph.slog` → `subscription_requests` (status sent/accepted/declined/cancelled/issued/activated,
`code_id` → `access_codes`); `ph.reports` → `course_reports`; `ph.nudge` → `user_notifications` (kind `nudge`).

`ph.inbox`, `ph.req`, `ph.subs`, `ph.scodes`, `ph.reports`, `ph.groups`, `ph.exams` →
the existing V06 control tables (see `CODES_V06.md`, `CONTROL_V06.md`).

## AI assistant (`js/assistant.js` → `PH_ASSIST`)
| Key | Shape | Server target |
|---|---|---|
| `ph.aiConvs` | `[{ id, title, at, up, pin, ctx:{cid,key}\|null, msgs:[{ w:'me'\|'ai', t, at, src?, quiz?, fb? }] }]` (last 60) | `ai_conversations` + `ai_messages` |
| `ph.aiCur` | current conversation id | client only |
| `ph.aiUse` | `{ day:'YYYY-MM-DD', n }` (20/day in the preview) | enforced server-side (`ai_usage`) |
| `ph.chat` (old) | single legacy chat, migrated into `aiConvs` on first open | dropped |

Assistant replies in the preview are built locally from the lecture's own data (title,
chapters, questions, the student's progress). The live model call has to go through a
Worker. Keys stay in Worker secrets and are never sent to the client.

## Owner controls (`js/platform.js` → `PH_PLATFORM`, Stage 10)
| Key | Shape | Server target |
|---|---|---|
| `ph.platform` | `{ aiLimit, regStudent, regDoctor, maint:{on,msg}, upd }` | `platform_settings` (owner-only, MFA) |
| `ph.bcast` | `[{ id, at, t, x, aud:'all'\|'student'\|'doctor', disc, k:'info'\|'important', by }]` (last 100) | `announcements` |
| `ph.bseen` | `[broadcastId]` | `announcement_reads` |
| `ph.unireq` | `[{ id, at, name, gov, type, site, disc, by, status:'open'\|'added'\|'declined', note }]` | `university_requests` |
| `ph.unis` | `[{ id, name:[ar,en], city:[ar,en], type, groups }]` | `universities` |
| `ph.ausers` | `{ [contact]: { status:'suspended', note, at } }` | `users.status` + `user_suspensions` |
| `ph.audit` | `[{ at, k, x }]` (last 500, append-only) | `audit_log` (server-written, includes session/MFA identity) |

Server (I4): `ph.platform` → `platform_settings` (+ `platform_setting_changes`); `ph.bcast` → `announcements`
(read state via `notification_reads` id `a:<id>`); `ph.unireq` → `university_requests`; `ph.unis` → `universities`;
`ph.ausers` → existing Control user status; `ph.audit` → `audit_events` / `control_decisions`.

The users list in the owner panel is derived from requests, subscriptions, discussion,
answers and reports, so the preview never invents accounts.

## Export
Settings → Data → "Download a copy of my data" writes `pharmosia-my-data-YYYY-MM-DD.json`. It contains only the signed-in user's own records; the photo is replaced by a placeholder. The live app should offer the same export from the server.

## Migration rules
1. Import preview data only with the owner's approval. Never import fake or sample records (anything labelled "تجريبي") into production.
2. Move images and files to R2; D1 stores references only.
3. Never copy session or role data. Roles come from the server and MFA only.
