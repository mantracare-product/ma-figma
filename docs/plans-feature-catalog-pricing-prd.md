# PRD: Plans, Feature Catalog & Public Pricing Architecture

## 1. Overview & Purpose

This document describes the architecture and business logic connecting three parts of MantraAssist:
1. **Feature Catalog & Feature Details** (`/admin/feature-upgrades` — `AdminFeatureUpgrades.tsx`, `featureUpgradeCmsStore.ts`)
2. **Plans & Credits** (`/admin/plans` — `AdminPlans.tsx`, `PlanModuleTreeEditor.tsx`, `plansBillingStore.ts`)
3. **Public Pricing Page** (`/pricing` — `Pricing.tsx`, `getPublicPricingData`, `buildProductComparisonGroups`)

Together, they establish a single source of truth where:
- **Feature Catalog** defines the system hierarchy (`Module → Sub-module → Feature / Integration`), each node's **Marketing Name** (public display name), and its **Feature Category** grouping.
- **Plans** control functional access (`Show` / `Available`), **per-feature Country Scope**, **Industry / Service scoping**, provisioned templates, localized country pricing, and tier uniqueness.
- **Public Pricing (`/pricing`)** dynamically renders plan cards (using each plan's marketing points and localized currency) and the **Compare all features** grid (grouped by **Feature Categories**, labeled with **Catalog Marketing Names**, and ticked `✓` / `—` based on plan enablement **and** country scope).

---

## 2. Feature Catalog, Details & Feature Categories

### 2.1 Three-Tab Structure (`PageTopBar` Modes)
On `/admin/feature-upgrades` (`AdminFeatureUpgrades.tsx`), `PageTopBar` exposes three modes:
1. **Catalog**: Nested tree view of all modules, sub-modules, features, and integrations (`buildModuleTree(AVAILABLE_PLAN_MODULES)` merged with persisted custom nodes and metadata from `mantra_feature_catalog_nodes_v1`).
2. **Details**: Table view (`TableComponent`) of rich CMS detail entries (`FeatureUpgradeCmsEntry`) for in-app "How it works" and upgrade drawers (`NAME`, `TYPE`, `ROUTE OR FEATURE KEY`, `STATUS`, `UPDATED`).
3. **Feature Categories**: Table and drawer management for `FeatureCategoryItem` (`mantra_feature_categories_v1`), allowing admins to create categories and link multiple catalog keys to each category.

### 2.2 Catalog Node Data Model (`FeatureCatalogNode`)
Each node in the catalog carries:
- `key`: Immutable dot-separated identifier (e.g., `clients`, `telephony.Buy number`, `messaging.whatsapp`), auto-slugified from `name` on creation.
- `name`: Internal system name.
- `marketingName`: Optional public-facing display name used in the `/pricing` comparison table (falls back to `name` if empty).
- `featureCategoryId` / `featureCategoryName`: Link to a `FeatureCategoryItem`.
- `kind`: `"module" | "submodule" | "feature" | "integration"`.
- `linkedModule`, `featureSwitch`, `isDefault`, `isGated`, `isActive`.

### 2.3 Two-Way Category Linking & Seed Migration
- Admins can link a feature to a category from either:
  - **Add / Edit Catalog Node Drawer** (selecting a Feature Category), or
  - **Create / Edit Feature Category Drawer** (multi-select checklist of catalog nodes, which syncs `featureCategoryId` back onto each selected `FeatureCatalogNode`).
- A one-time seed migration (`mantra_feature_categories_seeded_v2`) merges `INITIAL_FEATURE_CATEGORIES` and `DEFAULT_CATALOG_DISPLAY_SEEDS` so all default modules and features belong to a category and have sensible marketing names out of the box without overwriting custom admin categories.

---

## 3. Plans & Credits Updates (`AdminPlans.tsx` & `PlanModuleTreeEditor.tsx`)

### 3.1 Plan Scoping: Industry Category, Industry, Service & Plan Category
In the Plan Drawer **General** tab (`IndustryPlan` in `plansBillingStore.ts`), plans support structured scoping:
- **Tier**: `Free` | `Starter` | `Growth` | `Enterprise`.
- **Industry Category**: Broad vertical (e.g., `Healthcare`, `Real Estate`, `Automobile`, or `All` for Free).
- **Industries** (`industries?: string[]`): Multi-select specific industries within that category (e.g., `["Ophthalmologist", "Cardiologist"]`). Leaving it empty targets all industries in the category.
- **Service** *(positioned above Plan Category)*: Service specialty filter (`All` or services from `ma_admin_services_store_v2` / presets). Changing Service or Industries in General automatically pre-filters the **Templates** tab (`templateServiceFilter` / `templateIndustryFilter`).
- **Plan Category**: Product line (`AI Receptionist`, `CRM`, `EHR`, `RCM`, `AI Scribe`).

### 3.2 Feature Matrix with Country Scope (`PlanModuleTreeEditor.tsx`)
In the **Modules & Features** tab of the Plan Drawer, each row in the nested module tree has:
1. **Entity**: Expandable `Module → Sub-module → Feature` row (`Default` badge for non-gated baseline items).
2. **Show**: Tri-state (`yes` / `no` / `inherit`) resolved via `computeEffective(tree, access)`.
3. **Available**: Industry-level availability toggle.
4. **Country Scope** (`featureCountryScope: Record<string, string[]>` on `IndustryPlan`):
   - Multi-select dropdown per node (`All Countries` when empty/unset, or one or more specific countries from `SUPPORTED_COUNTRIES`).
   - Allows a single plan to enable a feature globally or restrict it to specific markets (e.g., `messaging.whatsapp` scoped to `India`, `United Kingdom`, `UAE`; `billing` scoped to `United States`).

### 3.3 Plan Duplication with Mandatory Tier Change
- Clicking **Duplicate Plan** in the Plans table opens the Plan Drawer pre-filled with the source plan's configuration (`name: "<Plan> (Copy)"`, modules, `featureCountryScope`, templates, country pricing), instead of silently saving a duplicate.
- A banner prompts the user to select a different **Tier**, and `validateTab("general")` blocks saving while `normalizeTier(planForm.tier) === duplicatingFromTier`, ensuring two plans in the same scope do not share the same tier.

### 3.4 Multi-Industry Plans & Organization Launch Template Provisioning
- **Multi-Industry Assignment**: A single plan can be assigned to multiple industries (e.g., `Ophthalmologist` and `Cardiologist`) via `industries[]`.
- **Templates Tab Filtering**: Inside the Plan Drawer **Templates** tab, `filteredDrawerTemplates` displays templates matching **any** of the plan's assigned `industries` (plus global `"All"` templates) and the selected `Service`.
- **Launch-Time Provisioning (`getProvisionedTemplatesForOrg`)**: When an organization is launched/assigned a plan (`assignPlanToWorkspace`), `getProvisionedTemplatesForOrg(plan, orgIndustry, orgService)` filters `plan.linkedTemplates` down to **only** the templates that match:
  1. That organization's specific `industry` (or global `"All"`), **and**
  2. The active `service` (`orgService` or `plan.service`, or `"All"`).
  This ensures an Ophthalmology clinic launching on a multi-industry plan receives only Ophthalmology + matching service templates, not Cardiology templates.

---

## 4. Public Pricing Page Logic (`/pricing`)

### 4.1 Top-Level Filters
`Pricing.tsx` provides four user controls that drive `getPublicPricingData(industryCategory, country, industry)`:
1. **Billing Cadence**: `Monthly` vs `Yearly` (applies `yearlyDiscountPercent`, default 20% off).
2. **Industry Category**: Active categories from `INITIAL_CATEGORIES` (e.g., `Healthcare`). Changing this resets the Industry dropdown to the first industry in that category.
3. **Industry**: Specific industries only (no `"All Industries"` option), populated via `getIndustriesForCategory(selectedIndustry)` (e.g., `Cardiologist`, `Dentist`, `Ophthalmologist`).
4. **Country**: Options from `SUPPORTED_COUNTRIES` (e.g., `India (₹)`, `United States ($)`, `United Kingdom (£)`).
5. **Product Tabs**: Plan categories for the selected Industry Category (`AI Receptionist`, `CRM`, `EHR`, `RCM`).

### 4.2 Plan Filtering & Localization (`getPublicPricingData`)
A stored plan is included for `(industryCategory, country, industry)` when:
- `isActive !== false`, `!isInternalStaffOnly`, `!isHiddenFromPublicPricing`, and not an org-specific Enterprise plan.
- **Industry Category match**: `p.industryCategory` matches the selected category (or `All`/`Global` for `Free` tier).
- **Industry match**: `p.industries` is empty / includes `"All"` / includes the selected specific industry (e.g., `Ophthalmologist`), or `p.industry` matches.
- **Country match**: `Free` and `Enterprise` plans always pass; fixed-price plans match if `p.countryPricing` contains the selected country (or has no country restriction).
- **Price & Currency resolution**: `resolveCountryPricing(p.countryPricing, country)` selects the localized `monthlyPrice`, `yearlyPrice`, `currency`, and `currencySymbol` used on both the plan cards and the comparison table header.

### 4.3 Plan Cards vs. Feature Comparison Grid
| Surface | Data Source | Behavior |
|---|---|---|
| **Plan Cards** | `plan.features` / `plan.addedFeatures` | Displays the marketing highlight bullets configured on the plan (incremental per tier: Starter shows all, Growth shows additions over Starter, etc.), plus localized price, credits, seats, and trial/CTA button. |
| **Comparison Table — Platform Group** | `plan.monthlyCredits`, `plan.includedSeats` | Always rendered first with numeric/text values per tier (`Credits / month`, `Team members`). |
| **Comparison Table — Category Groups** | `getStoredFeatureCategories()` + `getStoredCatalogNodes()` + `buildModuleTree()` | Each active **Feature Category** renders as a dark section header bar. Rows under it come from the category's linked catalog keys. |
| **Comparison Table — Feature Label** | `FeatureCatalogNode` | Displays `catalogNode.marketingName || catalogNode.name || treeNode.label`. |
| **Comparison Table — Tick Logic (`✓` vs `—`)** | `plan.moduleAccess` / `plan.modules` + `plan.featureCountryScope` | A cell shows `✓` **only if**: (1) the feature is enabled in that plan (`computeEffective(tree, access)` or `isDefault` or root module in `plan.modules` or `Enterprise` tier), **AND** (2) `plan.featureCountryScope[featureKey]` (or its root module scope) is empty/`All` **or** includes the selected `country`. Otherwise it shows `—`. Categories with zero enabled features across all visible plans are omitted. |
| **Templates Confidentiality** | Internal only (`linkedTemplates` / `getProvisionedTemplatesForOrg`) | Provisioned templates are **not** exposed on the public `/pricing` page (confidential); they are only configured in Admin and provisioned internally at organization launch. |

### 4.4 Live Sync
`Pricing.tsx` listens to `storage`, `focus`, `mantra_plans_billing_changed`, `mantra-feature-catalog-nodes-changed`, and `mantra-feature-categories-changed` events so edits made in Admin reflect immediately on `/pricing`.
