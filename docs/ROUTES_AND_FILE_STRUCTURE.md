# MantraAssist — Route Architecture & File Structure

This document describes the complete client-side routing system (`src/app/routes.tsx`), route guards and layout behaviors, and the directory/file organization of `e:\mantra-assist`.

---

## 1. Routing Architecture & Behavior

Routing is configured with `react-router` (`createBrowserRouter`) in `src/app/routes.tsx` and mounted in `src/app/App.tsx` via `<RouterProvider router={router} />`.

### Lazy Loading (`withLazy`)
- All route components (except `Login`, which is eagerly imported) are wrapped in `withLazy(factory, exportName)`.
- Each lazy route is loaded on demand with `React.lazy` and wrapped in `<Suspense fallback={<PageContentLoader />}>` to keep the initial JS bundle small.

### Route Guards & Layouts
- **`ProtectedRoute`** (`src/app/components/auth/ProtectedRoute.tsx`): Reads `isAuthenticated` from `AuthContext`. Unauthenticated users are redirected to `/login` (`<Navigate to="/login" replace />`). Wraps both `/` (`MainLayout`) and `/admin` (`AdminLayout`).
- **`SettingsGuard`** (`src/app/components/auth/SettingsGuard.tsx`): Reads `role` from `AuthContext`. Requires `role === "SystemAdmin"`; otherwise shows a toast error (`"Access restricted: Settings requires System Admin privileges."`) and redirects to `/`.
- **`MainLayout`** (`src/app/components/layout/MainLayout.tsx`): Standard authenticated workspace shell with collapsible `Sidebar`, top notification bell (`TopBarNotificationBell`), `AIAssistantCapsule`, `TeamMemberDrawer`, `TaskNurturePopup`, `HowItWorksModal`, and `<Outlet />`.
- **`AdminLayout`** (`src/app/components/layout/AdminLayout.tsx`): Full-width Admin Portal shell with a fixed compact top header (`h-12`), slide-over `AdminSidebar` drawer, `TeamMemberDrawer`, `TaskNurturePopup`, `HowItWorksModal`, and `<Outlet />`.
- **`PatientPortalLayout`** (`src/app/pages/patient/PatientPortalLayout.tsx`): Dedicated patient-facing portal shell with patient navigation, stage routing (`STAGE_ROUTES`), dev patient switcher modal, notifications, and `<Outlet />`.
- **`LandingLayout`** (`src/app/pages/landing_page/LandingLayout.tsx`): Public marketing shell for `/mantra_assist`, scoped under `.ma-landing` with `Header`, `<Outlet />`, `Footer`, and `RunEnhancements` (runs `MENU_SCRIPT` and enhancement scripts on mount).
- **`MantraPracticeLayout`** (`src/app/pages/mantra_practice/MantraPracticeLayout.tsx`): Public marketing shell for `/mantra_practice`, scoped under `.mp-page` with `MantraPracticeHeader`, `<Outlet />`, and `MantraPracticeFooter`.
- **`AvatarReceptionView`** (`src/reception/avatar/AvatarReceptionView.tsx`): Standalone public kiosk/receptionist experience that reads the current `/reception/...` path directly.

---

## 2. Complete Route Reference

### A. Public Reception / Kiosk Routes
All render `AvatarReceptionView` without authentication:

| Path | Behavior |
| :--- | :--- |
| `/reception` | Reception kiosk entry view |
| `/reception/landing` | Reception landing screen |
| `/reception/appointment` | Appointment check-in / booking flow |
| `/reception/walk-in` | Walk-in registration flow |
| `/reception/billing` | Reception billing screen |
| `/reception/billing/:subStep` | Specific billing sub-step |
| `/reception/directions` | Wayfinding / directions overview |
| `/reception/directions/:categoryId` | Directions filtered by category |
| `/reception/directions/:categoryId/:roomId` | Directions to a specific room |
| `/reception/my-visit` | Patient's current visit summary |
| `/reception/avatar` | AI Avatar receptionist view |

---

### B. Public Patient Portal Routes (`/patient`)
Parent layout: `PatientPortalLayout`. All child routes render inside its `<Outlet />`:

