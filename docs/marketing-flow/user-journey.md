# Marketing lead integration: user journey (as built today)

Scope: Settings > Integrations > **Messenger** and **Marketing** tabs, the Facebook, Instagram and Google Ads lead-source flow, and how a lead shows up in Contacts.

## How this was documented

- Source of truth: the code at commit `3cea27f` ("updated integration"), which is `origin/main`. **Your local `main` (`9078c30`) does not contain this feature yet**: it has no Messenger/Marketing split, no lead-source table and no Google Ads card. I read and ran `origin/main` from a separate git worktree and did not change your checked-out branch or any application file.
- Every screenshot is a real capture of a production build (`vite build` + `vite preview`) driven by Playwright (already a dev dependency, nothing was installed). Viewport 1440 x 1000 unless the file name says otherwise. A fresh browser profile was used, so the walkthrough is what a new user sees.
- All data on screen is the app's own built-in sample data (sample accounts, forms, and generated lead names). Nothing real was entered.
- One screen (permission lost, steps 50 to 53) needed a stored value to be set by hand, because no button in the app can reach that state. It is labelled "forced" in the file name and in the text.
- The screenshots are in `docs/marketing-flow/screenshots/`.

## 1. What the feature does

A clinic connects an ad account, picks a lead form, maps the form's questions to Contact fields, and chooses a follow-up (AI voice call, WhatsApp, SMS, task). When a lead comes in it should become a Contact with ad attribution (platform, campaign, ad, form, consent) and a timeline of follow-up actions.

It is a front-end prototype. There is no backend, no real Facebook, Instagram or Google connection, and no real lead ever arrives. A lead only exists when someone clicks **Send test lead**, **Simulate incoming lead**, **Sync missed leads** or turns on **Import last 90 days**. See section 7.

The two tabs are options in the category dropdown at the top of Integrations (there is no tab strip):

- **Messenger** (internal id `marketing`): Gmail, Outlook, IMAP/SMTP, Twilio SMS, WhatsApp Business, Facebook Messenger, Instagram Messenger. These are inbox and chat channels. They are not part of the lead flow.
- **Marketing** (internal id `ad-marketing`): the **Lead sources** table plus three cards: Facebook Lead Ads, Instagram Lead Ads, Google Ads. This is the lead flow.

## 2. Where it lives

Routes
- `/settings/integrations` renders `IntegrationsPage` inside `Settings` (`src/app/routes.tsx`: `settings`, `settings/:tab`). Category is chosen with `?category=` (deep link) or `?cat=` (what the dropdown writes).
- `/integrations?category=...` redirects to `/settings/integrations` (`routes.tsx:10-13`).
- `/clients?source=Facebook|Instagram|Google%20Ads` is Contacts filtered by source; `/clients/:id` is a contact profile.
- `/settings/billing/plans` is where **Upgrade now** goes.
- `/admin/integrations` is the admin catalog (`AdminIntegrations.tsx`, `adminIntegrationsStore.ts`); it lists the same three ad cards but has no lead-source UI.

Components (all under `src/app/pages/settings/integrations/`)
- `IntegrationsPage.tsx`: page, category dropdown, card grid, wires the drawers below.
- `integrationsMeta.ts`: category ids and labels (`marketing` = "Messenger", `ad-marketing` = "Marketing"), card metadata.
- `components/AdLeadSourcesPanel.tsx`: the Lead sources table (filters, pause toggle, remove).
- `components/ConnectAdAccountDrawer.tsx`: connect and manage accounts (Facebook/Instagram share one Meta connection; Google has its own).
- `components/AddLeadSourceDrawer.tsx`: two steps, Source then Field mapping.
- `components/LeadSourceDetailDrawer.tsx`: tabs Overview, Mapping, Follow-up; simulation buttons; sync log.
- `components/IntegrationDetailsDrawer.tsx`: the card "View" drawer, including the plan-upgrade banner.
- `useIntegrationStatus.ts`: decides Connected / Not connected on the cards.
- Store: `src/lib/adLeadSourcesStore.ts` (accounts, sources, events, and the lead simulator `ingestSimulatedLead`).
- Contacts side: `src/app/pages/Clients.tsx` (source filter, `:1508-1526`), `src/app/pages/ClientProfile.tsx` (attribution card, Tasks tab), `src/app/components/profile/ContactTasksTab.tsx`, `src/data/canonicalClients.ts` (`ClientLeadAttribution` type), `src/lib/clientsStore.ts`, `src/lib/activityEngine.ts`.

