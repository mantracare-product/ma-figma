# MantraAssist Project Design Specification (`DESIGN.md`)

**Version 3.1 — Production Ground Truth Architecture & Clinical Design System**  
This document represents the authoritative, codebase-exact design specification for MantraAssist. Every rule, component class, spacing token, table row height, sidebar layout, and drawer interaction detailed here strictly matches the active codebase implementation.

---

## 1. System Foundations & Design Grammar

### 1.1 Aesthetic Principle: Clinical Glassmorphic Control Room
MantraAssist's default theme (Classic, light) is a clinical control-room aesthetic designed for high-stress, rapid-scanning healthcare operations.
- **Canvas Backdrop**: `canvas` (`#fafafa`) with `surface-subtle` (`#F8FAFC`) neutral areas.
- **Surface Elevation**: Solid `surface` / `card` containers (`#ffffff`) with `line` borders (`#E2E8F0`).
- **Focal Elevation**: The secondary-colour family `brand-navy` (`#181e25`) → `emphasis` (`#1E293B`) → `brand-navy-2` (`#2c3e50`), used for active navigation pills, dark table headers, hero banners, and primary commit buttons.
- **Active Accents**:
  - **Electric Brand Blue**: `brand` (`#1456f0`, primary fill), `link` (`#2563eb`) and `link-hover` (`#1d4ed8`), `primary-50` (`#eff6ff`, subtle tint).
  - **Clinical Emerald**: `success` scale: live dot (`#10b981`), `success-fg` (`#047857`), badge background (`#ecfdf5`).
  - **Slate Neutral**: `fg-display` (`#222222`), body text (`#475569`), `fg-muted` (`#64748b`), `fg-subtle` (`#94a3b8`).

### 1.2 Typography System

| Role | Font Family | Variable / Stack | Usage |
| :--- | :--- | :--- | :--- |
| **Display** | Outfit | `--font-outfit`, `Outfit, sans-serif` | Page titles, hero metrics, table column headers, drawer titles |
| **Sans (Controls & Body)** | DM Sans | `--font-dm-sans`, `DM Sans, sans-serif` | Body copy, form labels, input values, table cell text, navigation |
| **Mono** | JetBrains Mono | `--font-jetbrains-mono`, `monospace` | Patient IDs, invoices, phone numbers, dosages, timestamps |

**Tabular Numbers Directive:** All numbers in tables, invoices, call metrics, and timers MUST use `tabular-nums` (`font-variant-numeric: tabular-nums`).

---

## 2. Layout & Global Shell Architecture

### 2.1 Sidebar Navigation Specifications (`Sidebar.tsx`)
The application features a responsive collapsible sidebar on the left with strict width constraints:

| Sidebar State | Width Token | Exact CSS Classes | Characteristics |
| :--- | :--- | :--- | :--- |
| **Expanded** | `256px` | `w-64 min-w-[256px] max-w-[256px]` | Full organizational accordion view |
| **Collapsed (Rail)** | `68px` | `w-[68px] min-w-[68px] max-w-[68px]` | Icon-only quick rail with portal tooltips |

#### Global Collapse Trigger Button:
- **Location**: Border divider at top right of sidebar (`absolute -right-2.5 top-[60px]`).
- **Sizing & Style**: `w-5 h-5 rounded-full bg-surface border border-line/90 shadow-xs hover:shadow-sm flex items-center justify-center text-fg-muted hover:text-fg cursor-pointer z-40`.

#### Organization Switcher Header:
- **Expanded**: `p-4 pb-1` container. Trigger button: `w-full bg-white border border-gray-200/90 rounded-xl p-2.5 px-3 flex items-center justify-between shadow-2xs`.
- **Org Icon**: `w-7 h-7 rounded-lg bg-emphasis text-fg-on-emphasis flex items-center justify-center font-bold text-xs`.

#### Navigation Sections & Category Groups:
Sidebar groups are organized into 4 primary accordion sections with category titles in uppercase:

```tsx
/* Section Header Accordion Trigger */
<button className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-bold tracking-wider text-gray-700 hover:text-gray-900 rounded-lg hover:bg-gray-50/80 transition-all cursor-pointer">
  <span>{section.title}</span>
  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
</button>
```