| Path | Component | Behavior |
| :--- | :--- | :--- |
| `/patient` (index) | `PatientStatusScreen` | Default patient status / check-in view |
| `/patient/login` | `PatientLoginScreen` | Patient portal login |
| `/patient/status` | `PatientStatusScreen` | Visit / care status view |
| `/patient/checkin` | `PatientStatusScreen` | Check-in alias to status screen |
| `/patient/book` | `PatientBookingScreen` | Appointment booking |
| `/patient/tasks` | `PatientTasksScreen` | Patient task list |
| `/patient/tasks/:taskId` | `PatientTaskDetailPage` | Single patient task detail |
| `/patient/documents` | `PatientDocumentsScreen` | Patient documents |
| `/patient/forms` | `PatientFormsScreen` | Assigned patient forms |
| `/patient/forms/:formId` | `PatientFormFillScreen` | Fill out a specific form |
| `/patient/profile` | `PatientProfileScreen` | Patient profile settings |
| `/patient/pharmacy` | `PatientPharmacyScreen` | Pharmacy / prescription details |
| `/patient/bill` | `PatientBillScreen` | Patient billing summary |
| `/patient/pay` | `PatientPaymentScreen` | Patient payment flow |
| `/patient/messages` | `PatientMessagesScreen` | Patient messaging |
| `/patient/care-bot` | `PatientCareBotScreen` | AI Care Bot chat |
| `/patient/bot` | `PatientCareBotScreen` | Alias for AI Care Bot |
| `/patient/:clientId` | `PatientStatusScreen` | Dynamic client ID fallback to status screen |

---

### C. Public Marketing Routes (`/mantra_assist` & `/mantra_practice`)
Both use dedicated layout wrappers and modular folders so additional marketing sub-pages can be added as child routes:

| Path | Component | Behavior |
| :--- | :--- | :--- |
| `/mantra_assist` (index) | `HomePage` (inside `LandingLayout`) | Renders the `mantra-assist-main` homepage (`Home`) with `Header`, `Footer`, and scoped `.ma-landing` styles |
| `/mantra_practice` (index) | `MantraPracticeHomePage` (inside `MantraPracticeLayout`) | Renders the `MantraPractice` EHR/Practice Management landing page with `MantraPracticeHeader`, `MantraPracticeFooter`, and scoped `.mp-page` styles |

---

### D. Public Auth, Pricing & Onboarding Routes

| Path | Component | Behavior |
| :--- | :--- | :--- |
| `/login` | `Login` | Standard user login (eagerly loaded) |
| `/verify` | `Login` | Verification / login entry |
| `/pricing` | `Pricing` | Public pricing plans page |
| `/signup` | `Signup` | New account registration |
| `/invite` | `InviteAcceptance` | Team invite acceptance |
| `/invite/:token` | `InviteAcceptance` | Tokenized team invite acceptance |
| `/payment` | `PaymentScreen` | Subscription / onboarding payment |
| `/onboarding` | `Onboarding` | Organization onboarding wizard |
| `/onbaording` | `Onboarding` | Typo-tolerant alias for `/onboarding` |

---

### E. Protected Workspace Routes (`ProtectedRoute` → `MainLayout` at `/`)
Requires `isAuthenticated === true` (otherwise redirects to `/login`):

