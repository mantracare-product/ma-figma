import React, { useMemo, useState, useRef, useEffect } from "react";
import { ChevronDown, Globe, Check } from "lucide-react";
import PremiumSelect from "../ui/PremiumSelect";
import {
  computeEffective,
  computeEffectiveGated,
  getRawValue,
  type ModuleAccessMap,
  type ModuleTreeNode,
  type TriState,
} from "../../../lib/planModuleTree";
import { isModuleOfferedForIndustry, SUPPORTED_COUNTRIES } from "../../../lib/plansBillingStore";

interface Props {
  tree: ModuleTreeNode[];
  access: ModuleAccessMap;
  industryCategory?: string;
  onChange: (next: ModuleAccessMap) => void;
  countryScope?: Record<string, string[]>;
  onCountryScopeChange?: (next: Record<string, string[]>) => void;
}

const LABEL: Record<TriState, string> = { yes: "Yes", no: "No", inherit: "Inherit" };

/** Module → Sub-module → Feature matrix with Show and Available dropdowns. */
export default function PlanModuleTreeEditor({
  tree,
  access,
  industryCategory = "All",
  onChange,
  countryScope = {},
  onCountryScopeChange,
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [availabilityOverrides, setAvailabilityOverrides] = useState<Record<string, boolean>>({});
  const [openCountryKey, setOpenCountryKey] = useState<string | null>(null);
  const countryDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openCountryKey) return;
    const handleOutside = (e: MouseEvent) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(e.target as Node)) {
        setOpenCountryKey(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openCountryKey]);

  const effective = useMemo(() => computeEffective(tree, access), [tree, access]);
  const gated = useMemo(() => computeEffectiveGated(tree, access), [tree, access]);

  const availableCountries = useMemo(
    () => Array.from(new Set(SUPPORTED_COUNTRIES.map((c) => c.country))),
    []
  );

  const toggleCountryForNode = (nodeKey: string, countryName: string) => {
    if (!onCountryScopeChange) return;
    const current = countryScope[nodeKey] || [];
    const exists = current.includes(countryName);
    const nextList = exists ? current.filter((c) => c !== countryName) : [...current, countryName];
    const next = { ...countryScope };
    if (nextList.length === 0) {
      delete next[nodeKey];
    } else {
      next[nodeKey] = nextList;
    }
    onCountryScopeChange(next);
  };

  const setAllCountriesForNode = (nodeKey: string) => {
    if (!onCountryScopeChange) return;
    const next = { ...countryScope };
    delete next[nodeKey];
    onCountryScopeChange(next);
  };

  const renderCountryScopeSelect = (node: ModuleTreeNode) => {
    const selected = countryScope[node.key] || [];
    const isAll = selected.length === 0;
    const label = isAll
      ? "All Countries"
      : selected.length === 1
      ? selected[0]
      : `${selected.length} countries`;
    const isDropdownOpen = openCountryKey === node.key;

    return (
      <div className="relative" ref={isDropdownOpen ? countryDropdownRef : undefined}>
        <button
          type="button"
          onClick={() => setOpenCountryKey(isDropdownOpen ? null : node.key)}
          className="w-full h-7 px-2 rounded-lg border border-line bg-surface hover:border-line-strong flex items-center justify-between gap-1 text-[11px] font-medium text-fg-secondary cursor-pointer transition-colors"
          title={isAll ? "Available in all countries" : selected.join(", ")}
        >
          <span className="flex items-center gap-1 truncate">
            <Globe className="w-3 h-3 text-fg-muted shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          <ChevronDown className="w-3 h-3 text-fg-muted shrink-0" />
        </button>

        {isDropdownOpen && (
          <div className="absolute right-0 mt-1 w-48 max-h-56 overflow-y-auto rounded-xl border border-line bg-surface shadow-lg z-40 p-1 space-y-0.5">
            <button
              type="button"
              onClick={() => setAllCountriesForNode(node.key)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                isAll
                  ? "bg-primary-50/70 text-brand-fg font-semibold"
                  : "text-fg-secondary hover:bg-surface-subtle"
              }`}
            >
              <span>All Countries</span>
              {isAll && <Check className="w-3 h-3 text-brand-fg" />}
            </button>
            <div className="border-t border-line-subtle my-0.5" />
            {availableCountries.map((country) => {
              const checked = selected.includes(country);
              return (
                <button
                  key={country}
                  type="button"
                  onClick={() => toggleCountryForNode(node.key, country)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer transition-colors ${
                    checked
                      ? "bg-primary-50/60 text-brand-fg font-semibold"
                      : "text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  <span className="truncate">{country}</span>
                  {checked && <Check className="w-3 h-3 text-brand-fg shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const toggle = (key: string) => setExpanded((p) => ({ ...p, [key]: !p[key] }));

  const setValue = (node: ModuleTreeNode, value: TriState) => {
    if (node.isDefault) return;
    const next = { ...access };
    if (value === "inherit") delete next[node.key];
    else next[node.key] = value;
    onChange(next);
  };

  const renderShowSelect = (
    node: ModuleTreeNode,
    parentGated: boolean,
    offeredInIndustry: boolean
  ) => {
    if (node.isDefault) {
      return (
        <div className="opacity-75">
          <PremiumSelect
            size="sm"
            value="yes"
            disabled
            ariaLabel={`Show: ${node.label} (Default)`}
            options={[{ value: "yes", label: "Yes" }]}
            onChange={() => {}}
          />
        </div>
      );
    }
    const displayValue: "yes" | "no" = !offeredInIndustry
      ? "no"
      : effective[node.key]
      ? "yes"
      : "no";
    const muted = (node.level > 1 && !parentGated) || !offeredInIndustry;
    return (
      <div className={muted ? "opacity-60" : ""}>
        <PremiumSelect
          size="sm"
          value={displayValue}
          disabled={!offeredInIndustry}
          ariaLabel={`Show: ${node.label}`}
          options={[
            { value: "yes", label: LABEL.yes },
            { value: "no", label: LABEL.no },
          ]}
          onChange={(val) => setValue(node, val as TriState)}
        />
      </div>
    );
  };

  const renderAvailableSelect = (node: ModuleTreeNode, offeredInIndustry: boolean) => {
    if (node.isDefault) {
      return (
        <div className="opacity-75">
          <PremiumSelect
            size="sm"
            value="yes"
            disabled
            ariaLabel={`Available: ${node.label} (Default)`}
            options={[{ value: "yes", label: "Yes" }]}
            onChange={() => {}}
          />
        </div>
      );
    }
    return (
      <PremiumSelect
        size="sm"
        value={offeredInIndustry ? "yes" : "no"}
        ariaLabel={`Available: ${node.label}`}
        options={[
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ]}
        onChange={(val) => {
          const nextVal = val === "yes";
          setAvailabilityOverrides((prev) => ({ ...prev, [node.key]: nextVal }));
          if (!nextVal) {
            setValue(node, "no");
          }
        }}
      />
    );
  };

  const renderNode = (
    node: ModuleTreeNode,
    parentGated: boolean,
    rootModuleId: string
  ): React.ReactNode => {
    const hasChildren = !!node.children?.length;
    const isOpen = !!expanded[node.key];
    const parentOff = node.level > 1 && !parentGated;
    const defaultOffered = isModuleOfferedForIndustry(rootModuleId, industryCategory);
    const offeredInIndustry =
      availabilityOverrides[node.key] !== undefined
        ? availabilityOverrides[node.key]
        : defaultOffered;

    return (
      <React.Fragment key={node.key}>
        <tr
          className={`border-t border-line-subtle ${
            !offeredInIndustry
              ? "bg-surface-subtle/40 opacity-70"
              : node.level === 1
                ? "bg-surface-subtle/70"
                : "bg-surface hover:bg-surface-subtle/60"
          }`}
        >
          <td className="py-1.5 px-3">
            <div
              className={`flex items-center gap-1.5 ${
                node.level === 2
                  ? "pl-5 border-l-2 border-primary-400"
                  : node.level === 3
                    ? "pl-10 border-l-2 border-primary-300 ml-5"
                    : ""
              }`}
            >
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggle(node.key)}
                  className="w-3.5 h-3.5 rounded-full border border-line-strong flex items-center justify-center text-fg-secondary hover:bg-surface-strong cursor-pointer shrink-0"
                  title={isOpen ? "Collapse" : "Expand"}
                >
                  <ChevronDown
                    className={`w-2 h-2 stroke-[2.5] transition-transform duration-200 ${
                      isOpen ? "" : "-rotate-90"
                    }`}
                  />
                </button>
              ) : (
                <div className="w-3.5 shrink-0" />
              )}
              <span
                className={`truncate ${
                  node.level === 1
                    ? "text-xs font-bold text-fg"
                    : "text-[11px] font-semibold text-fg-soft"
                } ${parentOff ? "opacity-60" : ""}`}
                title={node.label}
              >
                {node.label}
              </span>
              {node.isDefault && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-surface-strong/80 text-fg-tertiary text-[10px] font-semibold shrink-0">
                  Default
                </span>
              )}
              {!offeredInIndustry && node.level === 1 && (
                <span className="text-[10px] text-fg-muted italic">
                  Not offered for {industryCategory || "this industry"}
                </span>
              )}
              {parentOff && offeredInIndustry && (
                <span className="text-[10px] text-warning-fg-600 italic">parent is off</span>
              )}
            </div>
          </td>
          <td className="py-1.5 px-2 w-[145px]">
            {renderShowSelect(node, parentGated, offeredInIndustry)}
          </td>
          <td className="py-1.5 px-2 w-[115px]">
            {renderAvailableSelect(node, offeredInIndustry)}
          </td>
          <td className="py-1.5 px-2 w-[155px]">
            {renderCountryScopeSelect(node)}
          </td>
        </tr>
        {hasChildren &&
          isOpen &&
          node.children!.map((c) => renderNode(c, gated[node.key], rootModuleId))}
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="border border-line rounded-none overflow-x-auto bg-surface">
        <table className="w-full text-left border-collapse min-w-[520px]">
          <thead>
            <tr style={{ background: "linear-gradient(90deg, #181e25 0%, #2c3e50 100%)" }}>
              <th
                className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-fg-on-emphasis"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Entity
              </th>
              <th
                className="py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-fg-on-emphasis"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Show
              </th>
              <th
                className="py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-fg-on-emphasis"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Available
              </th>
              <th
                className="py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-fg-on-emphasis"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Country Scope
              </th>
            </tr>
          </thead>
          <tbody>{tree.map((m) => renderNode(m, true, m.key))}</tbody>
        </table>
      </div>
    </div>
  );
}
