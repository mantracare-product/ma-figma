# Numbers, Limits, Org Drawer and Product Analytics

Product doc for a **frontend-only clickable prototype** with mock data. No real telephony or provider integration.

Anything marked **Assumption** is standard practice chosen by product, not a rule found in the code. All limit values are Assumptions unless a file is cited.

---

## 1. Journeys

### 1.1 Admin journeys (platform team)

**A-J1. Spot an organization at risk**
1. Opens **Limits & Health** (read-only). Organizations are sorted worst first: At limit, Warning, Healthy.
2. Sees which limit is high (for example, concurrent calls 9 of 10).
3. Clicks the row. The organization drawer opens on the **Integrations** tab.
4. Reviews concurrency and queued calls (and the **Calls** tab), then raises the limit or leaves it.

**A-J2. Set limits for an organization**
1. Opens the organization drawer → **Integrations** → **Numbers** (from the Organizations page or from Limits & Health) and clicks **Edit limits**.
2. Changes a value and saves.
3. The user side, the health status and analytics update at once. The change is written to Audit Logs.

**A-J3. Handle a spam-flagged number**
1. Opens **Numbers** and filters by **Flagged spam**.
2. Opens the number. Sees the organization, linked agents and recent answer rate.
3. If auto-replace is on, sees which spare number took its place. If off, clicks **Replace**.
4. Later clears the flag, or releases the number.

**A-J4. Release a number**
1. Opens **Numbers**, from a user's release request or the row menu.
2. Clicks **Release**. The system checks linked agents, active and scheduled calls, and the provider.
3. If blocked, sees every reason and a way to fix each one.
4. If clear, confirms. The number moves to Released and leaves the user's list.

**A-J5. Assign a number**
1. Picks an unassigned number, chooses an organization, saves.
2. The number appears on that organization's Numbers screen and drawer.

**A-J6. Review the whole product**
1. Opens **Product Analytics** → Calls, Numbers or Integrations.
2. Compares organizations.
3. Clicks an organization row to open its drawer on the matching tab. Totals match.

### 1.2 User journeys (organization user)

**U-J1. Check my numbers and limits**
1. Opens **Numbers**.
2. Sees each number's status, rotation and calls.
3. A flagged number shows a warning and says outbound calls are using other numbers.
4. Sees current usage and each limit value. They cannot be edited.