1. **`WORKSPACE`**
   - Overview (`/deals`), Clients (`/clients`), Call Logs (`/call-logs`), Deals/Process (`/deals`), Appointments (`/appointments`), AI Scribe (`/scribe`).
2. **`AUTOMATIONS`**
   - Workflows (`/process`), Knowledge Base (`/knowledge-base`), Webforms (`/web-forms`).
3. **`REVENUE & INSIGHTS`** *(Renamed from legacy Billing & Insights)*
   - Product & Services (`/services`), Invoice (`/invoices`), Insurance & Claims (`/claims`), Reports (`/reports`).
4. **`SETTINGS`**
   - Organization (`/settings/organization`), Team (`/settings/team`), Billing (`/settings/billing`), AI Voices / Models (`/settings/voices`), Sections / Fields (`/settings/sections-fields`), Integrations (`/settings/integrations`), Audit Logs (`/settings/audit-logs`), Security (`/settings/security`).

#### Navigation Item Sizing:
- **Container**: `w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all`
- **Active Item**: `bg-sidebar-item-active-bg text-sidebar-item-active-fg font-semibold shadow-xs` (Classic `#1E293B` with white)
- **Inactive Item**: `text-sidebar-fg` (`#475569`), hover `text-fg` (`#0F172A`); icon `fg-muted` (`#64748B`), `w-4 h-4`
- **Badge**: `text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ml-auto`

---

## 3. Table System & Strict Row Sizing Specifications (`TableComponent.tsx`)

MantraAssist enforces a uniform, dense clinical table architecture across all pages (`Invoices`, `Clients`, `CallLogs`, `Services`, `Claims`, `Reports`, `UserManagement`).

### 3.1 Table Container & Table Sizing
- **Container Shell**: `bg-surface rounded-2xl border border-line/90 overflow-hidden shadow-xs`
- **Table Tag**: `<table className="w-full caption-bottom text-xs border-collapse">`
- **Overflow Shell**: `overflow-x-auto`

### 3.2 Table Header (`<thead>`)
- **Background**: `bg-gradient-to-r from-table-header-from to-table-header-to text-table-header-fg` (Classic `#181e25 → #2c3e50`, white; quiet grey in some presets) plus `select-none rounded-none border-b border-border/80`
- **Cell Height & Padding**: `px-3.5 py-2`
- **Typography**: `text-xs font-semibold uppercase tracking-wider text-white whitespace-nowrap` (`fontFamily: "Outfit, sans-serif"`)
- **Column 1 (Checkbox)**: `w-10 px-3 py-1.5 text-center`
- **Column 2 (Column Customizer Gear)**: `w-9 px-2 py-1.5 text-center relative`

### 3.3 Table Body Row Sizing (`<tbody>`)
The application enforces an **ultra-compact 32px height** for clinical data density:

| Property | Exact Class / Value | Details |
| :--- | :--- | :--- |
| **Row Height** | `h-[32px]` | Mandatory fixed compact height across all data rows |
| **Row Border** | `border-b border-border/60` | Subtle hairline divider between rows |
| **Rest Background** | `bg-surface` | Classic `#ffffff`; always opaque |
| **Hover State** | `hover:bg-table-row-hover` | Classic `#F1F5F9` |
| **Selected State** | `bg-table-row-selected` | Classic `#E8F0FE` |
| **Cell Padding** | `px-3.5 py-1` | Compact vertical padding to fit 32px row constraint |
| **Cell Typography** | `text-xs text-gray-800 whitespace-nowrap align-middle` | Standard DM Sans body typography |
| **Numeric Columns** | `text-right font-mono tabular-nums` | Tabular numeral right-alignment for totals, fees, and IDs |

#### Action Columns in Table:
- **Checkbox Cell**: `w-10 px-3 py-1 text-center align-middle`. Input: `w-3.5 h-3.5 cursor-pointer border-[1.5px] border-line checked:bg-link-alt`.
- **Hamburger Action Menu**: `w-9 px-2 py-1 text-center align-middle`. Button: `p-1 hover:bg-gray-200/80 rounded-none text-gray-400 hover:text-gray-700`.