| Path | Component / Redirect | Behavior |
| :--- | :--- | :--- |
| `/` (index) | `Overview` | Main dashboard overview |
| `/scribe` | `AIScribeConsole` | AI clinical scribe console |
| `/clients` | `Clients` | Clients/patients directory |
| `/clients/:id` | `ClientProfile` | Nested inside `Clients`; opens client profile |
| `/call-logs` | `CallLogs` | Call history list |
| `/call-logs/:id` | `CallDetails` | Single call transcript/details |
| `/deals` | `Deals` | Deals pipeline |
| `/process` | `Process` | Process / workflow board |
| `/tasks` | `Tasks` | Tasks list |
| `/tasks/:taskId` | `TaskDetailPage` | Single task detail view |
| `/task-templates` | `Tasks` | Tasks view (templates mode/entry) |
| `/resources` | `Resources` | Resources library |
| `/automation` | `Automation` | Automation rules & builder |
| `/knowledge-base` | `KnowledgeBase` | Knowledge base articles |
| `/forms` | Redirect → `/web-forms` | Legacy path redirect |
| `/forms/:id` | Redirect → `/web-forms` | Legacy path redirect |
| `/web-forms` | `WebForms` | Web forms list & management |
| `/web-forms/new` | Redirect → `/web-forms` | Redirects to `/web-forms` |
| `/web-forms/builder` | Redirect → `/web-forms` | Redirects to `/web-forms` |
| `/web-forms/test` | `WebFormsTest` | Web form testing view |
| `/web-forms/test/:formId` | `WebFormsTest` | Test a specific web form |
| `/organizations` | `Organizations` | Organizations management |
| `/users` | `UserManagement` | User management |
| `/payments` | `Payments` | Payments management |
| `/invoices` | `Invoices` | Invoices list & creation |
| `/claims` | `Claims` | Insurance / RCM claims |
| `/reports` | `Reports` | Reports & analytics |
| `/transactions` | `Transactions` | Financial transactions |
| `/services` | `Services` | Services catalog |
| `/roles` | Redirect → `/settings/team?tab=roles` | Redirects to team roles tab |
| `/appointments` | `Appointments` | Appointments calendar/list |
| `/chats` | `Chats` | Omnichannel chats |
| `/email-agent` | Redirect → `/chats?channel=email&subMode=agent` | Opens email agent in Chats |
| `/agents/email-agent` | Redirect → `/chats?channel=email&subMode=agent` | Opens email agent in Chats |
| `/profile` | `Profile` | Current user profile |
| `/guide` | `GuidePageRoute` | Product guide index |
| `/guide/:slug` | `GuidePageRoute` | Specific product guide page |
| `/refer-and-earn` | `ReferAndEarn` | Referral program page |

#### Settings Guarded Sub-routes (`SettingsGuard` inside `MainLayout`)
Requires `role === "SystemAdmin"` (otherwise redirects to `/` with an error toast):

| Path | Component / Redirect | Behavior |
| :--- | :--- | :--- |
| `/settings` | `Settings` | Workspace settings root |
| `/settings/:tab` | `Settings` | Specific settings tab |
| `/settings/:tab/:subtab` | `Settings` | Specific settings subtab |
| `/settings/billing/:subtab` | `Settings` | Billing subtab in settings |
| `/settings/team/:id` | `ManageTeamMember` | Edit/manage a specific team member |
| `/billing` | `Settings` | Billing settings alias |
| `/billing/:subtab` | `Settings` | Billing subtab alias |
| `/receptionist` | Redirect → `/settings/reception` | Legacy receptionist route |
| `/account/notifications` | Redirect → `/settings/notifications` | Notification settings alias |

---

### F. Protected Admin Portal Routes (`ProtectedRoute` → `AdminLayout` at `/admin`)
Requires `isAuthenticated === true`:

