# PageTopBar Component

**Source:** [PageTopBar.tsx](file:///c:/Users/Mantra/.gemini/antigravity/scratch/ma-figma/src/app/components/layout/PageTopBar.tsx)  
**Mobile companion:** `MobilePageTopBar` (`./mobile/MobilePageTopBar`, rendered automatically below the `md` breakpoint via `useIsMobile()`)

`PageTopBar` is the shared toolbar used across list, table, and workspace pages. It organizes controls into three horizontal zones inside a single rounded card (`bg-card p-2.5 px-3 border border-border shadow-xs`):

```text
┌───────────────────────────────────────────────────────────────────────────────┐
│ [Modes / leftElement]   [Search Bar + Filter Chips + Clear]   [Views / CTAs]  │
└───────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼ (optional 720px dropdown when filter modal open)
                 ┌────────────────┴────────────────┐
                 │ Presets │ 2-Column Filter Fields │
                 └─────────────────────────────────┘
```

---

## 1. Layout Zones

### Left Zone (`leftElement`, `modes`, `activeMode`, `onModeChange`)
- Renders a segmented pill bar (`modes: TopBarMode[]`) where each mode supports an `id`, `label`, optional `icon`, and optional `badge` (e.g., item count).
- Renders `leftElement` right after the mode pills (e.g., custom dropdowns or workflow selectors).

### Middle Zone (Search & Advanced Filter Popup)
- Controlled by `showSearch` (default `true`). When `false`, renders a `flex-1` spacer so right-side controls stay right-aligned.
- Displays a `36px` tall search input (`h-[36px]`) with:
  - Horizontally scrollable `activeFilters` chips (`label: values.join(", ")`) with per-chip remove buttons (`onRemoveFilter(index)`).
  - Text input (`searchQuery`, `onSearchChange`, `searchPlaceholder`).
  - `✕ Clear all` button shown whenever `activeFilters.length > 0` or `searchQuery` is non-empty (calls `onClearAllFilters?.()` and `onSearchChange?.("")`).
  - Optional `resultsCount` label below the bar when `activeFilters.length > 0`.
- **Advanced Filter Modal Dropdown** (`720px` wide, opens on input click/focus when `customFilterModalContent`, `filterPresets`, `filterFields`, or `availableFilterFieldsToAdd` is provided, and closes on `Escape` or backdrop click):
  - **Left sidebar (`w-56`)**: `filterPresets` under `presetsTitle` (default `"Presets"`), with optional `count` badges and `isActive` styling.
  - **Right 2-column grid**: `filterFields` supporting `"text"`, `"select"`, `"multiselect"`, or custom `render()`.
  - **Add field**: `+ Add field` dropdown driven by `availableFilterFieldsToAdd`, `activeFilterFieldNames`, and `onAddFilterField`.
  - **Footer**: `Restore default fields` (`onRestoreDefaultFields`) and `Save filter` (`onSaveFilter`).

### Right Zone (Views, Secondary Actions, Primary Action)
Rendered in order from left to right:
1. `viewToggles`: Pill-grouped icon buttons (`TopBarViewToggle[]`) for switching views (e.g., Table / Kanban / Calendar).
2. `showFilterToggle`: `Filters` pill button (`isFilterOpen`, `onToggleFilter`).
3. `onImport` / `onExport`: `36px` circular icon buttons with loading/disabled states (`isImporting`, `isExporting`) and tooltips.
4. `secondaryActions` & `children`: Custom React nodes placed before the primary CTA.
5. `primaryAction`: Either a `PrimaryActionConfig` object (`{ label, icon?, onClick, disabled?, className? }`, rendered as a dark pill button with `+` icon by default) or a custom `ReactNode`.
6. `afterPrimaryAction`: Custom React node rendered after the primary CTA (e.g., export icon or `WorkflowGearDropdown`).

---

## 2. Props Reference

### Core & Visual Props
| Prop | Type | Default | Description |
|---|---|---|---|
| `className` | `string` | `""` | Extra CSS classes on the outer container |
| `isBottomPanelAttached` | `boolean` | `false` | When `true`, uses `rounded-t-xl rounded-b-none border-b-0` so a panel/table attaches flush underneath |

### Left Zone Props
| Prop | Type | Default | Description |
|---|---|---|---|
| `leftElement` | `ReactNode` | — | Custom element placed on the left (after `modes`) |
| `modes` | `TopBarMode[]` | — | Segmented mode pills (`{ id, label, icon?, badge? }`) |
| `activeMode` | `string` | — | Currently active mode `id` |
| `onModeChange` | `(modeId: string) => void` | — | Callback when a mode pill is clicked |

### Search & Filter Props
| Prop | Type | Default | Description |
|---|---|---|---|
| `showSearch` | `boolean` | `true` | Shows or hides the middle search bar |
| `searchQuery` | `string` | `""` | Controlled search text |
| `onSearchChange` | `(query: string) => void` | — | Search text change handler |
| `searchPlaceholder` | `string` | `"Search..."` | Placeholder text when no filter chips are active |
| `activeFilters` | `FilterTag[]` | `[]` | Active filter chips (`{ field, label, values }`) |
| `onRemoveFilter` | `(index: number) => void` | — | Removes a single filter chip by index |
| `onClearAllFilters` | `() => void` | — | Clears all filter chips (paired with clearing `searchQuery`) |
| `resultsCount` | `number` | — | Displays `"{resultsCount} results found"` when filter chips are active |

### Filter Modal Props
| Prop | Type | Default | Description |
|---|---|---|---|
| `showSearchModal` | `boolean` | — | Optional controlled open state for the filter popup |
| `onSearchModalToggle` | `(open: boolean) => void` | — | Controlled open-state toggle callback |
| `filterPresets` | `FilterPreset[]` | — | Left sidebar preset buttons (`{ id, label, count?, isActive?, onClick }`) |
| `presetsTitle` | `string` | `"Presets"` | Heading for the presets sidebar |
| `filterFields` | `FilterFieldConfig[]` | — | Fields rendered in the 2-column filter grid |
| `availableFilterFieldsToAdd` | `string[]` | — | Field names shown in the `+ Add field` menu |
| `activeFilterFieldNames` | `string[]` | — | Already-added field names (disabled with a check mark in `+ Add field`) |
| `onAddFilterField` | `(fieldName: string) => void` | — | Callback when adding a filter field |
| `onRestoreDefaultFields` | `() => void` | — | Callback for `Restore default fields` |
| `onSaveFilter` | `() => void` | — | Callback for `Save filter` |
| `customFilterModalContent` | `ReactNode` | — | Replaces the built-in presets/fields layout inside the `720px` popup |

### Right Zone Props
| Prop | Type | Default | Description |
|---|---|---|---|
| `viewToggles` | `TopBarViewToggle[]` | — | View switcher icon buttons (`{ id, label, icon, isActive?, onClick }`) |
| `showFilterToggle` | `boolean` | `false` | Shows the `Filters` toggle button |
| `isFilterOpen` | `boolean` | `false` | Active state styling for the `Filters` button |
| `onToggleFilter` | `() => void` | — | Click handler for `Filters` button |
| `onImport` / `isImporting` | `() => void` / `boolean` | — / `false` | Renders the Import icon button when `onImport` is provided |
| `onExport` / `isExporting` | `() => void` / `boolean` | — / `false` | Renders the Export icon button when `onExport` is provided |
| `secondaryActions` | `ReactNode` | — | Secondary buttons/controls placed before `primaryAction` |
| `children` | `ReactNode` | — | Additional custom controls placed after `secondaryActions` |
| `primaryAction` | `PrimaryActionConfig \| ReactNode` | — | Main CTA button or custom React node |
| `afterPrimaryAction` | `ReactNode` | — | Controls placed to the right of `primaryAction` |

---

## 3. Usage Example

```tsx
<PageTopBar
  modes={[
    { id: "claims", label: "All claims", badge: 12 },
    { id: "payers", label: "All payers", badge: 4 },
  ]}
  activeMode={pageTab}
  onModeChange={(id) => setPageTab(id as "claims" | "payers")}
  searchQuery={searchQuery}
  onSearchChange={setSearchQuery}
  searchPlaceholder="Search claims..."
  primaryAction={{
    label: "New claim",
    icon: <Plus className="w-4 h-4" />,
    onClick: () => setIsCreateOpen(true),
  }}
  afterPrimaryAction={
    <button type="button" onClick={() => setElgDrawer({})}>
      Verify eligibility
    </button>
  }
/>
```