### 3.4 Table Pagination Toolbar
- **Container**: `border-t border-border px-4 py-2.5 bg-white`
- **Rows Per Page Selector**: Dropdown options `[20, 50, 100]` (Default: 20) with `text-xs text-gray-500 font-display`.
- **Navigation Controls**: First (`ChevronsLeft`), Previous (`ChevronLeft`), Next (`ChevronRight`), Last (`ChevronsRight`) buttons with `p-1 rounded hover:bg-gray-100 disabled:opacity-30`.

---

## 4. Card & Section Architectural Standards

### 4.1 Card Container Anatomy
- **Base Card**: `bg-card rounded-2xl border border-line p-5 shadow-xs`
- **Card Spacing Hierarchy**: Standard section gap is `space-y-4` or `space-y-5`.
- **Card Title Bar**:
  ```tsx
  <div className="flex items-center justify-between mb-4">
    <div className="flex items-center gap-2">
      <GripVertical className="w-3.5 h-3.5 text-slate-300" />
      <h3 className="text-xs font-bold uppercase tracking-wider text-fg">
        {sectionTitle}
      </h3>
    </div>
  </div>
  ```

### 4.2 Form Inputs inside Cards
- **Label**: `text-[11px] font-bold text-fg-secondary uppercase tracking-wider mb-1.5`
- **Input Container**: `relative flex items-center rounded-xl border border-input-border bg-input-bg px-3.5 py-2 hover:border-line-strong focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10 transition-all`
- **Input Text**: `text-xs text-fg font-medium bg-transparent border-none outline-none flex-1`
- **Trailing Icon**: `w-4 h-4 text-slate-400 shrink-0`

---

## 5. Strict "+ Add Field" & "+ Add Section" Button Rules

### 5.1 The Unified Greyish Subtle Text Button Specification
To prevent visual clutter in forms, cards, and profile drawers, **all `+ Add Field` and `+ Add Section` buttons MUST strictly follow the subtle greyish text button standard**:

```tsx
/* Standard "+ Add Field" inside any section or drawer */
<div className="flex justify-end mt-4 pt-1">
  <button
    type="button"
    onClick={handleOpenAddField}
    className="text-xs font-semibold text-slate-500 hover:text-slate-700 hover:underline flex items-center gap-1 cursor-pointer transition-colors"
  >
    <Plus className="w-3.5 h-3.5" />
    Add Field
  </button>
</div>

/* Standard "+ Add Section" at the bottom of cards / drawers */
<div className="flex justify-end pt-2 pb-2">
  <button
    type="button"
    onClick={handleOpenAddSection}
    className="text-xs font-semibold text-slate-500 hover:text-slate-700 hover:underline flex items-center gap-1 cursor-pointer transition-colors"
  >
    <Plus className="w-4 h-4" />
    Add Section
  </button>
</div>
```

### 5.2 Rules for Buttons:
1. **Never use blue pill containers** for `+ Add Field` in profile drawers or sections. No background fills (`bg-blue-50`), no solid borders (`border-blue-200`), no bright blue text (`text-brand-fg`).
2. **Color Token**: `text-slate-500` default, transitioning to `text-slate-700` with `hover:underline` on hover.
3. **Alignment**: Always aligned to the bottom right (`flex justify-end`) of the respective container.

---

## 6. AI Voices & Models Configuration (`Settings.tsx` & `Process.tsx`)

### 6.1 Top Bar Switcher (Settings > Voices & Models)
- **Container**: Clean segmented pill toggle without outer white container bloat.
- **Modes**: Strictly `Models` and `Voices` tabs with **NO count badges or active numbers**.
- **Active Pill**: `bg-white text-gray-900 font-bold shadow-xs px-4 py-1.5 rounded-lg text-xs`
- **Inactive Pill**: `text-gray-500 hover:text-gray-900 font-medium px-4 py-1.5 text-xs`

### 6.2 AI Model Cards
- **Container**: `border border-gray-200/80 bg-white rounded-xl p-3.5 flex items-center justify-between`
- **Official Logos**: Official SVG brand icons for Google Gemini, OpenAI, Anthropic Claude, DeepSeek, and Meta Llama.
- **Content**:
  - Model Name: `text-sm font-bold text-gray-900`
  - Provider: `text-xs text-gray-500 font-medium`
