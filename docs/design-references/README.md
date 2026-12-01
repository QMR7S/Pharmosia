# Design references

Images supplied by the project owner as visual direction for Pharmosia. They are inspiration only. Use the approved brand (logo, colours `#0C1928 #52E5C5 #159D89 #F4F7FA #D8B477 #8EA3B7`, Tajawal/Inter) and never copy third-party logos, names or photos.

## How each pattern is used in the build
| Pattern in the references | Where it is used in Pharmosia |
|---|---|
| Frosted-glass cards on deep teal / desert scene | Card surfaces (`.glass`), dark theme ground |
| Glowing status pills (In progress, Done, Blocked…) | Course, request and code statuses (`.pill` + `k-*` colours) |
| Vertical glowing stepper (Cart → Payment → Confirmation) | Instructor journey: account → join request → review → annual code → courses |
| Horizontal progress with checkmarks ("You're almost there") | Sign-up progress bar |
| "Choose offer type" cards with icon tile + arrow | Account-type choice (student / instructor) |
| Alerts with a coloured edge bar (Warning, Success, Info, Loading) | All inline notices — no pop-ups |
| Morning / Midday / Evening timeline | Live sessions of the day (student home, Stage 2) |
| Upload card with progress | Instructor uploads and document submission |
| Collapsible sidebar (icons ↔ labels), active glow bar | Platform navigation on desktop |
| Floating / dock bottom bars (tips: 4–5 items, 48 px targets, clear active state) | Mobile app navigation |
| Dashboard tiles (calendar, schedule, tasks, focus timer) | Student and instructor dashboards |
| Chat list with unread badges | Notifications and messages |
| Context menu with quick actions | Rendered as an **inline drop-down list** (owner prefers no floating menus) |

## Owner rules for interactions
- Lists and menus open as inline drop-downs that push content down — no floating pop-ups or modal dialogs.
- Language and theme follow the device automatically and can be switched with one tap.
- Switching language keeps the layout in place; only the text changes.
- Profile photo is optional: a default avatar is used until changed in account settings.
- Touch feedback: press states, ripple, light haptics (where supported), swipe between steps.