| Path | Component / Redirect | Behavior |
| :--- | :--- | :--- |
| `/admin` (index) | `AdminCustomFields` | Default admin landing page |
| `/admin/custom-fields` | `AdminCustomFields` | Custom fields & layouts config |
| `/admin/industries`, `/admin/industry`, `/admin/industry-category` | `AdminIndustries` | Industries configuration |
| `/admin/workflows`, `/admin/workflow`, `/admin/process-templates`, `/admin/process-template` | `AdminProcessTemplates` | Process/workflow templates |
| `/admin/automations`, `/admin/automation` | `AdminAutomations` | Global automations |
| `/admin/ai-voices-models`, `/admin/ai-voices`, `/admin/voice-config` | `AdminAIVoicesModels` | AI voices & models config |
| `/admin/document-templates`, `/admin/document-template` | `AdminDocumentTemplates` | Document templates |
| `/admin/chat-agents`, `/admin/chat-agent` | `AdminChatAgents` | Chat agents config |
| `/admin/users`, `/admin/settings/users` | `AdminUserManagement` | Admin user management |
| `/admin/organizations` | `Organizations` | Admin organizations view |
| `/admin/forms`, `/admin/form-templates` | `AdminFormTemplates` | Form templates |
| `/admin/form-builder`, `/admin/form-builder/:formId` | Redirect → `/admin/forms` | Legacy form builder redirect |
| `/admin/services`, `/admin/products-services`, `/admin/product-services`, `/admin/industry-services` | `AdminProductsServices` | Products & services catalog |
| `/admin/knowledge-base`, `/admin/knowledge` | `AdminKnowledgeBase` | Admin knowledge base |
| `/admin/how-it-works` | `AdminHowItWorks` | How It Works modal content |
| `/admin/roles`, `/admin/roles-permissions`, `/admin/roles-and-permissions` | `AdminRolesPermissions` | Roles & permissions |
| `/admin/sidebar-config`, `/admin/sidebar`, `/admin/sidebar-templates` | Redirect → `/admin/custom-fields?tab=layouts&entity=sidebar` | Sidebar layout config redirect |
| `/admin/plans`, `/admin/plans-credits`, `/admin/credits` | `AdminPlans` | Plans & credits |
| `/admin/billing` | `AdminBilling` | Admin billing overview |
| `/admin/billing/orders` | `AdminOrders` | Billing orders |
| `/admin/billing/subscriptions`, `/admin/subscriptions` | `AdminSubscriptions` | Subscriptions |
| `/admin/integrations/telephony` | `AdminTelephony` | Telephony integration |
| `/admin/telephony/numbers` | Redirect → `/admin/integrations/telephony?tab=numbers` | Numbers tab redirect |
| `/admin/telephony/calls`, `/admin/integrations/telephony-providers` | Redirect → `/admin/integrations/telephony?tab=providers` | Providers tab redirect |
| `/admin/telephony` | Redirect → `/admin/integrations/telephony` | Telephony root redirect |
| `/admin/product-analytics/overview` | `AdminAnalyticsOverview` | Product analytics overview |
| `/admin/product-analytics/calls` | `AdminAnalyticsCalls` | Call analytics |
| `/admin/product-analytics/process-movement` | `AdminAnalyticsProcessMovement` | Process movement analytics |
| `/admin/product-analytics/organization-usage` | `AdminAnalyticsOrgUsage` | Organization usage analytics |
| `/admin/product-analytics/revenue-invoices` | `AdminAnalyticsRevenueInvoices` | Revenue & invoices analytics |
| `/admin/settings` | `Settings` | Settings inside admin |
| `/admin/settings/logs`, `/admin/logs` | `AdminAuditLogs` | Audit logs |
| `/admin/tasks`, `/admin/task-templates` | `Tasks` | Admin tasks |
| `/admin/tasks/:taskId` | `TaskDetailPage` | Admin task detail |
| `/admin/resources` | `Resources` | Admin resources |
| `/admin/reports`, `/admin/campaigns` | `Reports` | Admin reports & campaigns |

---

### G. Fallback Route

| Path | Component | Behavior |
| :--- | :--- | :--- |
| `*` | `NotFound` | 404 page for any unmatched URL |

---

## 3. File Structure of `mantra-assist`

### Top-Level Workspace

```text
e:\mantra-assist\
├── index.html                  # Vite HTML entry (loads fonts, #root, website-chat widget)
├── package.json                # Dependencies and scripts (dev, build, test)
├── vite.config.ts              # Vite config + dev API middleware (/api/public/pricing, /api/stt/transcribe, etc.)
├── tsconfig.json               # TypeScript configuration
├── vercel.json                 # Vercel deployment / SPA rewrite rules
├── postcss.config.mjs          # PostCSS configuration
├── api/                        # API route handlers (onboarding/, process/, stt/)
├── server/routes/              # Server-side route helpers (e.g. simulateStageReply)
├── public/                     # Static assets served at /
│   ├── images/                 # Landing page & brand images (logo.svg, home/, logos/)
│   ├── js/                     # Static client scripts (phone-validate.js)
│   ├── favicon.ico / .png      # App icons
│   └── apple-touch-icon.png
├── docs/                       # Architecture, PRD, RCM, and route documentation
├── scripts/                    # Utility & verification scripts
├── admin-reference/            # Reference Next.js admin files
└── src/                        # Main frontend source code
```

### `src/` Directory Breakdown