localStorage keys
- `mantra_ad_lead_sources_v1`: `{ accounts, googleAccounts, sources, events }`. Everything for this feature except the contacts.
- `clients` and `clients_<orgId>` (for example `clients_demo`, `clients_eye-mantra`), plus `sessionStorage.clients`: the contacts list. Leads are written here.
- `activityEngine_v1`: the contact timeline entries.
- `mantra_tasks_store`: the simulated follow-up task.
- `mantra_active_org_id_v1`, `signup_org_id`: which organisation is active. Matters a lot, see problem 1.
- Events: `mantra-ad-lead-sources-updated`, `clientsStore_updated`.

## 3. Flow

```mermaid
flowchart TD
    A[Settings > Integrations] --> B{Category dropdown}
    B -->|Messenger| M[Chat and inbox cards<br/>not part of lead flow]
    B -->|Marketing| C[Lead sources table + 3 cards]
    C --> D[Card: View or Manage]
    D --> E{Platform}
    E -->|Facebook / Instagram| F[Continue with Facebook<br/>one shared Meta connection]
    E -->|Google Ads| G[Enter account name + optional customer ID<br/>get webhook URL + secret key]
    F --> H[Account saved, sample pages and forms appear]
    G --> H2[Account saved]
    H --> I[Add lead source: pick source, account, page, form,<br/>category, duplicate rule, sync options]
    H2 --> I
    I --> J[Map form questions to Contact fields]
    J --> K[Save: row appears in Lead sources<br/>follow-up gets silent defaults]
    K --> L[Open row: Overview / Mapping / Follow-up]
    L --> N{Simulate}
    N -->|Send test lead| O[Contact + Test timeline entry, no follow-up]
    N -->|Simulate incoming lead| P[Contact + timeline + simulated call,<br/>WhatsApp, SMS, task]
    N -->|Sync missed leads| Q[Contact marked Imported, no follow-up]
    O --> R[View leads in Contacts]
    P --> R
    Q --> R
    R --> S[Contact profile: attribution card,<br/>form answers, timeline]
    L --> T[Pause source / Remove source<br/>contacts are kept]
```

## 4. Facebook Lead Ads journey

Start state: a new user, nothing connected.

**Step 1. Open Integrations**
![01](screenshots/01-integrations-landing.png)
- User: opens Settings > Integrations.
- App: shows the Telephony category by default. A "What's New" popup may cover the page on a first visit (dismissed for these captures).
- Saved: nothing.
- Next: open the category dropdown.

**Step 2. Find the Messenger and Marketing categories**
![02](screenshots/02-category-dropdown.png)
- User: opens the category dropdown.
- App: lists Telephony, Teleconsultation, EHR, CRM / Data Source, Messenger, Marketing.
- Saved: choosing one writes `?cat=` to the URL.
- Next: Messenger (step 3) or Marketing (step 5).

**Step 3. Messenger tab (not the lead flow)**
![03](screenshots/03-messenger-tab.png)
- User: picks Messenger.
- App: shows email, SMS, WhatsApp, Facebook Messenger and Instagram Messenger cards. Gmail already says "Connected" for a brand-new user (hard-coded).
- Saved: nothing.
- Next: View on Facebook Messenger.

**Step 4. Plan upgrade state (Facebook Messenger)**
![04](screenshots/04-facebook-messenger-upgrade-required.png)
- User: clicks View on Facebook Messenger.
- App: shows an "Upgrade your plan" banner, the text "No feature details configured for Facebook Messenger yet", and **Upgrade now** (goes to `/settings/billing/plans`). There is no Connect button, so the Page ID and access-token form in `Settings.tsx:3281-3290` cannot be reached.
- Saved: nothing.
- Next: close, switch to Marketing. All three lead-ad cards say "Included in your plan", so this upgrade state exists only on the Messenger cards.

