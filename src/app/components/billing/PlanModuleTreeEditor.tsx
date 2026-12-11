import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import PremiumSelect from "../ui/PremiumSelect";
import {
  computeEffective,
  computeEffectiveGated,
  countEnabled,
  getRawValue,
  type ModuleAccessMap,
  type ModuleTreeNode,
  type TriState,
} from "../../../lib/planModuleTree";
import { isModuleOfferedForIndustry } from "../../../lib/plansBillingStore";

interface Props {
  tree: ModuleTreeNode[];
  access: ModuleAccessMap;
  industryCategory?: string;
  onChange: (next: ModuleAccessMap) => void;
}

const LABEL: Record<TriState, string> = { yes: "Yes", no: "No", inherit: "Inherit" };

/** Module → Sub-module → Feature matrix with Show and Available dropdowns. */
export default function PlanModuleTreeEditor({
  tree,
  access,
  industryCategory = "All",
  onChange,
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [availabilityOverrides, setAvailabilityOverrides] = useState<Record<string, boolean>>({});
  const effective = useMemo(() => computeEffective(tree, access), [tree, access]);
  const gated = useMemo(() => computeEffectiveGated(tree, access), [tree, access]);

  const toggle = (key: string) => setExpanded((p) => ({ ...p, [key]: !p[key] }));

  const setValue = (node: ModuleTreeNode, value: TriState) => {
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
    const raw = getRawValue(access, node);
    const options: TriState[] = node.level === 1 ? ["yes", "no"] : ["inherit", "yes", "no"];
    const muted = (node.level > 1 && !parentGated) || !offeredInIndustry;
    return (
      <div className={muted ? "opacity-60" : ""}>
        <PremiumSelect
          size="sm"
          value={offeredInIndustry ? raw : "no"}
          disabled={!offeredInIndustry}
          ariaLabel={`Show: ${node.label}`}
          options={options.map((o) => ({
            value: o,
            label: o === "inherit" ? `Inherit · ${effective[node.key] ? "Yes" : "No"}` : LABEL[o],
          }))}
          onChange={(val) => setValue(node, val as TriState)}
        />
      </div>
    );
  };

  const renderAvailableSelect = (node: ModuleTreeNode, offeredInIndustry: boolean) => {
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
          className={`border-t border-slate-100 ${
            !offeredInIndustry
              ? "bg-slate-50/40 opacity-70"
              : node.level === 1
                ? "bg-slate-50/70"
                : "bg-white hover:bg-slate-50/60"
          }`}
        >
          <td className="py-1.5 px-3">
            <div
              className={`flex items-center gap-1.5 ${
                node.level === 2
                  ? "pl-5 border-l-2 border-blue-400"
                  : node.level === 3
                    ? "pl-10 border-l-2 border-blue-300 ml-5"
                    : ""
              }`}
            >
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggle(node.key)}
                  className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-200 cursor-pointer shrink-0"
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
                    ? "text-xs font-bold text-slate-900"
                    : "text-[11px] font-semibold text-slate-800"
                } ${parentOff ? "opacity-60" : ""}`}
                title={node.label}
              >
                {node.label}
              </span>
              {!offeredInIndustry && node.level === 1 && (
                <span className="text-[10px] text-slate-500 italic">
                  Not offered for {industryCategory || "this industry"}
                </span>
              )}
              {parentOff && offeredInIndustry && (
                <span className="text-[10px] text-amber-600 italic">parent is off</span>
              )}
            </div>
          </td>
          <td className="py-1.5 px-2 w-[145px]">
            {renderShowSelect(node, parentGated, offeredInIndustry)}
          </td>
          <td className="py-1.5 px-2 w-[115px]">
            {renderAvailableSelect(node, offeredInIndustry)}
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
      <div className="border border-slate-200 rounded-none overflow-x-auto bg-white">
        <table className="w-full text-left border-collapse min-w-[500px]">
          <thead>
            <tr style={{ background: "linear-gradient(90deg, #181e25 0%, #2c3e50 100%)" }}>
              <th
                className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-white"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Entity
              </th>
              <th
                className="py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-white"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Show
              </th>
              <th
                className="py-2 px-2 text-[10px] font-bold uppercase tracking-wider text-white"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Available
              </th>
            </tr>
          </thead>
          <tbody>{tree.map((m) => renderNode(m, true, m.key))}</tbody>
        </table>
      </div>
    </div>
  );
}