- **Active Toggle**:
  ```tsx
  <div className="w-9 h-5 bg-gray-200 peer-checked:bg-emerald-600 rounded-full after:rounded-full after:bg-white after:h-4 after:w-4 after:top-[2px] after:left-[2px]" />
  ```

### 6.3 Voice Engine Cards (20 Default Voices)
- **Container**: `border border-gray-200/80 bg-white rounded-xl p-3.5 flex items-center justify-between`
- **Play Button**: `w-9 h-9 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 flex items-center justify-center shrink-0`
- **Identity**: `{Name} - {Role}` (`text-sm font-bold text-gray-950 font-display`)
- **Metadata**: `{Nationality} · {Gender} · English` (`text-xs text-gray-500 font-medium font-sans`)
- **Active Toggle**: Standard Emerald toggle switch (`peer-checked:bg-emerald-600`).

### 6.4 Dropdown Integration in Workflows (`Process.tsx`)
In AI Agent configuration steps:
- **Active Lists Only**: Dropdowns only list enabled models and active voices.
- **Embedded CTA**: The "View more" link is embedded **directly inside the dropdown menu** rather than as a disconnected header button.
- **Value Handling**:
  ```tsx
  <select
    value={selectedAIModel}
    onChange={(e) => {
      if (e.target.value === "__view_more_models__") {
        navigate('/settings?tab=voice-config&sub=models');
        return;
      }
      setSelectedAIModel(e.target.value);
    }}
    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl appearance-none text-sm font-medium text-gray-800 focus:border-blue-500 focus:outline-none pr-10 cursor-pointer shadow-2xs"
  >
    {activeAIModels.map((m) => (
      <option key={m.id} value={m.name}>{m.name} ({m.provider})</option>
    ))}
    <option disabled value="">──────────</option>
    <option value="__view_more_models__" className="text-blue-600 font-semibold">
      Choose from library →
    </option>
  </select>
  ```

---

## 7. Profile Drawers Architecture (Organization & Team Member)

### 7.1 Drawer Dimensions & Positioning
- **Width**: `w-full max-w-[580px]` (or `w-[540px]` on standard laptop viewports).
- **Positioning**: Fixed right edge (`fixed inset-y-0 right-0 z-50 bg-white shadow-2xl flex flex-col`).

### 7.2 Header Bar
- **Header Layout**: `p-4 border-b border-gray-200/90 flex items-center justify-between bg-white`
- **Entity Avatar**: `w-9 h-9 rounded-xl bg-emphasis text-fg-on-emphasis flex items-center justify-center font-bold text-xs`
- **Status Pill**: `bg-emerald-50 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-full`
- **Actions**:
  - `Cancel`: `px-3.5 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50`
  - `Save Changes`: `px-4 py-1.5 rounded-xl bg-emphasis text-fg-on-emphasis text-xs font-semibold hover:bg-slate-800 shadow-xs flex items-center gap-1.5`

### 7.3 Drawer Body Layout
- **Scroll Container**: `flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/50`
- **Sections**:
  - `BASIC INFO` Card
  - `ORGANIZATION LOCATIONS` Card (with inline `+ Add Location` modal)
  - `BILLING INFO` Card
  - Dynamic Custom Sections Cards
  - Bottom `+ Add Section` trigger

---

## 8. Summary Checklist for Developers & Designers

- [x] **Table Row Height**: Strictly `h-[32px]` with `px-3.5 py-1` padding.
- [x] **Table Headers**: `table-header-*` tokens (Classic `#181e25 → #2c3e50`, white), uppercase text.
- [x] **Sidebar Section**: Named `REVENUE & INSIGHTS` (never Billing & Insights).
- [x] **Sidebar Section**: Named `CUSTOMIZATIONS` (never Automations).
- [x] **Workflow Page Header**: Named `Workflow` (never Process Settings).
- [x] **Add Field Buttons**: Always subtle greyish text buttons (`text-slate-500 hover:text-slate-700 hover:underline`), never blue pill buttons.
- [x] **Add Section Buttons**: Always subtle greyish text buttons (`text-slate-500 hover:text-slate-700 hover:underline`).
- [x] **Voice & Model Top Bar**: Clean toggle with `Models` and `Voices` tabs; no numbers/badges.
- [x] **Workflow Selects**: Embed `Choose from library →` directly inside `<select>` options.