```text
src/
├── main.tsx                    # ReactDOM.createRoot mount + global styles + ruleEngine init
├── vite-env.d.ts               # Vite type declarations
├── styles/                     # Global CSS (index.css, tailwind.css, theme.css, globals.css, fonts.css)
├── constants/                  # Shared constants
├── data/                       # Static/seed datasets
├── hooks/                      # Shared custom React hooks
├── imports/                    # Imported assets (logos, avatars, pasted_text/)
├── lib/                        # Stores, API clients, utilities, and Vitest tests (__tests__/)
├── types/                      # Shared TypeScript interfaces
├── reception/                  # Standalone AI Receptionist / Kiosk module
│   ├── avatar/                 # AvatarReceptionView & avatar components
│   ├── components/             # Reception UI components
│   ├── lib/                    # Reception helpers & API clients
│   ├── styles/                 # Reception styles
│   ├── types/                  # Reception types
│   └── __tests__/              # Reception unit tests
└── app/                        # Core React Router application
    ├── App.tsx                 # Root providers (ErrorBoundary, Theme, Auth, Sidebar, Org, DndProvider, RouterProvider)
    ├── routes.tsx              # Central createBrowserRouter definition
    ├── config/
    │   └── navigation.ts       # Sidebar navigation config
    ├── context/                # React Context providers (Auth, Organization, Sidebar, Theme, AIProvider, Invoice, etc.)
    ├── types/                  # App-level TypeScript types
    ├── components/             # Feature & UI components grouped by domain:
    │   ├── auth/               # ProtectedRoute, SettingsGuard
    │   ├── layout/             # MainLayout, AdminLayout, Sidebar, AdminSidebar, PageHeader, PageContentLoader, TopBarNotificationBell
    │   ├── ui/                 # Reusable UI primitives (Radix/shadcn-style components)
    │   └── [domain]/           # activity, admin, ai, appointments, automation, billing, chats, claims, clients,
    │                           # clinical, common, contacts, deals, fields, figma, form-builder, forms, help,
    │                           # invoices, process, profile, reception, refer-earn, reports, scribe, services,
    │                           # settings, shared, tasks, team, telephony, webform, workflow
    └── pages/                  # Route page components
        ├── Overview.tsx, Clients.tsx, ClientProfile.tsx, CallLogs.tsx, CallDetails.tsx,
        │   Deals.tsx, Process.tsx, Tasks.tsx, TaskDetailPage.tsx, Resources.tsx,
        │   Automation.tsx, KnowledgeBase.tsx, WebForms.tsx, WebFormsTest.tsx,
        │   Organizations.tsx, UserManagement.tsx, Payments.tsx, Invoices.tsx, Claims.tsx,
        │   Reports.tsx, Transactions.tsx, Settings.tsx, Profile.tsx, ManageTeamMember.tsx,
        │   Services.tsx, Appointments.tsx, Chats.tsx, AIScribeConsole.tsx, Pricing.tsx,
        │   ReferAndEarn.tsx, GuidePageRoute.tsx, FormBuilder.tsx, NewFormTemplate.tsx, NotFound.tsx
        ├── auth/               # Login, Signup, InviteAcceptance, Onboarding, PaymentScreen, etc.
        ├── admin/              # Admin portal pages (AdminCustomFields, AdminPlans, AdminTelephony, AdminAnalytics*, etc.)
        ├── patient/            # PatientPortalLayout + all Patient*Screen pages
        ├── landing_page/       # Modular MantraAssist marketing site (/mantra_assist)
        │   ├── LandingLayout.tsx
        │   ├── HomePage.tsx
        │   ├── components/     # Header, Footer, Home, RunEnhancements, home/*
        │   ├── content/        # nav.json
        │   ├── lib/            # site.ts
        │   └── styles/         # Scoped globals.css, health.css, redesign.css
        └── mantra_practice/    # Modular MantraPractice marketing site (/mantra_practice)
            ├── MantraPracticeLayout.tsx
            ├── MantraPracticeHomePage.tsx
            ├── components/     # MantraPracticeHeader, MantraPracticeFooter
            └── styles/         # Scoped mantraPractice.css
```
