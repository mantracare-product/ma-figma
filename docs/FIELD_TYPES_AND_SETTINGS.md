# MantraAssist — Field Types & Settings Reference

Source of truth: [FieldRegistryContext.tsx](file:///c:/Users/Mantra/.gemini/antigravity/scratch/ma-figma/src/app/context/FieldRegistryContext.tsx) & [FieldInputRenderer.tsx](file:///c:/Users/Mantra/.gemini/antigravity/scratch/ma-figma/src/app/components/fields/FieldInputRenderer.tsx)

---

## 1. Supported Modules (`FieldModule`)

Fields and sections can belong to the following modules:

| Module Key | Singular | Plural |
| --- | --- | --- |
| `client` | contact | contacts |
| `process` | process | processes |
| `appointment` | appointment | appointments |
| `call` | call | calls |
| `service` | service | services |
| `organization` | organization | organizations |
| `teamMember` | team member | team members |
| `scribe` | AI Scribe field | AI Scribe fields |
| `invoice` | invoice | invoices |
| `claim` | claim | claims |
| `payment` | payment | payments |
| `deal` *(legacy alias)* | — | — |

---

## 2. Field Input Types (`FieldInputType`)

### 2.1 Primitive Types

| Type Key | Description | Type-Specific Settings |
| --- | --- | --- |
| `text` / `string` | Single-line or paragraph plain text | `textConfig` (`textMode: "short" \| "paragraph"`, `maxChars`, `richText`), `placeholder`, `validation` |
| `textarea` | Multi-line text area | `textConfig.maxChars`, `placeholder` |
| `richtext` | Rich text editor with formatting toolbar | `textConfig.richText`, `placeholder` |
| `email` | Email address input | `validation: "email"`, `placeholder` |
| `tel` | Phone number with pure flag selector (`flagcdn.com`) & auto-masking | `phoneConfig` (`showCountryCode`, `countryCodeDisplay: "name" \| "code"`, `showFlags`, `numberFormat` e.g. `"(XXX) XXX-XXXX"`) |
| `number` | Numeric input (single, integer, or range) | `numberConfig` (`numberMode: "single" \| "range" \| "integer"`, `min`, `max`), `placeholder` |
| `money` | Currency amount input | `currency` (`INR` ₹, `USD` $, `EUR` €, `GBP` £, `JPY` ¥, `AED` د.إ, `SGD` S$, `CAD` CA$, `AUD` A$, `CHF` Fr, `CNY` ¥, `BRL` R$) |
| `date` | Date picker | `dateConfig` (`capture`, `isRange`, `dateFormat`, `timezone`, `minDate`, `maxDate`), `defaultValue` (`DynamicDateDefault`: `mode: "today" \| "fixed"`, `fixedDate`, `offsetDays`) |
| `time` | Time picker | `dateConfig` (`timeFormat: "12h" \| "24h"`, `timezone`) |
| `date_time` | Combined date & time picker | `dateConfig` (`capture: "date" \| "time" \| "both"`, `isRange`, `dateFormat`, `timeFormat`, `timezone`, `minDate`, `maxDate`) |
| `link` | URL / web link input | `placeholder` |
| `whatsapp_link` | WhatsApp deep-link / phone link | `placeholder` |
| `yes_no` | Boolean Yes / No toggle | `defaultValue` (`boolean`) |
| `rating` | Star rating input | `maxRating` (default `5`) |

---

### 2.2 List, Selection & Lookup Types

| Type Key | Description | Type-Specific Settings |
| --- | --- | --- |
| `new_list` | Unified list/dropdown field supporting Basic List, Advanced List, or Advance 2 | `newListConfig` (`sourceMode: "manual" \| "option_list" \| "advance_2" \| "basic_list" \| "advanced_list"`, `advanceListId`, `manualType`, `selectionMode: "single" \| "multiple"`, `allowSearch`, `sortOrder`, `allowCustomOptions`, `defaultOptionId`, `optionList: { sourceCompositeFieldKey, columns: OptionListColumnConfig[] }`), `options: FieldOption[]` |
| `list_select` | Single or multi-select dropdown (static or bound to another field/CRM) | `selectionMode: "single" \| "multiple"`, `options`, `allowSearch`, `allowCustomOptions`, `listConfig`, `listBindConfig` |
| `list_open` | Open repeatable list (plain text or structured entries) | `listEntryType: "plain_text" \| "structured"`, `subFields`, `minEntries`, `maxEntries` |
| `select` / `multiselect` / `list` | Legacy aliases normalized to `list_select` / multi-select | Same as `list_select` |
| `crm_bind` | Bind records from another CRM module | `crmBindConfig` (`sourceModule: CrmBindModule`, `displayField`, `secondaryDisplayField`, `selectionMode: "single" \| "multiple"`, `primaryKeyField`, `isPrimaryLookup`) |
| `formula` | Computed numeric or string-template field | `formulaConfig` (`mode: "static" \| "formula"`, `staticValue`, `terms: FormulaTerm[]`, `template`, `stringTerms`) |
| `user` | Team member / user selector *(legacy alias)* | Sourced from live team members |
| `resource` | Resource reference field *(legacy alias)* | — |

#### `OptionListColumnConfig` (for `new_list` Advanced List)
- `columnId`: Source column ID
- `columnName`, `columnType`: Display metadata
- `isPrimary`: Exactly **one** column marked as Primary display/lookup
- `isDisable`: Multiple columns can be marked read-only/locked
- `isEditable`: Multiple columns can be marked editable per record

#### `ListBindConfig` (for `list_select` dynamic source)
- `sourceType`: `"open_list" | "table" | "crm" | "field" | "group"`
- `targetFieldKey`: Key of target Open List or Table field
- `targetColumnOrSubFieldId`: Column or sub-field ID to extract options from
- `crmModule`: Target `CrmBindModule`
- `displayField`: Property name to display (e.g., `"name"`, `"title"`)

---

### 2.3 Composite / Group & Table Types

| Type Key | Description | Type-Specific Settings |
| --- | --- | --- |
| `group` | Key-value group container (or repeatable/table via `compositeDisplayMode`) | `subFields: SubFieldConfig[]`, `compositeDisplayMode: "table" \| "group"`, `minEntries`, `maxEntries`, `groupBindingConfig`, `primarySubFieldId`, `primaryColumnId` |
| `group_repeatable` | Repeatable group cards with `#1, #2...` headers & `+ Add Row` | `subFields: SubFieldConfig[]`, `minEntries`, `maxEntries`, `groupBindingConfig` |
| `table` | Multi-column editable table with horizontal edge scroller & `+ Add Row` | `subFields: SubFieldConfig[]` (or legacy `tableColumns: TableColumnConfig[]`), `minEntries`, `maxEntries`, `groupBindingConfig`, `primaryColumnId` |

#### `GroupBindingConfig` (Cross-column / sub-field dependencies)
- `enabled`: `boolean`
- `primarySubFieldId`: Driving sub-field ID (e.g. Process or Category)
- `secondarySubFieldId`: Dependent sub-field ID (e.g. Stage)
- `bindingType`: `"options_filter" | "derived_value"`
- `rules`: `GroupBindingRule[]` (`id`, `primarySubFieldId`, `secondarySubFieldId`, `secondarySubFieldIds`, `bindingType`)

---

### 2.4 Media, Drawing & Specialized Types

| Type Key | Description | Type-Specific Settings |
| --- | --- | --- |
| `file` | File / media attachment uploader | `mediaConfig` (`mediaType: "image" \| "document" \| "audio" \| "video" \| "any"`, `acceptedFormats: string[]`, `maxFileSizeMB`, `allowMultiple`, `maxFiles`) |
| `chart` | Visual image/body-chart annotator | `chartConfig` (`chartType: "blank" \| "image"`, `imageUrl`) |
| `signature` | Handwritten signature capture pad | — |
| `drawing` | Freehand drawing canvas | — |
| `drawer` | Drawer-triggered field | — |

---

## 3. Sub-Field Types (`SubFieldInputType`)

Allowed `inputType` values inside `group`, `group_repeatable`, `table`, and structured `list_open`:

- `text`, `textarea`, `number`, `money`, `date`, `date_time`, `time`, `list_select`, `multiselect`, `select`, `list`, `yes_no`, `link`, `email`, `tel`, `rating`, `crm_bind`, `file`

Each `SubFieldConfig` supports:
- `id`, `name`, `inputType`, `placeholder`, `required`, `defaultValue`
- `options` (`FieldOption[]`), `allowCustomOptions`, `allowSearch`, `selectionMode`
- `currency`, `maxRating`, `minEntries`, `maxEntries`
- `listConfig`, `newListConfig`, `listBindConfig`, `crmBindConfig`, `formulaConfig`, `groupBindingConfig`
- `phoneConfig`, `dateConfig`, `numberConfig`, `mediaConfig`

---

## 4. Field-Level Settings (`FieldDefinition`)

| Setting Property | Type | Purpose |
| --- | --- | --- |
| `id` / `key` / `label` | `number` / `string` / `string` | Unique numeric ID, machine key (used in `{{key}}` variables), and display label |
| `module` / `sectionId` | `FieldModule` / `string` | Target module and assigned section |
| `source` / `createdIn` | `"system" \| "custom" \| "template"` / `"admin" \| "client"` | Provenance of the field |
| `placeholder` / `tooltip` | `string` | Input placeholder and hover help tooltip next to field label |
| `validation` | `string` | Validation rule (e.g., `"email"`, `"phone"`) |
| `required` | `boolean` | Marks field as mandatory |
| `requiredStages` | `string[]` | Specific pipeline stage IDs/names where the field is required (when `required: true`) |
| `defaultValue` | `FieldDefaultValue` | Static value, array, object, or `DynamicDateDefault` (`today` / `fixed` + `offsetDays`) |
| `userVisibility` | `boolean` | Controls whether field is visible to users |
| `visibilityType` | `"all" \| "department" \| "user"` | Restricts field visibility to all users, specific departments, or specific users |
| `visibleToUserIds` | `string[]` | Permitted team member IDs when `visibilityType === "user"` |
| `visibleToDepartmentIds` | `string[]` | Permitted department IDs/names when `visibilityType === "department"` |
| `visibleToRecordIds` | `string[]` | Auto-display only on specific record IDs (empty = all records) |
| `scopingRules` | `ScopingRule[]` | Multi-rule scoping by `industryCategory`, `industries[]`, `locations[]`, and `entities[]` |
| `industryCategory` / `industry` / `locations` | `string` / `string` / `string[]` | Legacy single-rule org scoping |
| `contactCategories` | `string[]` | Contact category filter (e.g., `["Lead", "Patient", "Supplier", "Vendor"]`) |
| `category` / `categories` | `string` / `string[]` | Category scoping for Appointments, Invoices, Claims, Tasks, Processes, etc. |
| `processIds` | `string[]` | Assigned process template IDs (for `module === "process"`) |
| `isReusable` / `reusableModules` | `boolean` / `FieldModule[]` | Share field across other modules |
| `permissions` | `FieldPermissions` | Tenant controls: `canHide`, `canEdit`, `canAdd`, `canAddOptions`, `canDelete` |
| `sourceFormId` | `number` | Provenance if generated from a WebForm |

---

## 5. Option-Level Settings (`FieldOption`)

Each option in `options[]` supports:
- `id`: `number | string`
- `label`: Display text
- `value`: Stored value
- `valueType`: `"text" | "number" | "date" | "boolean" | "money" | "tel" | "email"`
- `index`: Sort order index
- `isDefault`: `boolean` (pre-selected default option)
- `scopingRules`: `ScopingRule[]` (option-level industry/location/entity visibility)

---

## 6. Section-Level Settings (`SectionDefinition`)

| Setting Property | Type | Purpose |
| --- | --- | --- |
| `id` / `title` / `description` | `string` | Section identifier, heading, and subtitle |
| `iconName` | `"user" \| "briefcase" \| "workflow" \| "layers" \| "file-text" \| "settings" \| "sparkles" \| "shield" \| "tag" \| "table" \| "list" \| "calendar" \| "phone"` | Section header icon |
| `fieldKeys` | `string[]` | Ordered list of field keys inside this section |
| `required` / `requiredStages` | `boolean` / `string[]` | Section-level required status and stage gating |
| `showAlways` | `boolean` | Always display section |
| `userVisibility` / `visibleToUserIds` | `boolean` / `string[]` | Restrict section visibility to specific team members |
| `scopingRules` | `ScopingRule[]` | Multi-rule scoping by `industryCategory`, `industries[]`, `locations[]`, `entities[]` |
| `contactCategories` | `string[]` | Contact categories (`Lead`, `Patient`, `Supplier`, `Vendor`, custom) |
| `processIds` | `string[]` | Assigned process template IDs |
| `isReusable` / `reusableModules` | `boolean` / `FieldModule[]` | Share section across other modules |
| `permissions` | `SectionPermissions` | Tenant controls: `canHide`, `canEdit`, `canAdd`, `canAddFields`, `canDelete` |
