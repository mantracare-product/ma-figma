/**
 * CallAgentRulesView.tsx
 * Path: src/app/components/telephony/CallAgentRulesView.tsx
 *
 * Call agent rules list (Calls page > Agents view). Same table pattern as WhatsAppAgentRulesView:
 * checkbox, Rule Name, Direction, Transfer to Human, Status toggle, row actions, pagination.
 */

import React, { useMemo, useState } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import TableComponent, { TableColumn, TableRowAction } from "../ui/TableComponent";
import { Tooltip } from "../ui/Tooltip";
import { CallAgentRule, useCallAgentStore } from "../../../lib/callAgentStore";

export type CallAgentFilter = "all" | "active" | "inbound" | "outbound";

interface CallAgentRulesViewProps {
  searchQuery?: string;
  filterType?: CallAgentFilter;
  onEditRule?: (rule: CallAgentRule) => void;
}

export function getCallAgentCounts(rules: CallAgentRule[]) {
  return {
    all: rules.length,
    active: rules.filter((r) => r.is_active).length,
    inbound: rules.filter((r) => r.direction === "inbound").length,
    outbound: rules.filter((r) => r.direction === "outbound").length,
  };
}

export default function CallAgentRulesView({ searchQuery = "", filterType = "all", onEditRule }: CallAgentRulesViewProps) {
  const { rules, toggleRuleEnabled, duplicateRule, deleteRule } = useCallAgentStore();
  const [selectedIds, setSelectedIds] = useState<Set<any>>(new Set());

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rules
      .filter((r) => {
        if (filterType === "active" && !r.is_active) return false;
        if (filterType === "inbound" && r.direction !== "inbound") return false;
        if (filterType === "outbound" && r.direction !== "outbound") return false;
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q) ||
          r.phone_numbers.some((n) => n.toLowerCase().includes(q)) ||
          (r.system_prompt || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.priority - b.priority);
  }, [rules, filterType, searchQuery]);

  const columns: TableColumn<CallAgentRule>[] = [
    {
      id: "name",
      header: "RULE NAME",
      align: "left",
      render: (row) => (
        <Tooltip content={row.description || row.name} position="top">
          <button
            type="button"
            onClick={() => onEditRule?.(row)}
            className="text-xs font-bold text-fg hover:text-primary-fg-600 transition-colors text-left truncate block max-w-full cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {row.name}
          </button>
        </Tooltip>
      ),
    },
    {
      id: "direction",
      header: "DIRECTION",
      align: "left",
      render: (row) => (
        <Tooltip content={row.phone_numbers.length ? row.phone_numbers.join(", ") : "No phone numbers attached"} position="top">
          <span className="text-xs font-medium text-fg-muted cursor-help">
            {row.direction === "inbound" ? "Inbound" : "Outbound"}
          </span>
        </Tooltip>
      ),
    },
    {
      id: "handoff_conditions",
      header: "TRANSFER TO HUMAN",
      align: "left",
      render: (row) => {
        const conditions = row.handoff_enabled ? row.handoff_conditions : [];
        const conditionCount = conditions.length;
        if (conditionCount === 0) {
          return (
            <Tooltip content={!row.handoff_enabled ? "Transfer disabled (0 conditions)" : "0 transfer conditions"} position="top">
              <span className="text-xs font-medium text-fg-subtle cursor-help">0</span>
            </Tooltip>
          );
        }
        const tooltipContent = conditions
          .map((c, i) => `${i + 1}. ${c.prompt || c.title || "Condition"}\n   ↳ Numbers: ${(c.phoneNumbers || []).join(", ") || "—"}`)
          .join("\n\n");
        return (
          <Tooltip content={tooltipContent} position="top">
            <span className="text-xs font-medium text-fg-muted cursor-help">
              {conditionCount} {conditionCount === 1 ? "condition" : "conditions"}
            </span>
          </Tooltip>
        );
      },
    },
    {
      id: "status",
      header: "STATUS",
      align: "center",
      render: (row) => (
        <Tooltip content={row.is_active ? "Active" : "Inactive"} position="top">
          <label className="inline-flex items-center cursor-pointer" onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              checked={row.is_active}
              onChange={() => {
                toggleRuleEnabled(row.id);
                toast.success("Agent rule updated ✓");
              }}
              className="sr-only peer"
            />
            <div className="w-8 h-4.5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-primary-600 relative"></div>
          </label>
        </Tooltip>
      ),
    },
  ];

  const rowActions: TableRowAction<CallAgentRule>[] = [
    { label: "Edit Agent Rule", icon: <Pencil className="w-3.5 h-3.5" />, onClick: (r) => onEditRule?.(r) },
    {
      label: "Duplicate Rule",
      icon: <Copy className="w-3.5 h-3.5" />,
      onClick: (r) => {
        duplicateRule(r);
        toast.success(`Agent rule "${r.name}" duplicated ✓`);
      },
    },
    {
      label: "Delete Rule",
      icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-500" />,
      isDanger: true,
      onClick: (r) => {
        deleteRule(r.id);
        toast.success(`Agent rule "${r.name}" deleted`);
      },
    },
  ];

  const bulkActions = [
    {
      label: "Delete Selected",
      icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-500" />,
      isDanger: true,
      onClick: (ids: Set<any>) => {
        ids.forEach((id) => deleteRule(id));
        setSelectedIds(new Set());
        toast.success(`${ids.size} agent rules deleted`);
      },
    },
  ];

  return (
    <div className="space-y-4" style={{ fontFamily: "Outfit, sans-serif" }}>
      <TableComponent<CallAgentRule>
        data={filteredRules}
        columns={columns}
        rowActions={rowActions}
        enableSelection={true}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        bulkActions={bulkActions}
        onRowClick={(row) => onEditRule?.(row)}
        getRowId={(row) => row.id}
        tableId="call_agent_rules_table_v1"
        emptyMessage="No call agent rules found matching your filters. Click '+ New Rule' to create your first agent."
        defaultRowsPerPage={10}
      />
    </div>
  );
}