**Step 5. Marketing tab, empty state**
![05](screenshots/05-marketing-tab-empty.png)
- User: picks Marketing.
- App: shows an empty Lead sources table ("No lead sources yet. Click '+ Add lead source'...") and the three cards, all "Not connected".
- Saved: nothing.
- Next: View on Facebook Lead Ads, or Add lead source (step 63 shows that path when nothing is connected).

**Step 6. Facebook card details**
![06](screenshots/06-facebook-card-details.png)
- User: clicks View on Facebook Lead Ads.
- App: shows what it syncs, what you need (Page access, a published Instant Form) and a **Continue** button.
- Saved: nothing.
- Next: Continue.

**Step 7. Connect drawer, no accounts**
![07](screenshots/07-facebook-connect-drawer-empty.png)
- User: sees "No Meta accounts connected yet" and **Continue with Facebook**.
- App: notes that Facebook and Instagram lead ads share one Meta connection.
- Saved: nothing.
- Next: Continue with Facebook.

**Step 8. Account connected (simulated sign-in)**
![08](screenshots/08-facebook-account-connected.png)
- User: clicks Continue with Facebook.
- App: no popup and no network call. It immediately adds a sample account ("Mantra Care Growth (Alex Rivera)") from a built-in template (`connectMockMetaAccount`, `adLeadSourcesStore.ts:330-344`).
- Saved: an entry in `mantra_ad_lead_sources_v1.accounts` with `status: "connected"`, sample pages and forms.
- Next: expand the account.

**Step 9. Pages and forms**
![09](screenshots/09-facebook-account-expanded-pages-forms.png)
- User: expands the account.
- App: lists the account email, 2 pages, the Instagram handle linked to a page, and each form with its question count.
- Saved: nothing.
- Next: connect another account or Done.

**Step 10. Second account**
![10](screenshots/10-facebook-second-account-connected.png)
- User: clicks Connect another Facebook account.
- App: adds the second sample account ("Mantra Clinic Ads (Priya Nair)"). A third and later account reuses the two templates with " #3" appended.
- Saved: a second entry in `accounts`.
- Next: Done.

**Step 11. Back on Marketing**
![11](screenshots/11-marketing-tab-after-connect-no-sources.png)
- App: the Facebook **and** Instagram cards now say "Connected" with zero lead sources, because they share the Meta connection.
- Next: Add lead source.

**Step 12. Add Lead Source, step 1 of 2**
![12](screenshots/12-add-lead-source-step1-facebook.png)
- User: sets Source, Connected Account, Facebook Page, Lead Form, two sync toggles (Auto-sync future forms, Import last 90 days), Contact Category (default Lead) and Duplicate Handling (default Update existing).
- App: picks the first account, page and form by default.
- Saved: nothing until the last step. Cancel discards everything.
- Next: Continue to Mapping.

**Step 13. Lead Form dropdown**
![13](screenshots/13-add-lead-source-lead-form-dropdown.png)
- Only one form can be chosen even though the code has multi-form plumbing (problem 15).

**Step 14. Field mapping, step 2 of 2**
![14](screenshots/14-add-lead-source-step2-field-mapping.png)
- User: reviews the default mapping: name, phone, email and consent are auto-matched; the city question is "Skip this question". Default country code is +1.
- App: shows the line "Saved automatically on every lead: Source, Platform, Organic/Paid, Campaign, Ad Set, Ad, Form, External Lead ID, and Submitted Time."
- Next: click a mapping to change it.

**Step 15. Field picker**
![15](screenshots/15-field-picker-modal.png)
- User: opens the "Select Fields" modal (50 contact fields, search, category filter). It is a multi-select checkbox list, although a question maps to one field.
- Next: tick Location, Apply.

**Step 16. Mapping edited**
![16](screenshots/16-add-lead-source-mapping-edited.png)
- App: the city question now shows its chosen field.
- Next: Save Lead Source.