---

## 9. Theming and Tokens

Structure (sizing, spacing, type, layout) is fixed by the sections above. Only colour, surface, elevation and decoration are themeable. Class examples in sections 2–7 that still name Tailwind greys or blues describe Classic light; in code use the token utility.

### 9.1 Layers
1. **Primitives**: tone scales generated in OKLCH from a preset's seed colours (`src/theme/color.ts`).
2. **Semantic tokens**: derived per preset and mode (`src/theme/tokens.ts`), written to `src/styles/tokens.css` by `npm run theme:build`. Do not edit that file by hand.
3. **Component tokens**: `sidebar-*`, `header-bg`, `table-*`, `card-bg`, `input-*`, `badge-*`, `glass-*`.

Classic light is pinned from `src/theme/generated/classic-light.json`. Names ending `-alt`, `-alt2`, … keep a distinct Classic value and follow their base token in every other theme.

### 9.2 Token list
| Group | Tokens |
| :--- | :--- |
| Surfaces | `canvas`, `surface`, `surface-subtle`, `surface-muted`, `surface-strong`, `surface-raised`, `surface-overlay`, `scrim` |
| Lines | `line-faint`, `line-subtle`, `line`, `line-strong`, `control-border` |
| Text | `fg`, `fg-secondary`, `fg-muted`, `fg-subtle`, `fg-display`, `fg-body`, `fg-on-primary`, `fg-on-emphasis`, `link`, `link-hover`, `placeholder` |
| Brand | `primary` (+ `-hover`, `-active`, `-subtle-bg`, `-subtle-fg`), `secondary`, `brand`, `brand-navy`, `ring`, `selection` |
| Tones | `{tone}-{step}` for fills and borders, `{tone}-fg-{step}` for text; `success`/`warning`/`danger`/`info` `-fg`, `-bg`, `-border`, `-solid` |
| Depth and data | `shadow-sm/md/lg`, `series-1`…`series-9` |

### 9.3 Adding a preset
1. Add `src/theme/presets/<id>.ts` (copy `slate.ts`): name, description, seed colours and neutrals per mode.
2. Register it in `src/theme/presets/index.ts`.
3. Run `npm run theme:build` then `npm run check:theme`; fix every contrast failure.
4. Capture with `node scripts/visual/theme-matrix.mjs <outDir>` and review.

### 9.4 Rules
- No raw hex colours in components. `npm run check:colors` fails on new ones. Third-party brand colours (for example WhatsApp) are the exception.
- Tables, forms, cards, modals, drawers and the chat composer stay on opaque surfaces. Canvas backgrounds and glass never go behind their content.
- Printing is always Classic light.
- User settings (mode, preset, colours, background) are stored only on the device. Uploaded images go to IndexedDB, are re-encoded (which strips metadata) and are never exported or sent.

### 9.5 Presets
Twelve built-in presets, in registry and carousel order.

| Preset | Modes | Design intent |
| :--- | :--- | :--- |
| MantraAssist Classic (default) | Light, Dark | The product's original clinical control-room look |
| Orchid | Light, Dark | Soft lavender, violet and pink, floating cards |
| Mint | Light, Dark | Crisp white with a green-teal primary |
| Azure | Light, Dark | Airy sky blue and teal on a white rail |
| Slate | Light, Dark | Quiet cool greys and hairline borders |
| Crystal | Light, Dark | Monochrome frosted glass over a soft ambient light |
| Ember | Light, Dark | Warm neutrals with a saffron accent |
| Volt | Light, Dark | Black and soft sage lime, used sparingly |
| Cobalt | Light, Dark | Periwinkle blue rail, lavender canvas, pastel accents for clinical dashboards |
| Indigo | Light, Dark | Crisp B2B white with a deep indigo sidebar |
| Midnight | Dark only | OLED black with electric blue |
| Noir | Dark only | True black, pastel accents, electric blue actions |

