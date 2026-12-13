# Mobile coverage

Branch `mobile-app`. "Shell" means the screen gets the app bar, tab bar, sheets, type floor and drawer rules, with its desktop layout reflowed. It does not mean the phone pattern in the brief was built.

| Route / surface | What it has on a phone | Status |
| :--- | :--- | :--- |
| Shell: app bar, tab bar, More, search, account | Built new | Done |
| `/clients` list | Cards, FAB | Good |
| `/clients/:id` | Full screen, quick actions, Activity tab | Good |
| `/` overview | Reflow | Usable: no greeting, quick-action chips or agenda card |
| `/call-logs` | Cards, FAB | Good |
| `/call-logs/:id` | Reflow | Usable: second back arrow; player and transcript not redesigned |
| `/appointments` | List, FAB | Usable: no week strip or day agenda |
| `/invoices` + drawer | 2-up tiles, cards, full-screen drawer, 2x2 totals | Good; no pinch-zoom paper view |
| `/claims` + drawers | 2-up tiles, cards, full-screen drawer | Good; stage stepper is the desktop one |
| `/chats` | Existing list/thread navigation | Usable: thread, composer and keyboard not checked |
| `/deals` | Cards | Usable: no stage carousel; Kanban not checked |
| `/tasks` | Cards, FAB | Usable: no grouping, swipe or quick-add |
| `/process` workflow builder | Columns stacked | Usable only for reading the list; editor not checked |
| `/settings/*` | Reflow, chip tabs, drawers full screen | Usable: no grouped settings home |
| `/scribe` | Cards, FAB | Usable: no record-first screen |
| `/reports`, `/services`, `/knowledge-base`, `/web-forms` | Cards, FAB where the page has a primary action | Usable; editors not checked |
| `/login`, `/signup` | Existing responsive screens | Good |
| `/payments`, `/users`, `/profile`, `/automation` | Reflow | Usable |
| `/settings/appearance` | Existing carousel | Loaded in the audit; not reviewed by eye |
| `/admin/*` | Admin shell unchanged | Only `/admin/users` checked |
| `/resources`, `/refer-and-earn`, `/guide`, `/organizations`, `/transactions`, `/tasks/:id`, onboarding, invite, payment, pricing, patient portal (except status), reception | Not checked | Unknown |
| Other drawers and modals | Covered by the shared drawer and modal rules | Not opened one by one |

## Not built
Primitives from the brief: PickerSheet, DateTimeSheet, ActionSheet, SwipeRow, pull-to-refresh, stepper/wizard, KanbanCarousel, AgendaCalendar, ChatLayout, ChartCard, Timeline, long-press selection, bulk action bar, speed dial, standalone FullScreenSheet, skeleton/empty/error states, undo toasts, View Transitions, screen wake lock.
The older `Modal`, `BottomDrawer`, `DrawerShell` and ad-hoc overlays were not merged into one sheet system.
