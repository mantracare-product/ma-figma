import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  computeEffective,
  computeEffectiveGated,
  countEnabled,
  getRawValue,
  type ModuleAccessMap,
  type ModuleTreeNode,
  type TriState,
} from "../../../lib/planModuleTree";

interface Props {
  tree: ModuleTreeNode[];
  access: ModuleAccessMap;
  onChange: (next: ModuleAccessMap) => void;
}

const LABEL: Record<TriState, string> = { yes: "Yes", no: "No", inherit: "Inherit" };

/** Module → Sub-module → Feature matrix (same look as Team → Edit Permission → Module access). */
export default function PlanModuleTreeEditor({ tree, access, onChange }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const effective = useMemo(() => computeEffective(tree, access), [tree, access]);
  const gated = useMemo(() => computeEffectiveGated(tree, access), [tree, access]);

  const toggle = (key: string) => setExpanded((p) => ({ ...p, [key]: !p[key] }));
  const allKeys = useMemo(() => {
    const keys: string[] = [];
    const walk = (n: ModuleTreeNode) => {
      if (n.children?.length) keys.push(n.key);
      n.children?.forEach(walk);
    };
    tree.forEach(walk);
    return keys;
  }, [tree]);

  const setValue = (node: ModuleTreeNode, value: TriState) => {
    const next = { ...access };
    if (value === "inherit") delete next[node.key];
    else next[node.key] = value;
    onChange(next);
  };

  const renderSelect = (node: ModuleTreeNode, parentGated: boolean) => {
    const raw = getRawValue(access, node);
    const isInherit = raw === "inherit";
    const options: TriState[] = node.level === 1 ? ["yes", "no"] : ["inherit", "yes", "no"];
    const muted = node.level > 1 && !parentGated;
    return (
      <div className="relative">
        <select
          value={raw}
          onChange={(e) => setValue(node, e.target.value as TriState)}
          className={`w-full h-7 pl-2.5 pr-6 rounded-lg text-[11px] font-medium border shadow-2xs bg-white appearance-none cursor-pointer outline-none focus:border-blue-500 ${
            isInherit ? "text-slate-400 italic border-gray-200" : "text-gray-800 border-gray-200"
          } ${muted ? "opacity-60" : ""}`}
          aria-label={`Included: ${node.label}`}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o === "inherit" ? `Inherit · ${effective[node.key] ? "Yes" : "No"}` : LABEL[o]}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3 h-3 text-gray-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    );
  };

  const renderNode = (node: ModuleTreeNode, parentGated: boolean): React.ReactNode => {
    const hasChildren = !!node.children?.length;
    const isOpen = !!expanded[node.key];
    const parentOff = node.level > 1 && !parentGated;
    return (
      <React.Fragment key={node.key}>
        <tr className={`border-t border-slate-100 ${node.level === 1 ? "bg-slate-50/70" : "bg-white hover:bg-slate-50/60"}`}>
          <td className="py-1.5 px-3">
            <div
              className={`flex items-center gap-1.5 ${
                node.level === 2 ? "pl-5 border-l-2 border-blue-400" : node.level === 3 ? "pl-10 border-l-2 border-blue-300 ml-5" : ""
              }`}
            >
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggle(node.key)}
                  className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-200 cursor-pointer shrink-0"
                  title={isOpen ? "Collapse" : "Expand"}
                >
                  <ChevronDown className={`w-2 h-2 stroke-[2.5] transition-transform duration-200 ${isOpen ? "" : "-rotate-90"}`} />
                </button>
              ) : (
                <div className="w-3.5 shrink-0" />
              )}
              <span
                className={`truncate ${node.level === 1 ? "text-xs font-bold text-slate-900" : "text-[11px] font-semibold text-slate-800"} ${
                  parentOff ? "opacity-60" : ""
                }`}
                title={node.label}
              >
                {node.label}
              </span>
              {hasChildren && node.level === 1 && (
                <span className="text-[10px] text-slate-500 font-normal tabular-nums">
                  ({countEnabled(tree, access, node.key).on}/{countEnabled(tree, access, node.key).total} enabled)
                </span>
              )}
              {hasChildren && node.level === 2 && (
                <span className="text-[9px] text-slate-400 font-normal">({node.children!.length} features)</span>
              )}
              {parentOff && <span className="text-[10px] text-amber-600 italic">parent is off</span>}
            </div>
          </td>
          <td className="py-1.5 px-1.5 w-[170px]">{renderSelect(node, parentGated)}</td>
        </tr>
        {hasChildren && isOpen && node.children!.map((c) => renderNode(c, gated[node.key]))}
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setExpanded(Object.fromEntries(allKeys.map((k) => [k, true])))}
          className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
        >
          Expand all
        </button>
        <span className="text-slate-300">|</span>
        <button type="button" onClick={() => setExpanded({})} className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer">
          Collapse all
        </button>
      </div>
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr style={{ background: "linear-gradient(90deg, #181e25 0%, #2c3e50 100%)" }}>
              <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-white" style={{ fontFamily: "Outfit, sans-serif" }}>
                Entity
              </th>
              <th className="py-2 px-1.5 text-[10px] font-bold uppercase tracking-wider text-white" style={{ fontFamily: "Outfit, sans-serif" }}>
                Included
              </th>
            </tr>
          </thead>
          <tbody>{tree.map((m) => renderNode(m, true))}</tbody>
        </table>
      </div>
    </div>
  );
}