**Step 17. Source saved**
![17](screenshots/17-facebook-lead-source-saved-in-table.png)
- App: toast "Added 1 lead source" and a new table row. At 1440 px wide the Leads and Status columns are cut off to the right. Step 28 shows them at 1920 px.
- Saved: `mantra_ad_lead_sources_v1.sources[]` with the account, page, form, mappings, category, duplicate rule, `active: true`, the sample ad names, and a **default follow-up** (AI voice call and WhatsApp on) the user was never shown.
- Next: click the row.

**Step 18. Source detail, Overview**
![18](screenshots/18-lead-source-detail-overview-no-activity.png)
- App: Active badge, Pause source, the three simulation buttons, a "Reconnect" button, 7-day stats, "Ads using this form" (pre-filled from the sample form), Recent sync log, Remove source.

**Step 19. Mapping tab**
![19](screenshots/19-lead-source-detail-mapping-tab.png)
- User: changes a mapping; it saves immediately with a "Mapping updated" toast.

**Step 20. Follow-up tab**
![20](screenshots/20-lead-source-detail-followup-tab.png)
- User: sets category, duplicate rule, AI voice call (agent, delay), WhatsApp template if the call is missed, SMS, task after 3 tries, calling hours with an outside-hours action, and "Contact only consented leads". Every change saves immediately.
- Note: the AI Voice Agent and WhatsApp template dropdowns both show "Select" although a value is stored (problem 7).

**Step 21. Send test lead**
![21](screenshots/21-send-test-lead-sync-log.png)
- App: creates a contact "Test Lead (Facebook)" and a "Test Lead Received" timeline entry. No follow-up is triggered.
- Saved: a contact, an `activityEngine_v1` entry, an event in `events`, `lastSyncedAt`.

**Step 22. Simulate incoming lead**
![22](screenshots/22-simulate-incoming-lead-sync-log.png)
- App: creates a contact with a random name, email and phone, then writes timeline entries for the enabled follow-ups (AI call, WhatsApp, SMS) and a simulated task. Nothing is actually called or sent.
- Rules that are applied: paused source skips; "Contact only consented leads" blocks follow-up when no consent field is mapped; duplicate rule skip/update (see problem 4).

**Step 23. Sync missed leads**
![23](screenshots/23-sync-missed-leads-sync-log.png)
- App: creates one contact marked Imported with no follow-up. Same action that **Import last 90 days** runs once when the source is saved.

**Step 24. View leads in Contacts**
![24](screenshots/24-contacts-filtered-by-facebook.png)
- User: clicks View leads in Contacts.
- App: opens `/clients?source=Facebook`. The filter is by platform, not by this form, so sample contacts that already had source Facebook are listed too. Only one of the leads created in this session is listed here, see problem 1.

**Step 25. Contact profile with attribution**
![25](screenshots/25-contact-profile-ad-attribution.png)
- App: an "Ad Lead Details & Attribution" card with platform, form, campaign, ad, consent and form answers, plus a Simulated or Imported badge. The Location field is empty although the city question was mapped to it (problem 2).

**Step 26. Timeline**
![26](screenshots/26-contact-activity-timeline-simulated-followup.png)
- App: Process Entered "New Lead", Outbound Call (Simulated), WhatsApp (Simulated), and a "[Simulated] Follow up" task entry.

**Step 27. Tasks tab**
![27](screenshots/27-contact-tasks-tab-simulated-task.png)
- App: says "No tasks assigned to ... yet", although the timeline says a task was created (problem 3).

**Step 28. Wide table: Leads and Status columns**
![28](screenshots/28-lead-sources-table-wide-viewport-leads-and-status-columns.png)
- At 1920 px the Leads count and the Status switch are visible.

**Steps 29 to 31. Pause**
![29](screenshots/29-lead-source-paused.png)
![30](screenshots/30-paused-source-simulated-lead-skipped.png)
![31](screenshots/31-paused-source-sync-missed-leads-toast.png)
- User: Pause source in the drawer (the table has a switch that calls the same function; I used the drawer button).
- App: badge becomes Paused. Simulate incoming lead is logged as "skipped: Source is switched off". **Sync missed leads** on a paused source shows the toast `Synced missed lead "undefined"` (problem 5). **Send test lead** still works.
- Saved: `active: false`; skipped events with a placeholder name "Paused Source".

