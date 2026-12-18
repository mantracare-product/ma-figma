import React, { ReactNode, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  EllipsisVertical,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import type { PageTopBarProps, PrimaryActionConfig, FilterFieldConfig } from "../PageTopBar";
import { InfoTooltip } from "../../help/InfoTooltip";
import { MobileSheet } from "./MobileSheet";

const FONT = { fontFamily: "Outfit, sans-serif" } as const;

export interface MobilePageTopBarProps extends PageTopBarProps {
  isModalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  hasModalContent: boolean;
}

/**
 * Mobile (<md) presentation of PageTopBar. Same props, same handlers: only the
 * arrangement changes. Row A = context (modes / leftElement / view toggles),
 * Row B = search + filters + overflow + primary action.
 */
export function MobilePageTopBar({
  leftElement,
  modes,
  activeMode,
  onModeChange,
  showSearch = true,
  searchQuery = "",
  onSearchChange,
  searchPlaceholder = "Search...",
  activeFilters = [],
  onRemoveFilter,
  onClearAllFilters,
  resultsCount,
  filterPresets,
  presetsTitle = "Presets",
  filterFields,
  availableFilterFieldsToAdd,
  activeFilterFieldNames,
  onAddFilterField,
  onRestoreDefaultFields,
  onSaveFilter,
  customFilterModalContent,
  viewToggles,
  showFilterToggle,
  isFilterOpen,
  onToggleFilter,
  onImport,
  isImporting = false,
  onExport,
  isExporting = false,
  secondaryActions,
  primaryAction,
  afterPrimaryAction,
  children,
  className = "",
  isModalOpen,
  setModalOpen,
  hasModalContent,
}: MobilePageTopBarProps) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [modeSheetOpen, setModeSheetOpen] = useState(false);
  const modeBtnRef = useRef<HTMLButtonElement>(null);
  const modeReturnRef = useRef<HTMLElement | null>(null);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const overflowBtnRef = useRef<HTMLButtonElement>(null);
  const filterReturnRef = useRef<HTMLElement | null>(null);
  const overflowReturnRef = useRef<HTMLElement | null>(null);

  const hasFilterTags = activeFilters.length > 0;
  const showFilterButton = hasModalContent || Boolean(showFilterToggle);
  // Page opt-in: a lone secondary action (root has data-mtb-inline) shows directly instead of a ⋮ sheet.
  const inlineSecondary =
    React.isValidElement(secondaryActions) &&
    Boolean((secondaryActions.props as Record<string, unknown>)["data-mtb-inline"]) &&
    !onImport &&
    !onExport &&
    !children &&
    !afterPrimaryAction;
  const hasOverflow = inlineSecondary
    ? false
    : Boolean(onImport || onExport || secondaryActions || children || afterPrimaryAction);
  const hasModes = Boolean(modes && modes.length > 0);
  // Page opt-in: a leftElement whose root has data-mtb-first renders before the modes (Chats: channel first).
  const leftFirst =
    React.isValidElement(leftElement) &&
    Boolean((leftElement.props as Record<string, unknown>)["data-mtb-first"]);
  const hasViewToggles = Boolean(viewToggles && viewToggles.length > 0);

  // Close the overflow sheet when a Radix menu item (portaled outside the sheet)
  // is chosen, so the action's own modal is not fighting the sheet's focus trap.
  useEffect(() => {
    if (!overflowOpen) return;
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('[role="menuitem"]')) {
        overflowReturnRef.current = null;
        setTimeout(() => setOverflowOpen(false), 0);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [overflowOpen]);

  const openFilters = () => {
    if (hasModalContent) {
      filterReturnRef.current = filterBtnRef.current;
      setModalOpen(true);
    } else {
      onToggleFilter?.();
    }
  };

  const closeFilters = () => setModalOpen(false);
  const resetAll = () => {
    onClearAllFilters?.();
    onSearchChange?.("");
  };

  const runOverflowAction = (fn?: () => void) => {
    overflowReturnRef.current = null;
    setOverflowOpen(false);
    fn?.();
  };

  const onSlotClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const btn = (e.target as HTMLElement).closest("button");
    if (!btn || btn.getAttribute("aria-haspopup")) return; // menu triggers stay open
    const root = e.currentTarget;
    const before = root.querySelectorAll(".absolute").length;
    // An inline menu that opened as a result of this click keeps the sheet open;
    // anything else is an action, so hand focus to whatever it opens.
    setTimeout(() => {
      if (root.querySelectorAll(".absolute").length <= before) {
        overflowReturnRef.current = null;
        setOverflowOpen(false);
      }
    }, 0);
  };

  const filtersLabel = hasFilterTags
    ? `Filters, ${activeFilters.length} active`
    : "Filters";

  return (
    <div className={`flex flex-col gap-2 rounded-[20px] bg-muted p-2 ${className}`} style={FONT}>
      {/* ── Row 1: modes first, then selects (omitted when the page has neither) ── */}
      {(hasModes || leftElement || hasViewToggles) && (
        <div className="flex min-w-0 items-center gap-2">
          {hasModes && (modes!.length >= 5 || leftFirst) && (
            <>
              <button
                ref={modeBtnRef}
                type="button"
                onClick={() => {
                  modeReturnRef.current = modeBtnRef.current;
                  setModeSheetOpen(true);
                }}
                aria-haspopup="dialog"
                aria-expanded={modeSheetOpen}
                className={`mtb-hit flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 text-[12.5px] font-semibold text-fg-secondary-alt ${leftFirst ? "-order-1" : ""}`}
              >
                <span className="truncate">
                  {modes!.find((m) => m.id === activeMode)?.label ?? modes![0].label}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {modes!.find((m) => m.id === activeMode)?.badge !== undefined && (
                    <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-bold text-primary">
                      {modes!.find((m) => m.id === activeMode)?.badge}
                    </span>
                  )}
                  <ChevronDown className="h-4 w-4 text-fg-subtle-alt" aria-hidden="true" />
                </span>
              </button>
              <MobileSheet
                open={modeSheetOpen}
                onClose={() => setModeSheetOpen(false)}
                title="Select"
                returnFocusRef={modeReturnRef}
              >
                <div className="flex flex-col gap-0.5">
                  {modes!.map((mode) => {
                    const isActive = activeMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          onModeChange?.(mode.id);
                          setModeSheetOpen(false);
                        }}
                        className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-[15px] font-semibold ${
                          isActive ? "bg-primary-50 text-brand-fg" : "text-foreground active:bg-muted"
                        }`}
                      >
                        <span>{mode.label}</span>
                        <span className="flex items-center gap-2">
                          {mode.badge !== undefined && (
                            <span className="text-[12px] text-muted-foreground">{mode.badge}</span>
                          )}
                          {isActive && <Check className="h-4 w-4" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </MobileSheet>
            </>
          )}
          {hasModes && modes!.length < 5 && !leftFirst && (
            <div
              role="tablist"
              className="flex h-10 min-w-0 flex-1 items-center overflow-x-auto rounded-xl bg-border p-[3px] scrollbar-hide"
            >
              {modes!.map((mode) => {
                const isActive = activeMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={mode.label || mode.id}
                    onClick={() => onModeChange?.(mode.id)}
                    className={`mtb-hit-seg flex h-[34px] flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] ${modes!.length >= 3 ? "px-2 text-[12.5px]" : "px-3 text-[13px]"} font-semibold transition-all ${
                      isActive ? "bg-surface text-brand-fg shadow-2xs" : "text-fg-muted-alt"
                    }`}
                  >
                    {mode.icon}
                    <span className={mode.icon ? "sr-only" : undefined}>{mode.label}</span>
                    {mode.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 text-[10px] font-bold ${
                          isActive ? "bg-primary/10 text-primary" : "bg-surface/70 text-fg-muted-alt"
                        }`}
                      >
                        {mode.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {leftElement && (
            <div
              className={`mtb-left ${
                hasModes && leftFirst
                  ? "contents"
                  : `flex min-w-0 items-center gap-2 ${hasModes ? "max-w-[44%] shrink-0" : "mtb-left-solo flex-1"}`
              }`}
            >
              {leftElement}
            </div>
          )}
          {!hasModes && !leftElement && <div className="flex-1" />}
          {hasViewToggles && (
            <div
              role="group"
              aria-label="View"
              className="inline-flex h-10 shrink-0 items-center rounded-xl bg-border p-[3px]"
            >
              {viewToggles!.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={view.onClick}
                  aria-label={view.label}
                  aria-pressed={Boolean(view.isActive)}
                  title={view.label}
                  className={`mtb-hit-seg flex h-[34px] w-[34px] items-center justify-center rounded-[10px] transition-all ${
                    view.isActive ? "bg-surface text-brand-fg shadow-2xs" : "text-fg-muted-alt"
                  }`}
                >
                  {view.icon}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Row B: find and act ── */}
      <div className="flex min-w-0 items-center gap-2">
        {showSearch ? (
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-10 w-full min-w-0 text-ellipsis rounded-xl border border-border bg-surface pl-10 pr-10 text-[16px] text-fg-soft-alt2 outline-none placeholder:text-fg-subtle-alt focus:ring-2 focus:ring-primary/30"
            />
            {(searchQuery || hasFilterTags) && (
              <button
                type="button"
                aria-label="Clear search and filters"
                onClick={resetAll}
                className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {showFilterButton && (
          <button
            ref={filterBtnRef}
            type="button"
            onClick={openFilters}
            aria-label={filtersLabel}
            aria-haspopup={hasModalContent ? "dialog" : undefined}
            aria-expanded={hasModalContent ? isModalOpen : isFilterOpen}
            title="Filters"
            className={`mtb-hit relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              isFilterOpen || hasFilterTags
                ? "border-primary-200 bg-primary-50 text-brand-fg"
                : "border-border bg-surface text-fg-secondary"
            }`}
          >
            <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
            {hasFilterTags && (
              <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-emphasis-soft-alt3 px-1 text-[10px] font-bold leading-none text-fg-on-emphasis">
                {activeFilters.length}
              </span>
            )}
          </button>
        )}

        {inlineSecondary && <div className="mtb-inline-action flex shrink-0">{secondaryActions}</div>}

        {hasOverflow && (
          <button
            ref={overflowBtnRef}
            type="button"
            onClick={() => {
              overflowReturnRef.current = overflowBtnRef.current;
              setOverflowOpen(true);
            }}
            aria-label="More actions"
            aria-haspopup="dialog"
            aria-expanded={overflowOpen}
            title="More actions"
            className="mtb-hit flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-fg-secondary"
          >
            <EllipsisVertical className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        )}

        {primaryAction &&
          (React.isValidElement(primaryAction) ? (
            primaryAction
          ) : (
            <button
              type="button"
              onClick={(primaryAction as PrimaryActionConfig).onClick}
              disabled={(primaryAction as PrimaryActionConfig).disabled}
              aria-label={(primaryAction as PrimaryActionConfig).label}
              title={(primaryAction as PrimaryActionConfig).label}
              className="mtb-hit flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis shadow-xs transition-colors hover:bg-scrim disabled:opacity-60"
            >
              {(primaryAction as PrimaryActionConfig).icon || <Plus className="h-[18px] w-[18px]" />}
              <span className="hidden md:inline">{(primaryAction as PrimaryActionConfig).label}</span>
            </button>
          ))}
      </div>

      {/* ── Filters bottom sheet ── */}
      {hasModalContent && (
        <MobileSheet
          open={isModalOpen}
          onClose={closeFilters}
          title="Filters"
          returnFocusRef={filterReturnRef}
          headerAction={
            <button
              type="button"
              onClick={resetAll}
              className="flex h-11 items-center px-2 text-[14px] font-semibold text-brand-fg"
            >
              Reset
            </button>
          }
          footer={
            <button
              type="button"
              onClick={closeFilters}
              className="h-12 w-full rounded-2xl bg-emphasis-soft-alt3 text-[15px] font-semibold text-fg-on-emphasis hover:bg-scrim"
            >
              {resultsCount !== undefined
                ? `Show ${resultsCount} result${resultsCount === 1 ? "" : "s"}`
                : "Apply filters"}
            </button>
          }
        >
          {hasFilterTags && (
            <div className="mb-3 flex items-center gap-2 overflow-x-auto scrollbar-hide">
              {activeFilters.map((filter, index) => (
                <span
                  key={`${filter.field}-${index}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-primary-200 bg-primary-50 pl-3 pr-1 text-[12.5px] font-medium text-brand-fg"
                >
                  {filter.label}: {filter.values.join(", ")}
                  {onRemoveFilter && (
                    <button
                      type="button"
                      aria-label={`Remove filter ${filter.label}`}
                      onClick={() => onRemoveFilter(index)}
                      className="mtb-hit flex h-6 w-6 items-center justify-center rounded-full"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
          {customFilterModalContent ? (
            <div className="mtb-filter-custom">{customFilterModalContent}</div>
          ) : (
            <FilterSheetBody
              filterPresets={filterPresets}
              presetsTitle={presetsTitle}
              filterFields={filterFields}
              availableFilterFieldsToAdd={availableFilterFieldsToAdd}
              activeFilterFieldNames={activeFilterFieldNames}
              onAddFilterField={onAddFilterField}
              onRestoreDefaultFields={onRestoreDefaultFields}
              onSaveFilter={onSaveFilter}
            />
          )}
        </MobileSheet>
      )}

      {/* ── Overflow bottom sheet ── */}
      {hasOverflow && (
        <MobileSheet
          open={overflowOpen}
          keepMounted
          onClose={() => setOverflowOpen(false)}
          title="More actions"
          returnFocusRef={overflowReturnRef}
          bodyClassName="pb-2"
        >
          <div className="flex flex-col gap-0.5">
            {onImport && (
              <OverflowRow
                icon={<Upload className="h-5 w-5" />}
                label={isImporting ? "Importing..." : "Import"}
                disabled={isImporting}
                onClick={() => runOverflowAction(onImport)}
              />
            )}
            {onExport && (
              <OverflowRow
                icon={<Download className="h-5 w-5" />}
                label={isExporting ? "Exporting..." : "Export"}
                disabled={isExporting}
                onClick={() => runOverflowAction(onExport)}
              />
            )}
            {(secondaryActions || children || afterPrimaryAction) && (
              <div className="mtb-overflow-slot" onClick={onSlotClick}>
                {secondaryActions}
                {children}
                {afterPrimaryAction}
              </div>
            )}
          </div>
        </MobileSheet>
      )}
    </div>
  );
}

function OverflowRow({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold text-foreground active:bg-muted disabled:opacity-60"
    >
      <span className="text-fg-tertiary" aria-hidden="true">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

function FilterSheetBody({
  filterPresets,
  presetsTitle,
  filterFields,
  availableFilterFieldsToAdd,
  activeFilterFieldNames,
  onAddFilterField,
  onRestoreDefaultFields,
  onSaveFilter,
}: Pick<
  PageTopBarProps,
  | "filterPresets"
  | "presetsTitle"
  | "filterFields"
  | "availableFilterFieldsToAdd"
  | "activeFilterFieldNames"
  | "onAddFilterField"
  | "onRestoreDefaultFields"
  | "onSaveFilter"
>) {
  const [openFieldId, setOpenFieldId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      {filterPresets && filterPresets.length > 0 && (
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {presetsTitle}
          </p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide">
            {filterPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                aria-pressed={Boolean(preset.isActive)}
                onClick={preset.onClick}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold ${
                  preset.isActive
                    ? "border-transparent bg-emphasis-soft-alt3 text-fg-on-emphasis"
                    : "border-border bg-surface text-fg-secondary-alt"
                }`}
              >
                {preset.label}
                {preset.count !== undefined && (
                  <span className="text-[11px] opacity-80">{preset.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {filterFields && filterFields.length > 0 && (
        <div className="flex flex-col gap-3.5">
          {filterFields.map((field) => (
            <FieldControl
              key={field.id}
              field={field}
              isOpen={openFieldId === field.id}
              onToggle={() => setOpenFieldId(openFieldId === field.id ? null : field.id)}
            />
          ))}
        </div>
      )}

      {availableFilterFieldsToAdd && availableFilterFieldsToAdd.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={showAdd}
            onClick={() => setShowAdd((v) => !v)}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-link-alt/50 text-[14px] font-semibold text-link-alt"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add field
          </button>
          {showAdd && (
            <div className="mt-2 flex flex-col rounded-xl border border-border p-1">
              {availableFilterFieldsToAdd.map((name) => {
                const isAdded = activeFilterFieldNames?.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    disabled={isAdded}
                    onClick={() => {
                      onAddFilterField?.(name);
                      setShowAdd(false);
                    }}
                    className={`flex h-11 items-center justify-between rounded-lg px-3 text-[14px] ${
                      isAdded ? "text-fg-subtle-alt opacity-60" : "font-medium text-fg-secondary-alt"
                    }`}
                  >
                    <span>{name}</span>
                    {isAdded && <Check className="h-4 w-4 text-primary-fg-600" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(onRestoreDefaultFields || onSaveFilter) && (
        <div className="flex items-center justify-between border-t border-border pt-2">
          {onRestoreDefaultFields ? (
            <button
              type="button"
              onClick={onRestoreDefaultFields}
              className="flex h-11 items-center gap-1.5 text-[13px] text-muted-foreground"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Restore default fields
            </button>
          ) : (
            <span />
          )}
          {onSaveFilter && (
            <button
              type="button"
              onClick={onSaveFilter}
              className="flex h-11 items-center gap-1 text-[13px] font-semibold text-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Save filter
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FieldControl({
  field,
  isOpen,
  onToggle,
}: {
  field: FilterFieldConfig;
  isOpen: boolean;
  onToggle: () => void;
}) {
  if (field.render) return <div>{field.render()}</div>;

  const inputBase =
    "h-11 w-full rounded-xl border border-border bg-surface px-3 text-[16px] text-fg-secondary-alt outline-none focus:border-primary focus:ring-1 focus:ring-primary";

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {field.label}
        </label>
        {field.tooltip && <InfoTooltip text={field.tooltip} size="sm" />}
      </div>

      {field.type === "select" ? (
        <select
          value={field.value || ""}
          onChange={(e) => field.onChange?.(e.target.value)}
          aria-label={field.label}
          className={inputBase}
        >
          {field.options?.map((opt) => {
            const val = typeof opt === "string" ? opt : opt.value;
            const lbl = typeof opt === "string" ? opt : opt.label;
            return (
              <option key={val} value={val}>
                {lbl}
              </option>
            );
          })}
        </select>
      ) : field.type === "multiselect" ? (
        <div>
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onToggle}
            className={`${inputBase} flex items-center justify-between gap-2 text-left`}
          >
            <span className="truncate">
              {Array.isArray(field.value) && field.value.length > 0
                ? field.value.join(", ")
                : field.placeholder || `Select ${field.label.toLowerCase()}...`}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-fg-subtle-alt transition-transform ${isOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
          {isOpen && (
            <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-border p-1">
              {field.options?.map((opt) => {
                const val = typeof opt === "string" ? opt : opt.value;
                const lbl = typeof opt === "string" ? opt : opt.label;
                const isSelected = Array.isArray(field.value) && field.value.includes(val);
                return (
                  <label
                    key={val}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-[14px] font-medium text-fg-secondary-alt"
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        const current = Array.isArray(field.value) ? field.value : [];
                        field.onChange?.(
                          e.target.checked
                            ? [...current, val]
                            : current.filter((x: string) => x !== val),
                        );
                      }}
                      className="h-4 w-4 rounded text-primary"
                    />
                    <span className="truncate">{lbl}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <input
          type="text"
          placeholder={field.placeholder || `Filter by ${field.label.toLowerCase()}...`}
          value={field.value || ""}
          onChange={(e) => field.onChange?.(e.target.value)}
          className={inputBase}
        />
      )}
    </div>
  );
}

export default MobilePageTopBar;