Preset options beyond colour: `solidPrimary` (the seed is the action fill, ink chosen for contrast), `glass` (frosted material and the Ambient background), `sidebarScope` (a separate token set for the sidebar). Their decoration lives in `src/styles/presets.css`.

Midnight is deep navy with cyan; Noir is true black with pastels. `npm run check:theme-distinct` fails when two presets read as the same product.

Noir defines `surface-spotlight` and `kpi-tile-1..4`; they are not yet applied to stat cards.

**Cobalt and Azure rails.**
- Cobalt: the rail and logo block share one solid blue panel in both modes (`railScope` + `sidebarScope`); the header stays on page tokens. Icons rest at about 75% white and reach full on hover and active. The active item is a white pill with a blue icon (a lighter blue pill in dark). The logo is drawn white.
- Azure: the rail is white (petrol navy in dark) with no hairline, only a soft shadow; icons are slate blue; the active item is a pale sky pill with an azure icon.
- Neither draws a line under the header. Azure's sky blue (`#007cab` light, `#1caae6` dark) is deliberately not a royal blue: anything nearer reads as Slate to `check:theme-distinct`.

**Volt's palette.** Fill `#b7d95f`, hover `#a9cb52`, active `#9bbd45`, ink `#11150a`; accent text `#c5df86` on dark and olive `#4a6a10` on light (lime is never text on light). Flat fills: no lime glow or coloured shadow. Buttons, the active nav pill, small dots and focus use lime; large areas use an 8 to 12% tint or neutral greys; charts pair lime with greys. Success is an emerald, visibly different from the action colour.

**Visual comfort** (`maxChroma`, enforced by `check:theme`): no Volt token above OKLCH chroma 0.20, anything painting more than a button at most 0.16, and success at least 25 degrees of hue from primary.

**Feature tokens** (every preset): `panel-feature-bg`/`-fg` (blue or focal feature cards), `chip-accent-bg`/`-fg` (dropdown pills) and `gradient-accent` (progress fills).

### 9.6 Glass rules
- Translucent: sidebar, header, summary and section cards, popovers, dropdowns, command list, toasts.
- Near-opaque (`glass-bg-strong`, alpha 0.92 or more): tables, form fields, chat, editors, drawer and modal content, patient detail panels. Rows never carry their own backdrop filter.
- Never nest backdrop filters. Cards blur only over a custom background; over the ambient glow a blur is invisible.
- Solid fallback without backdrop-filter support, under reduced transparency and forced colours. Below 1024px: 12px blur, no grain. Print is always Classic light.
- `check:theme` measures text on the composited glass colour, over the ambient glow and over a white image behind the enforced scrim.

### 9.7 Overlays, chrome and states
- No raw colour in drawers, modals or popovers. Fallback variables (`var(--stage-bg, <literal>)`, `--act-*`, `--btn-ai-*`) keep Classic light exact and are set in `presets.css` for every other theme.
- Indigo and Volt light give header, logo block and rail one dark frame (`sidebarScope`).
- Invoice paper and printed documents stay light in every theme.
- Exceptions: per-stage colours (user data), third-party brand colours (WhatsApp, Google, etc.), uploaded images.
- Audit: `node scripts/theme/audit-offtheme.mjs <url> preset:mode,...`.

### 9.8 Appearance page
Settings > Appearance, top to bottom:
- Title and `<Theme> · <Mode> · saved on this device`; one row with Settings | Preview, Import, Export (icons on phones) and Reset all.
- Mode: Light (default), Dark, System. System applies only once chosen. Single-mode themes lock it.
- Themes: one scrolling row of 300px cards (thumbnail from real tokens, title, tags, two-line description). Fixed order Classic, Orchid, Mint, Azure, Slate, Crystal, Ember, Volt, Cobalt, Indigo, Midnight, Noir, then imported themes, then an Import card. Arrow keys move focus, Enter or Space selects.
- Colours: Primary and Secondary in separate boxes. Background: type chips, options, Blur and Dim side by side, Remove.
- Import and Export share one drawer (bottom sheet on phones). The profile menu opens the same page in a sheet.

A fresh install is Classic + Light. Config is version 3; an untouched version 2 default (Classic, System) becomes Light.