**Steps 59 and 60. Remove source**
![59](screenshots/59-source-removed-no-confirmation-toast-says-contacts-kept.png)
![60](screenshots/60-all-sources-removed-empty-table-again.png)
- User: Remove source in the drawer (the table's row menu has the same action per the code; I did not exercise it).
- App: removes it at once with no confirmation; toast "Lead source removed (existing contacts kept)". The table returns to its empty state.
- Saved: the source is deleted. Its events stay in storage; contacts stay.

**Steps 61 and 62. Contacts after removal, and editing a contact**
![61](screenshots/61-contacts-still-has-lead-after-source-removed.png)
![62](screenshots/62-contact-edit-location-in-profile.png)
- The lead is still in Contacts, with its attribution. Editing a field (Location) saves on blur and survives a reload.

## 5. Instagram Lead Ads journey

Instagram reuses the Meta connection and the same drawers. Only the differences are listed.

**Step 32. Connect drawer**
![32](screenshots/32-instagram-connect-drawer-shared-meta-connection.png)
- Same account list as Facebook, plus the note "Requires an Instagram Business account linked to your Facebook Page". Because Facebook was connected first, there was nothing to connect here.

**Step 33. Page without an Instagram account**
![33](screenshots/33-add-instagram-source-page-without-instagram-continue-disabled.png)
- User: picks Instagram Lead Ads, then the page "Mantra Care Telehealth Hub".
- App: the page shows "No Instagram account linked" in small text and **Continue to Mapping** turns grey. There is no message explaining why (`AddLeadSourceDrawer.tsx:270-273`).

**Steps 34 and 35. Pick an Instagram-linked page and map**
![34](screenshots/34-add-instagram-source-step1-ready.png)
![35](screenshots/35-add-instagram-source-step2-mapping.png)
- Same as Facebook steps 12 to 16, for "Comprehensive Eye Checkup Lead Form".

**Step 36. Saved**
![36](screenshots/36-instagram-lead-source-saved-in-table.png)
- A second row, Source "Instagram Lead Ads", same Meta account.

**Steps 37 to 39. Simulate and view**
![37](screenshots/37-instagram-simulate-incoming-lead.png)
![38](screenshots/38-contacts-filtered-by-instagram.png)
![39](screenshots/39-instagram-contact-profile-attribution.png)
- Identical behaviour to Facebook: contact with source "Instagram", filter `/clients?source=Instagram`.

## 6. Google Ads journey

Google Ads does not use the Meta connection. It is webhook based.

**Step 40. Connect drawer**
![40](screenshots/40-google-ads-connect-drawer-empty.png)
- User: types an account name and an optional customer ID. There is no sign-in. Nothing is validated.

**Step 41. Account connected**
![41](screenshots/41-google-ads-account-connected-webhook-and-key.png)
- App: creates the account at once and shows a **Webhook URL** and **Secret Key** with copy buttons. The email shown (`ads-admin@mantracare.org`) is hard-coded.
- Saved: `mantra_ad_lead_sources_v1.googleAccounts[]` with the generated URL and key, and two sample forms.

**Step 42. Add lead source: Form and Webhook**
![42](screenshots/42-add-google-ads-source-step1-webhook-test-lead.png)
- User: picks Google Ads, the account and a form, sees the webhook URL, and can click **Simulate test lead**.

**Step 43. Simulate test lead**
![43](screenshots/43-google-ads-simulate-test-lead-received.png)
- App: shows "Test lead received". It only sets a flag in the drawer. No contact or event is created (I checked storage). It does not block saving.

**Steps 44 and 45. Mapping and saved**
![44](screenshots/44-add-google-ads-source-step2-mapping.png)
![45](screenshots/45-google-ads-lead-source-saved-in-table.png)
- Google's fixed question set is used (FULL_NAME, PHONE_NUMBER, EMAIL, CITY, PRIVACY_CONSENT). The table row shows "—" under Page. There are no sync or 90-day options for Google.

**Steps 46 and 47. Source detail and simulate**
![46](screenshots/46-google-ads-lead-source-detail-overview.png)
![47](screenshots/47-google-ads-simulate-incoming-lead.png)
- Same tabs. There is no Sync missed leads or Reconnect button for Google.

**Steps 48 and 49. Contacts**
![48](screenshots/48-contacts-filtered-by-google-ads.png)
![49](screenshots/49-google-ads-contact-profile-attribution.png)
- Contact with source "Google Ads". Form answers keep Google's field names, for example "Full Name (FULL_NAME)".

## 7. Other states

- **Empty (nothing connected):** Add lead source shows "No connected marketing integrations yet" with quick-connect buttons.
  ![63](screenshots/63-add-lead-source-empty-state-no-accounts-connected.png)
  ![64](screenshots/64-add-lead-source-quick-connect-facebook-from-empty-state.png)
- **Second account:** Meta in step 10, Google in step 55 (the second one is auto-named "Mantra Google Ads #2").
  ![55](screenshots/55-google-ads-second-account-connected.png)
- **Error: permission lost (forced).** No button in the app can put an account in this state (`simulateLostPermission` in `adLeadSourcesStore.ts:390` is never called). I set the stored status by hand, then captured the real screens. They show an amber "Permission lost" badge with a Reconnect button, and a banner on each affected source.
  ![50](screenshots/50-forced-permission-lost-marketing-tab-cards-still-say-connected.png)
  ![51](screenshots/51-forced-permission-lost-connect-drawer-reconnect.png)
  ![52](screenshots/52-forced-permission-lost-source-detail-banner.png)
  ![53](screenshots/53-permission-restored-after-reconnect.png)
- **Error: duplicate source.** The same form can be added twice with no warning.
  ![54](screenshots/54-same-facebook-form-added-twice-no-duplicate-warning.png)
- **Disconnect an account that has sources.** No warning. The sources stay in the table and the cards still say Connected.
  ![56](screenshots/56-meta-accounts-disconnected-no-warning-about-existing-sources.png)
  ![57](screenshots/57-after-disconnect-sources-still-listed-cards-still-connected.png)
  ![58](screenshots/58-source-detail-after-account-disconnected.png)
- **Upgrade plan:** see step 4.

## 8. What is real and what is simulated

Real (working UI and local persistence)
- Category dropdown, cards, connect and add-source drawers, mapping editor, follow-up settings, pause, remove, table filters.
- Persisting accounts, sources and events in `localStorage`, and the cross-component refresh events.
- Creating a Contact, a timeline and a task record in local storage when a simulated lead arrives.
- The attribution card and the Contacts source filter.
- Plan banner and Upgrade link (navigation only).

Simulated or fake
- Every sign-in: **Continue with Facebook** just adds a sample account. No OAuth, no popup.
- Every page, form, question and ad name: built-in samples (`adLeadSourcesStore.ts:149-243`).
- Every lead: random name and phone from 8 first names and 8 last names (`:464-465`), email at `example.com`. The answer to any question other than name, phone, email and consent is the fixed text "Morning slot · Main Clinic" (`:529`).
- Webhook URL and secret key (Google): random strings on an invented domain. Nothing listens.
- AI voice call, WhatsApp, SMS and task: only timeline entries labelled "Simulated". Calling hours, delay and "outside hours" action are stored and shown as text but never evaluated. No agent or template is called.
- "Reached" and "Sync errors": computed from the simulated events.
- Test lead on Google in the Add drawer: a flag only.
- Messenger tab: Gmail "Connected" is hard-coded; the rest of the cards open details or an upgrade banner only.

No network request is made anywhere in the ad-lead files I read (`adLeadSourcesStore.ts` and the five drawer and panel components).

## 9. Broken, missing or confusing

Paths are in `origin/main` (`3cea27f`). Ordered by how much they would mislead or lose data.

**Data**

1. **Leads overwrite each other when no organisation has been chosen.** `getActiveOrgId()` falls back to `"demo"` (`src/lib/adLeadSourcesStore.ts:291-298`) but the contacts store falls back to `"eye-mantra"` (`src/lib/clientsStore.ts:27-45`). The simulator reads `clients_demo` (`adLeadSourcesStore.ts:532`) and writes `clients_eye-mantra` (`clientsStore.ts:103-112`), so each new lead is built on the old list and replaces the previous lead. In my run 7 leads were processed across the three sources, yet at any moment the contacts list held only the most recent one (Contacts at steps 24 and 61 show a single new lead). The workspace header in step 62's profile says "Eye Mantra New" while the sources belong to `demo`. I confirmed the cause: setting `mantra_active_org_id_v1` to `demo` made two new leads both persist. It affects any profile that has not used the org switcher or onboarding (`OrganizationContext.tsx:228`, `onboardingWorkspace.ts:238`).
2. **Field mapping is not applied to the Contact.** The simulator only fills name, email, phone, country and the attribution (`adLeadSourcesStore.ts:588-613`). Anything else the user maps (for example city to Location) is ignored. Step 25 shows Location empty after step 16 mapped it. Mapping edits only change the "Form Answers" text (`:522-530`).
3. **The simulated follow-up task never appears on the contact's Tasks tab.** It is saved with a top-level `clientId` (`adLeadSourcesStore.ts:731-743`); the tab matches `assignee.clientId` or `assignees[].clientId` (`src/app/components/profile/ContactTasksTab.tsx:80-94`). Step 27.
4. **The duplicate rules cannot be tested.** Each simulated lead gets a new random phone and a timestamped email (`adLeadSourcesStore.ts:510-513`), so it never matches an existing contact (`:532-538`). Update, Create and Skip behave the same. Names also repeat (Ethan Carter was created twice) because only 8 combinations exist.

**Misleading UI**

5. **`Synced missed lead "undefined"` toast** when Sync missed leads runs on a paused source (`LeadSourceDetailDrawer.tsx:237-239`; the paused branch returns no contact, `adLeadSourcesStore.ts:486-504`). Step 31.
6. **Follow-up dropdowns show "Select" although a value is saved.** The defaults `"Inbound & Lead Qualifier AI"` and `"tpl_welcome_lead"` (`adLeadSourcesStore.ts:248-251`) are not option values in the lists built from the real agent and template stores (`LeadSourceDetailDrawer.tsx:97-110`). Step 20. The seeded agents are "Inbound Receptionist" and "Outbound Follow-up Caller" (`callAgentStore.ts:108, 146`), so the default never matches; the hard-coded fallback option only exists when the list is empty (`:102`, `:108`).
7. **Follow-up is configured without being shown.** The Add drawer says "Step 1 of 2" (Source, Mapping) and has no follow-up step. The code still has a `"followup"` step value and apply-to-all logic that nothing reaches (`AddLeadSourceDrawer.tsx:63, 83, 211-229, 297-298`). A saved source gets AI voice call and WhatsApp follow-up switched on by default.
8. **"Reached" counts imported leads.** `reached` is true for any non-test lead with voice call on (`adLeadSourcesStore.ts:767`), including imported leads that get no follow-up. Step 23's "Reached 2" includes the imported one.
9. **"Leads" counts tests and imports.** `AdLeadSourcesPanel.tsx:35-43` and `LeadSourceDetailDrawer.tsx:61-69` count every processed event.
10. **"Reconnect" is shown on healthy Meta accounts** (`LeadSourceDetailDrawer.tsx:246-258`).
11. **Permission-lost state is unreachable and not enforced.** Nothing calls `simulateLostPermission` (`adLeadSourcesStore.ts:390`). When forced, test and simulated leads still work and the cards still say Connected (step 50).
12. **Cards say Connected after disconnect when sources exist.** `useIntegrationStatus.ts:45-55` uses `hasMetaConnected || hasSource`. The orphaned sources keep their account name (steps 57, 58).
13. **No confirmation for destructive actions.** Disconnect (`ConnectAdAccountDrawer.tsx:217-227, 304-313`), Remove source (`LeadSourceDetailDrawer.tsx:349-359`, `AdLeadSourcesPanel.tsx:236-243`).
14. **The same form can be added again** with no check (`AddLeadSourceDrawer.tsx:231-258`, `adLeadSourcesStore.ts:416-425`). Step 54.
15. **Dead or inert settings.** `syncFutureForms` is stored and does nothing (`AddLeadSourceDrawer.tsx:68, 245`). `outsideHoursAction` and calling hours are never evaluated. `emailAdminsOnSyncFail` has no UI (`adLeadSourcesStore.ts:89`). `testLeadVerified` is saved but never shown. **Import last 90 days** creates exactly one fake lead. Multi-form selection code exists but the dropdown allows one form.
16. **Google "Simulate test lead" proves nothing.** It sets a flag (`AddLeadSourceDrawer.tsx:550-555`); no event or contact is created. Step 43.
17. **Webhook URLs disagree.** The account uses `https://api.mantraassist.app/webhooks/google-ads/...` (`adLeadSourcesStore.ts:371`); the Add drawer's fallback is `https://app.mantraassist.com/api/webhooks/google-leads/...` (`AddLeadSourceDrawer.tsx:234`). A user could paste the displayed URL into Google Ads. The Google source's `formId` is a random webhook id, not the chosen form (`AddLeadSourceDrawer.tsx:173`).
18. **Google account email is hard-coded**, customer ID is unvalidated (`adLeadSourcesStore.ts:368`).
19. **Field picker is a multi-select checkbox modal for a one-to-one mapping.** If two are ticked the last wins silently (`AddLeadSourceDrawer.tsx:775-794`, `FieldManager.tsx:108`). Step 15.
20. **Instagram Continue is disabled with no message** (`AddLeadSourceDrawer.tsx:270-273`). Step 33.
21. **Table columns are cut off at 1440 px.** Leads and Status (the pause switch) need horizontal scrolling (`AdLeadSourcesPanel.tsx:85-170`, min widths total about 1000 px). Steps 17 and 28.
22. **"View leads in Contacts" filters by platform, not by form** (`LeadSourceDetailDrawer.tsx:263-266`, `Clients.tsx:1523-1524`), so unrelated contacts with source Facebook appear. The source dropdown on Contacts is a fixed list of eight values (`Clients.tsx:1692+`). By the mode filter at `Clients.tsx:1517-1520`, a source whose category is not Lead should land in a different Contacts mode and not show under Leads (read from code, not tested).
23. **URL parameter mismatch.** The dropdown writes `?cat=` (`IntegrationsPage.tsx:212`) while the documented deep link is `?category=` (`:81`).

**Messenger tab**

24. Gmail is "Connected" for every new user (`Settings.tsx:3460`).
25. Facebook and Instagram Messenger are blocked by the upgrade banner with "No feature details configured" and the credentials form is unreachable (`Settings.tsx:3281-3290`). The sidebar item was renamed from Chats to Messenger (`navigation.ts:87`).

**Leftovers from the old flow**

26. The old single "Meta Lead Ads" card (`meta-leads`) is no longer shown but its code remains: `src/lib/integrationsRegistry.ts:498-517`, `Settings.tsx:2652-3026`, `integrationsMeta.ts`, and a mock `metaLeadSource` on `WebForms.tsx:40-214`. Types still list `mailbox` and `sms` (`useIntegrationStatus.ts:14`, `Settings.tsx:441`).

## 10. Screens not captured

- **Facebook Messenger and Instagram Messenger connection form** (Page ID, Instagram account ID, access token): unreachable, the details drawer only offers Upgrade now (problem 25).
- **Upgrade-plan state for Facebook, Instagram or Google Ads:** all three are "Included in your plan", so no upgrade banner exists for them. The upgrade state is captured only for Facebook Messenger (step 4).
- **Permission lost, naturally:** reachable only by editing storage, so steps 50 to 53 are marked "forced".
- **A real OAuth screen, a real Google Ads webhook delivery, a real lead and a real call, WhatsApp or SMS:** there is no backend, so these do not exist.
- **Mobile and tablet widths, dark theme:** not captured.