**U-J2. Ask to release a number**
1. Clicks **Request release**, gives a reason, submits.
2. The row shows "Release requested". The request can be cancelled until an admin acts.
3. Sees Approved (number gone, in history) or Rejected (with the admin's reason).

**U-J3. Work near or at a limit**
1. At 80%, a warning banner shows on **Calls** and **Numbers**.
2. At 100%, new outbound calls show as **Queued** and go out when capacity frees up.
3. Inbound calls still connect and carry an **Over limit** flag.

**U-J4. Turn tools on for a workflow**
1. Opens a workflow and chooses **Tools**.
2. Toggles "Check appointment availability" on.
3. The same tool can be turned on in other workflows. Each workflow keeps its own setting.

---

## 2. Goals and users

**Goals**
- Admins see and control numbers and call limits per organization before a carrier restricts an account.
- Users know which numbers they have and why a call is waiting.
- Organization totals and product totals always agree.
- A reviewer can click through every scenario without a backend.

**Users**
- **Platform admin**: Mantra staff in `/admin`. Assigns and releases numbers, sets limits, reviews all organizations.
- **Organization admin**: manages their workflows and tools, requests number release.
- **Organization staff**: views numbers and calls. (**Assumption**: the two organization roles.)

---

## 3. Screen inventory

| # | Screen | New or existing | Route | Navigation | Who sees it |
|---|---|---|---|---|---|
| S1 | Numbers (admin) | Extend | `/admin/integrations/telephony?tab=numbers` | Admin → Integrations → Telephony | Admin |
| S2 | Limits & Health | New | `/admin/limits` | Admin → Corporate, under Organizations | Admin |
| S3 | Org drawer: Calls tab | New tab | `/admin/organizations` | Drawer | Admin |
| S4 | Org drawer: Integrations tab | New tab | `/admin/organizations` | Drawer | Admin |
| S5 | Analytics: Calls | Extend | `/admin/product-analytics/calls` | Admin → Product Analytics | Admin |
| S6 | Analytics: Numbers | New | `/admin/product-analytics/numbers` | Admin → Product Analytics | Admin |
| S7 | Analytics: Integrations | New | `/admin/product-analytics/integrations` | Admin → Product Analytics | Admin |
| S8 | Numbers (user) | New | `/numbers` | Sidebar, under Calls | Org admin, staff |
| S8a | Settings → Telephony | Change | `/settings` | Settings → Telephony | Org admin, staff |
| S9 | Calls: limit banner and queue | Extend | `/calls` | Sidebar → Calls | Org admin, staff |
| S10 | Workflow tools | New drawer | `/process`, `/admin/workflows` | Workflow menu → Tools | Org admin, admin |

**Assumptions:** S2 is its own screen so limits can be compared across organizations. S8 is its own page instead of another section inside Settings; Settings → Telephony links to it.

---

## 4. Screen specs

### 4.0 Shared rules for every screen

**Components to reuse**
- `PageHeader`, `PageTopBar` (search, filters, export, primary action): `src/app/components/layout/`
- `TableComponent` (columns, row actions, pagination, empty, `isLoading`)
- `DrawerShell` (right drawers), `Modal` (confirmations and errors)
- `MetricCapsuleRow` (KPI cards), `PillTabs` (sub-tabs), `Tooltip`, `Button`, `switch`
- `recharts` (as in `AdminAnalyticsCalls.tsx`), `sonner` toasts

**Style:** follow `DESIGN.md`. Use theme tokens, no hard-coded colors, `tabular-nums` for numbers. Status always shows text, not color alone.

**States** (each screen lists only its own wording)
- Loading: table skeleton (`isLoading`) and placeholder KPI cards.
- Error: "Couldn't load {thing}." with **Retry**.
- Empty: a title, one line of help, and an action where one makes sense.
- **Assumption:** because data is mock, `?state=loading` or `?state=error` in the URL forces these states for review.

**Health badges:** Healthy (under 80%), Warning (80–99%), At limit (100% or more). The badge uses the four call limits only. Average call time is not part of it.

### S1. Numbers (admin)

```
[Header: Telephony]                      [Providers | Numbers]
[KPI: Total] [Assigned] [Unassigned] [Flagged spam] [Release requests]
[Search] [Org] [Provider] [Country] [Status]     [Export] [+ Add Number]
[Table ................................................................]
```

- **KPI cards:** as above. Clicking one filters the table.
- **Charts:** none (trends are on S6).
- **Columns:** Number, Country, Provider, Org ID, Organization, Status, Reputation, Rotation (On/Off), Linked agents (count), Outbound calls (7d), Answer rate (7d), Target countries.
- **Filters:** organization, provider, country, status (Unassigned, Assigned, Release requested, Released), reputation (Clean, Flagged). Released is hidden by default.
- Rotation is shown here but edited only in the organization drawer.
- **Row actions:** View details, Assign / Reassign, Edit target countries, Flag as spam / Clear flag, Replace, Release. Release requests also get **Reject request**.
- **Drawers and modals**
  - Number details (`DrawerShell`): status, organization, linked agents and workflows, rotation, 30-day calls, history.
  - Release (`Modal`), step 1: checks. Step 2: "Release {number}? It goes back to {provider}. You cannot undo this." with a required checkbox. Buttons: **Cancel**, **Release number**.
  - Release blocked (`Modal`): lists every blocker with a fix link (section 8).
  - Replace: pick a spare from the unassigned pool, same country.
  - Reject request: reason is required.
- **Empty:** "No numbers yet. Add a number to start assigning." **Error:** "Couldn't load numbers."

### S2. Limits & Health (read-only)

```
[Header: Limits & Health]
[KPI: Orgs at limit] [Orgs in warning] [Live calls] [Queued calls]
[Search] [Health] [Limit type]                          [Export]
[Table: one row per organization, worst first]
```

- **Columns:** Org ID, Organization, Health, Concurrent (now / limit), Last 10 min, Last 30 min, Today, Average call time (today / alert), Queued, Inbound over limit (today).
- Usage cells show "8 / 10" with a small bar. Average call time shows the value and an **Above alert** tag when over 6 min.
- **Actions:** row click or **Open organization** opens the drawer on Integrations → Numbers. Export CSV. Nothing is edited here.
- **Charts:** none.
- **Empty:** "No organizations match these filters." **Error:** "Couldn't load limits."

### S3. Org drawer → Calls tab

```
[Summary | Orders & Subscription | Support | Calls | Integrations]
[KPI: Calls made] [Total calls] [Live now] [Peak concurrency] [Avg call time] [Queued]
[Chart: calls by day (inbound / outbound)] [Chart: peak concurrency vs limit]
[Search] [Date] [Direction] [Status] [Number] [Flag]        [Export]
[Call log table]
```

- **Columns:** Call ID, Date and time, Direction, From, To, Number used, Workflow or agent, Status, Duration, Flag (Over limit).
- **Statuses:** Completed, No answer, Busy, Failed, In progress, Queued, Scheduled.
- **Filters:** date (Today, 7 days, 30 days), direction, status, number, flag.
- **Actions:** open call detail (read-only drawer), export CSV.
- **Empty:** "No calls yet for this organization." **Error:** "Couldn't load calls."
- The drawer is widened for tables if needed (`DrawerShell` `width`).

### S4. Org drawer → Integrations tab

Sub-tabs (`PillTabs`): **Overview**, **Numbers**, **Logs**.

```
Overview: [KPI: Integrations used] [Accounts] [Events 7d] [Error rate]
          [Table: integration, accounts, status, last sync, events 7d, errors 7d]
          [Chart: events and errors by day]
Numbers:  [KPI: Assigned] [In rotation] [Flagged] [Concurrent now / limit]
          [Rotation settings card]  [Call limits card]
          [Table: assigned numbers]                     [+ Assign number]
Logs:     [Search] [Integration] [Status] [Date]
          [Table: time, integration, account, action, status, latency, message]
```

- **Rotation settings card:** **Rotate outbound numbers** (on/off), pool members (checkbox list), **Replace flagged numbers automatically** (on/off).
- **Call limits card:** all five limits with current usage, and **Edit limits**. This and the rotation card are the only places to change these settings.
- **Edit limits drawer:** five fields (section 7), current usage beside each, default shown as hint. Whole numbers only, minimum 1. **Reset to defaults** is here. If a new value is below current usage: "Current usage is above this value. New outbound calls will queue."
- **Number metrics** (table columns): status, reputation, outbound calls 7d, answer rate 7d, last used.
- **Actions:** assign, unassign, release (same flow as S1), flag, open account detail.
- **Empty:** "No integrations connected." / "No numbers assigned." with **Assign number**. / "No logs in this period."
- **Error:** "Couldn't load integrations."

### S5. Analytics: Calls (extend existing)

- Keep the current layout in `AdminAnalyticsCalls.tsx`. Replace its fixed baseline data with the shared store.
- **KPI cards:** Total calls, Calls made, Completed, Failed, Avg call time, Peak concurrency, Queued.
- **Charts:** calls by day, status split, peak concurrency by day.
- **Columns:** Org ID, Organization, Total, Inbound, Outbound, Completed, No answer, Failed, Queued, Avg duration, Completion rate, Health.
- **Filters:** organization, date. **Actions:** export, row click opens drawer Calls tab.
- **Empty:** "No calls in this period."

### S6. Analytics: Numbers

```
[KPI: Total] [Assigned] [Flagged] [Spam rate] [Released 30d] [Open requests]
[Chart: numbers by status] [Chart: flagged numbers by provider]
[Table by organization]
```

- **Columns:** Org ID, Organization, Assigned, In rotation, Flagged, Spam rate, Outbound calls 7d, Answer rate 7d.
- **Filters:** organization, provider, country, date. **Actions:** export, row click opens drawer Integrations → Numbers.
- **Empty:** "No numbers assigned to any organization."

### S7. Analytics: Integrations

```
[KPI: Integrations in use] [Accounts] [Orgs connected] [Events] [Error rate]
[Chart: events and errors by day] [Chart: accounts per integration]
[Table by integration]  [Table by organization]
```

- **By integration:** Integration, Organizations, Accounts, Events, Errors, Error rate, Avg latency.
- **By organization:** Org ID, Organization, Integrations, Accounts, Events, Error rate.
- **Filters:** organization, integration, date. **Actions:** export, row click opens drawer Integrations tab.
- The existing `/admin/integrations` page keeps its on/off controls. Its organization lists, logs and charts read the shared store too, so numbers agree.
- **Empty:** "No integrations connected yet."

### S8. Numbers (user)

```
[Header: Numbers]
[Limit banner, only when at 80% or more]
[KPI: My numbers] [In rotation] [Flagged]
[Usage and limits card (read-only)]
[Search] [Status]
[Table]
```

- **Usage and limits card:** Concurrent calls, Last 10 minutes, Last 30 minutes, Calls today (each "used / limit"), Average call time (value and alert). No edit controls.
- **Columns:** Number, Country, Direction, Status, Reputation, In rotation, Used by (agents and workflows), Calls 7d, Answer rate 7d.
- **Actions:** View details; **Request release** and **Cancel request** (org admin only). No release, assign or flag actions.
- **Request modal:** reason (required). "An admin will review this. The number keeps working until then."
- **No Add or Buy action.** Numbers are added and assigned by platform admins.
- **Empty:** "No numbers assigned yet. Contact support to get a number."
- **Error:** "Couldn't load your numbers."

### S9. Calls page: limit banner and queue

- Banner above the existing table, using the messages in section 7.
- The same read-only **Usage and limits card** as S8.
- Call table gains the **Queued** status and the **Over limit** flag.
- Queued row actions: **Cancel**.
- The existing table columns stay. Its data moves to the shared store.

### S8a. Settings → Telephony (change to existing screen)

- **Delete** on a number row becomes **Request release**, with the same modal and "Release requested" state as S8. It is shown to org admins only. Test numbers keep no action, as today.
- **Add Number** and **Buy Number** are removed for organization users (**Assumption**: admin-only release needs admin-only adding, so numbers have one owner). The space shows: "Numbers are added by the Mantra team. Contact support."
- Admins add numbers from S1 (**Add Number**) and assign them.
- Editing routing (priority, countries, workflows, on/off) stays as it is.

### S10. Workflow tools

```
[Drawer: Tools for "{workflow}"]
[Search tools]
[Tool name, description, "Used in 3 workflows"]            [toggle]
```

- **Tool list** (**Assumption**, except appointment check which you asked for): Check appointment availability, Book appointment, Reschedule or cancel appointment, Look up patient record, Send SMS confirmation.
- One shared catalog. On or off is stored per workflow. Default is off.
- Changes save at once with a toast: "{Tool} turned on for {workflow}."
- Admin templates set the default for new copies. Later template changes do not overwrite an organization's choice (**Assumption**).
- Applies to call workflows only. Chat agents are out of scope.
- **Empty:** "No tools available." **Error:** "Couldn't save. Try again."

---

## 5. Current state audit

| Screen | Route and component | Shows | Data | Gap |
|---|---|---|---|---|
| Organizations | `/admin/organizations`, `pages/Organizations.tsx` | Organization list, opens drawer | localStorage seed | No limits |
| Org drawer | `components/admin/AdminOrgDetailDrawer.tsx` | Summary, Orders & Subscription, Support | localStorage stores | No Calls or Integrations tab |
| Admin telephony | `/admin/integrations/telephony`, `pages/admin/AdminTelephony.tsx` | Providers, numbers, assign, release | `lib/telephonyAdminStore.ts` (mock) | No spam, rotation, release checks or errors |
| Admin integrations | `/admin/integrations`, `AdminIntegrations.tsx` | Platform integration health, orgs, logs | `lib/adminIntegrationsStore.ts` (generated) | No per-organization view |
| Analytics: Calls | `/admin/product-analytics/calls`, `AdminAnalyticsCalls.tsx` | Cross-org call stats | `lib/callsAnalyticsService.ts` (fixed baseline) | Not from call records |
| Analytics: Overview, Org usage | `/admin/product-analytics/*` (not in sidebar) | KPIs | `lib/productAnalyticsStore.ts` (hardcoded) | Totals match nothing |
| Agents | `/admin/chat-agents`, `AdminChatAgents.tsx` | Agent templates | Local mock | Not affected |
| User calls | `/calls`, `pages/CallLogs.tsx` | Call log, call agents | Hardcoded rows and `lib/processLogsStore.ts` | No queue or limits |
| User numbers | Settings → Telephony, `pages/Settings.tsx` | Add, edit, delete numbers | `lib/telephonyNumbersStore.ts` | Delete has no confirmation (`Settings.tsx:2508`) |
| Workflows | `/process`, `/admin/workflows` | Stages, steps, call settings | localStorage stores | No tools |

`AdminPhoneNumbers.tsx`, `AdminCallLogs.tsx` and `AdminTelephonyProviders.tsx` are imported in `routes.tsx` but not routed. Paths above are under `src/app/` or `src/`.

**Gap table**

| Requirement | Status | Files |
|---|---|---|
| R1 Number management | Partial | `AdminTelephony.tsx`, `telephonyAdminStore.ts`, `Settings.tsx` |
| R2 Workflow tool toggles | Missing | none |
| R3 Organization limits | Missing (only a per-call cap, default 15 min, `ProcessTemplateContext.tsx`) | `CallSettingsSections.tsx` |
| R4 Drawer Calls tab | Missing | `AdminOrgDetailDrawer.tsx` |
| R5 Drawer Integrations tab | Missing | `AdminOrgDetailDrawer.tsx` |
| R6 Cross-org analytics | Partial (calls only) | `AdminAnalyticsCalls.tsx` |

**Data problems the shared store fixes:** admin and user numbers are stored separately, and organization IDs differ between stores (Eye Mantra is `org-1` in telephony and `eye-mantra` in analytics).

---

## 6. Metrics dictionary

Source is always the shared mock store. "Org" = one organization, "Product" = all organizations. Product value = the same formula over all records.

| Metric | Meaning | Formula | Records | Level | Grain | Alert |
|---|---|---|---|---|---|---|
| Total calls | Calls that reached the line | count, excluding Queued and Scheduled | calls | Both | Today, 7d, 30d | none |
| Calls made | Outbound calls placed | Total calls where direction is outbound | calls | Both | same | none |
| Completed | Calls that connected and finished | count status Completed | calls | Both | same | none |
| Completion rate | Share that completed | Completed ÷ (Total − In progress) | calls | Both | same | none |
| Answer rate | Outbound calls picked up | completed outbound ÷ finished outbound | calls | Both, and per number | 7d | none |
| Average call time | Typical length | sum of completed durations ÷ Completed | calls | Both | Today, 7d, 30d | Today above the org alert value |
| Live calls | Calls happening now | count status In progress | calls | Both | Now | vs concurrency limit |
| Peak concurrency | Most calls at once | highest number of overlapping calls | call start and end | Both (product = platform-wide overlap) | Per day | vs concurrency limit (org) |
| Calls in 10 / 30 min | Outbound pace | outbound calls started in the window | calls | Both | Rolling | vs window limit |
| Calls today | Daily volume | Total calls started today | calls | Both | Day | vs daily limit |
| Queued | Outbound calls waiting | count status Queued | calls | Both | Now | none |
| Inbound over limit | Inbound calls taken while at a limit | count inbound with Over limit flag | calls | Both | Today | none |
| Assigned numbers | Numbers held | count assigned, not released | numbers | Both | Now | none |
| In rotation | Numbers in the outbound pool | count with rotation on and reputation Clean | numbers | Both | Now | none |
| Flagged numbers | Marked as spam | count reputation Flagged | numbers | Both | Now | 1 or more |
| Spam rate | Share flagged | Flagged ÷ Assigned | numbers | Both | Now | none |
| Released | Numbers given back | count released in period | number events | Product | 30d | none |
| Open release requests | Waiting on admin | count pending | requests | Product | Now | none |
| Integrations used | Distinct integrations connected | count distinct integration per scope | accounts | Both | Now | none |
| Accounts | Connected accounts | count accounts | accounts | Both | Now | none |
| Events | Integration actions logged | count events | events | Both | 7d, 30d | none |
| Error rate | Share that failed | error events ÷ events | events | Both | 7d | 5% or more (**Assumption**) |
| Avg latency | Typical response time | mean latency | events | Product, per integration | 7d | none |

"Today" uses the viewer's local calendar day (**Assumption**).

---

## 7. Limits and health checks

All defaults are **Assumptions** for the prototype. Real carrier and voice provider limits are unknown.

| Limit | Counts | Who sets | Default | Warning at | At the limit |
|---|---|---|---|---|---|
| Concurrent calls | inbound + outbound, now | Admin | 10 | 8 | Queue outbound, flag inbound |
| Calls per 10 minutes | outbound | Admin | 60 | 48 | Queue outbound |
| Calls per 30 minutes | outbound | Admin | 150 | 120 | Queue outbound |
| Max calls per day | inbound + outbound | Admin | 500 | 400 | Queue outbound, flag inbound |
| Average call time alert | completed calls today | Admin | 6 min | No warning | Alert only when above 6 min. Nothing is queued or cut |

- The **per-call cap** (default 15 min, already in workflow settings) is separate and unchanged.
- Organization health is the worst of the four call limits. Average call time never changes the badge.
- Queued calls go out oldest first when every limit has room. Daily-limit queues wait until the next day and respect calling hours (**Assumption**).
- A flagged inbound call connects normally.

**Messages**

| Case | User side | Admin side |
|---|---|---|
| Near | "You're close to your {limit} limit ({used} of {max})." | "{Org} is at {percent}% of {limit}." |
| At limit | "{Limit} limit reached. New outbound calls are queued. Inbound calls still connect." | "{Org} reached {limit}. {n} calls queued." |
| 10 or 30 min | "Calling is paced to protect your numbers. {n} calls are queued." | "{Org} reached {limit}. {n} calls queued." |
| Average time | "Average call time today is {value}, above the {max} alert." | "{Org} average call time is {value} (alert {max})." |

In the prototype the admin message is an on-screen badge or banner, not an email or push.

---

## 8. Number lifecycle

**Stored values:** ownership (Unassigned, Assigned, Released), reputation (Clean, Flagged), in rotation (yes/no), release request (none, pending, rejected).

**Badge shown, first match wins:** Released → Flagged spam → Release requested → Rotating → Assigned → Unassigned. (The code's "Suspended" status is not used here.)

| From | Action | To | Who |
|---|---|---|---|
| Unassigned | Assign | Assigned | Admin |
| Assigned | Unassign | Unassigned | Admin |
| Assigned | Turn rotation on | Rotating | Admin |
| Rotating | Turn rotation off | Assigned | Admin |
| Assigned or Rotating | Flag as spam | Flagged spam (leaves pool) | Admin |
| Flagged spam | Clear flag | Assigned or previous rotation setting | Admin |
| Assigned | Request release | Release requested | Org admin |
| Release requested | Cancel, or Reject | Assigned | Org admin, or Admin |
| Any owned or Unassigned | Release (checks pass) | Released (final) | Admin |

**Rotation** (**Assumption**)
- Round-robin over the pool: assigned, Clean, rotation on, and allowed for the destination country.
- If a workflow or agent names specific numbers, rotate only within those.
- Auto-replace: when a number is flagged, a same-country unassigned number is assigned and takes its place in the pool and in linked agents. If there is none: "No spare number in {country}. Add one to keep the pool size."
- A flagged number still receives inbound calls. If no Clean number is left, outbound calls queue.

**Release preconditions:** not linked to an agent or workflow; no active, queued or scheduled calls; provider confirms.

| Code | When | Message | Fix shown |
|---|---|---|---|
| REL-1 | Linked to agent or workflow | "This number is used by {names}. Remove it from them before releasing." | Links to each |
| REL-2 | Active calls | "{n} call(s) are active on this number. Try again when they end." | View calls |
| REL-3 | Scheduled or queued calls | "{n} scheduled or queued call(s) use this number. Cancel or move them first." | View calls |
| REL-4 | Provider failure | "{Provider} did not confirm the release. The number is still assigned and billing continues." | Retry |

REL-1 to REL-3 are checked together and all shown at once. REL-4 can only appear after confirmation. It is simulated by a flag on one mock number.

---

## 9. Data requirements (mock store)

One store, `src/lib/platformStore` (name is a proposal). One organization ID everywhere: the `id` already used by `OrganizationContext` (`demo`, `1`, `2`, `3`, `4`).

| Record | Fields |
|---|---|
| Number | id, number, country, provider, direction, orgId, reputation, inRotation, targetCountries, releaseRequest, releasedAt, simulateReleaseFailure, history |
| Call | id, orgId, numberId, direction, from, to, status, startedAt, endedAt, scheduledAt, workflowId, agentId, overLimit |
| Limits | orgId, concurrent, per10Min, per30Min, perDay, avgCallAlertSec |
| Rotation settings | orgId, enabled, autoReplace |
| Integration account | id, orgId, integrationId, label, status, connectedAt, lastSyncAt |
| Integration event | id, orgId, integrationId, accountId, time, action, status, latencyMs, message |
| Tool | id, name, description |
| Workflow tool | workflowId, toolId, enabled |

Live calls, rates and health are **always calculated**, never stored.

**Behavior**
- Seed data is generated the same way every time. Only user changes are saved in localStorage.
- Seed call times are relative to now, so "near limit" stays near limit whenever it is opened.
- A change event refreshes every open screen and other browser tabs.
- Admin changes are written to the existing audit log (`lib/auditLogsStore.ts`).

**Not captured today:** reputation, rotation, release requests, limits, queued status, over-limit flag, linked IDs on calls, integration accounts and events per organization, tools.

**Mock scenarios**

All five organizations appear on the Organizations page (ORG-0001 to ORG-0005) and open in the drawer. The page's saved list has only the first three today, so the other two are added to it.

| Organization | ID | Scenario |
|---|---|---|
| Demo Mantra Care | `demo` | One flagged number; release blocked by agent, by calls, and by provider; one number that releases cleanly |
| Heart Care Clinic | `1` | Healthy |
| Zenith Wellness & Yoga | `2` | Near limit (8 of 10 concurrent) |
| Skyline Realty Group | `3` | At limit, with queued and over-limit calls |
| Apex Auto Care | `4` | Empty: no numbers, calls or integrations |

The unassigned pool holds a few spare numbers. Eye Mantra, which appears only in the telephony seed, is dropped from these screens (**Assumption**).

---

## 10. Permissions

| Action | SystemAdmin | SupportSpecialist | Other admin roles | Org admin | Org staff |
|---|---|---|---|---|---|
| View numbers | Yes | Yes | View | Own org | Own org |
| Assign, flag, rotation | Yes | Yes | No | No | No |
| Release | Yes | No | No | No | No |
| Request release | n/a | n/a | n/a | Yes | No |
| View usage and limit values | Yes | Yes | View | Own org, read-only | Own org, read-only |
| Edit limits | Yes | No | No | No | No |
| Drawer tabs, analytics | Yes | View | View | No | No |
| Toggle tools | Templates | No | Roles with workflow write | Own workflows | No |

- New module IDs in `lib/adminRolesStore.ts`: `limits`, `productAnalyticsNumbers`, `productAnalyticsIntegrations`. Release needs the `delete` action on `telephonyNumbers`.
- The prototype hides actions and menu items. It does not secure routes.
- All of this table is an **Assumption** apart from "release is admin-only".

---

## 11. Requirements and phases

### 11.1 Requirements

P0 = needed for the demo. P1 = should have.

| ID | Pri | Requirement | Given / When / Then |
|---|---|---|---|
| F1 | P0 | One shared store | Given an admin assigns a number, when the user opens Numbers for that org, then it is listed |
| F2 | P0 | Totals match | Given the same date range, when org drawer counts (calls, numbers, accounts, events) are added up, then they equal the product totals |
| F3 | P0 | Admin numbers view | Given flagged numbers exist, when the admin filters Flagged, then only those show |
| F4 | P0 | User numbers view | Given a user, when they open Numbers, then they see only their organization's numbers and no Release action |
| F5 | P0 | Release request | Given an org admin submits a request, when the admin opens Numbers, then it is counted and listed |
| F6 | P0 | Release confirm | Given no blockers, when the admin confirms, then the number is Released and gone from the user list |
| F7 | P0 | Release blocked | Given a number linked to an agent with scheduled calls, when Release is clicked, then REL-1 and REL-3 both show and nothing changes |
| F8 | P0 | Provider failure | Given the simulated failure, when the admin confirms, then REL-4 shows and the number stays assigned |
| F9 | P1 | Rotation | Given auto-replace is on and a spare exists, when a pool number is flagged, then the spare takes its place |
| F10 | P0 | Edit limits | Given a new limit is saved in the drawer, when the user opens Calls, then the new value, usage and banner show |
| F11 | P0 | Warning | Given usage of a call limit is 80% or more, when either side views the org, then a warning shows |
| F12 | P0 | Queue | Given an org is at a limit, when an outbound call is due, then it shows Queued |
| F13 | P0 | Inbound | Given an org is at concurrency, when an inbound call arrives, then it connects and is flagged |
| F14 | P1 | Average time | Given today's average is above 6 minutes (or the org's value), when viewed, then an alert shows, the health badge is unchanged and no call is queued |
| F15 | P0 | Calls tab | Given an org with calls, when the tab opens, then KPIs, charts and log match the filters |
| F16 | P0 | Integrations tab | Given an org with accounts, when the tab opens, then integrations, account counts, logs and numbers show |
| F17 | P0 | Analytics | Given several orgs, when the admin opens each analytics page, then a row per organization shows |
| F18 | P0 | Tool toggles | Given a tool is on in workflow A, when workflow B opens, then it is still off in B |
| F20 | P0 | No user delete | Given an org admin on Settings → Telephony, when they open a number's menu, then they see Request release and no Delete, Add or Buy |
| F21 | P0 | Read-only overview | Given Limits & Health, when a row is clicked, then the drawer opens and no value can be edited on the page |
| F19 | P1 | States | Given an org with no data, when any screen opens, then its empty state shows |

To show F12 and F13 in a clickable prototype, the Skyline seed already holds queued and flagged calls (**Assumption**: no live call simulator).

### 11.2 Delivery plan (stop for review after each)

1. **Shared mock store**: records, seed scenarios, calculations, tests for totals.
2. **Numbers dashboard**: S1, S8, S8a, release flow.
3. **Organization limits**: S2, S9, and the Integrations tab with its Call limits card and edit drawer.
4. **Drawer tabs**: S3 and the rest of S4, including rotation settings.
5. **Product analytics**: S5, S6, S7, existing integrations page.
6. **Tool toggles**: S10.

Note: `Process.tsx` and `useProcessStore.ts` had uncommitted changes when this doc was written. Phase 6 should start after they are committed.

---

## 12. Suggestions and open questions

Not part of the spec.

**Suggestions**
- A "Reset demo data" button to restore the scenarios after clicking around.
- Auto-flag numbers from a falling answer rate.
- A "least used" rotation option and a daily cap per number.
- Move Analytics Overview and Org usage to the shared store, or remove them.
- Remove the three unrouted admin pages.

**Open questions (do not block the prototype)**
- What are the real carrier and voice provider limits?
- Where will spam reputation data come from?
- Should tools also apply to call agents on the Calls page and to chat agents?

---

## Appendix: backend needed later

- Number service: provision, assign, release, with provider error codes.
- Call events (start, end, status) from the voice provider.
- Limit enforcement and an outbound queue on the server.
- Spam reputation feed.
- Integration event logging and account records.
- Tool execution during calls.
- Server-side permissions and audit.