**Header line.** No theme but Classic draws a line under the header or beside the logo; separation is tone plus a soft shadow (`audit-offtheme.mjs` checks it). There is no user glass toggle: glass chrome belongs to Crystal.

**Theme files** (`.mantratheme.json`, `src/theme/themeFile.ts`): `format`, `version` 3, `name`, `basePreset`, `mode`, optional `primary`/`secondary`, `background` (none, color, gradient, pattern, image; ambient for glass presets only; blur 0-24, dim 0-80), optional `image` and `createdAt`.
- Unknown keys, unknown ids, links, SVG and anything over 2 MB are rejected. Never accept CSS or token maps.
- An imported image is decoded and re-encoded by the upload pipeline and kept in IndexedDB.
- Up to 10 imported themes live in `mantraassist-custom-themes`.

### 9.9 Dark surfaces and borders
- Depth, not outlines: canvas < chrome < cards < nested < overlay < cards in overlays, each a clear OKLCH lightness step in the theme's hue (`darkLadder` in `tokens.ts`; `check:theme` enforces the steps).
- Hairlines are translucent white (0.05 to 0.11), never solid white or light grey. Cards carry a top edge light and soft shadow.
- Controls keep a 3:1 boundary (`control-border`), whether on the input or its wrapper.
- A drawer panel must have `data-drawer-panel` so it and its cards sit a level higher.
- Light themes and the dark rail of Indigo/Volt Light do not use the ladder.
- Detector: `node scripts/theme/audit-boundaries.mjs <url>`.

---

## 10. Mobile app design system

Applies below `lg` (1024px). Desktop rendering is unchanged: every rule lives inside a media query or behind `useIsDesktopNav()`. Phone is `< 768px`, tablet portrait `768-1023px`.

### 10.1 Shell (`src/app/mobile/`)
- **App bar:** the same `.app-header` element as desktop, so a preset's header scope applies. 52px plus the top safe area. Top-level list screens show a large title in the page that fades into the bar on scroll; detail screens show Back and an inline title. Trailing: help icon (when the page only offers "How it works"), search, AI Assistant, notifications, account.
- **Tab bar:** four destinations plus More, from `nav.ts` (`TAB_PRIORITY`), so hidden items are replaced by the next one. Hidden while a text field has focus.
- **More / Search / Account:** bottom sheets backed by a history entry (`useSheetRoute`), so Android back closes them. One level only.
- **Offline banner** at the top of the content.
- Scribe is opened from More on phones; its app bar button is hidden.

### 10.2 Page hooks (opt-in attributes)
| Attribute | Effect below 768px |
| :--- | :--- |
| `data-mobile-fab` | The page's own primary button floats above the tab bar. `PageTopBar` sets it on `primaryAction`. |
| `data-mobile-kpi` | Stat tiles, two per row; an odd last tile spans the row. |
| `data-mobile-wrap` | A toolbar row that may wrap. |
| `data-mobile-scroll` | A segmented control that scrolls sideways with an edge fade. |
| `data-mobile-chips` | A vertical tab rail that becomes a chip row. |
| `data-drawer-panel` | Every drawer becomes a full screen with safe areas; the outside close rail moves inside. New drawers must carry it. |

### 10.3 Tokens
`--appbar-bg/fg/large-title`, `--tabbar-bg/fg/active/indicator`, `--sheet-bg`, `--sheet-handle`, `--fab-bg/fg` are aliases of each preset's own tokens (`src/styles/mobile.css`). Below `lg`, `--fg-subtle*` resolves to `--fg-muted` so small text passes contrast.

### 10.4 Type, spacing and targets
Outfit for titles, DM Sans for body. Large title 28/34, bar title 18/22, overline 12/14 uppercase. Never below 12px. Gutters 16px, card radius 16px, sheet radius 24px. Inputs 16px text and 44px tall; buttons get a 44px hit area on touch devices.

### 10.5 Lists, sheets, motion
`TableComponent` renders cards below 768px: title, open chevron, row menu, then a two-column summary with "View details" for the rest. Use `BottomSheet` for new phone sheets (drag to dismiss, focus trap, ESC, sticky footer). Sheets animate transform and opacity only, and not at all with reduced motion.

### 10.6 Checking
`node scripts/mobile/audit-mobile.mjs <url>` against a running build.
