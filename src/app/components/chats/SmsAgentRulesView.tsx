import React, { useMemo, useState } from "react";
import { Pencil, Copy, Trash2, SlidersHorizontal } from "lucide-react";
import TableComponent, { TableColumn, TableRowAction } from "../ui/TableComponent";
import { useSmsAgentStore, SmsAgentRule } from "../../../lib/smsAgentStore";
import { toast } from "sonner";

interface SmsAgentRulesViewProps {
  searchQuery?: string;
  filterType?: "all" | "active" | "inactive" | "template" | "new_message" | string;
  onEditRule?: (rule: SmsAgentRule) => void;
}

export default function SmsAgentRulesView({
  searchQuery = "",
  filterType = "all",
  onEditRule,
}: SmsAgentRulesViewProps) {
  const { rules, toggleRuleEnabled, duplicateRule, deleteRule } = useSmsAgentStore();
  const [selectedIds, setSelectedIds] = useState<Set<any>>(new Set());

  const filteredRules = useMemo(() => {
    return rules
      .filter((r) => {
        const isActive = r.is_active !== undefined ? r.is_active : r.enabled;
        if (filterType === "active" && !isActive) return false;
        if (filterType === "inactive" && isActive) return false;
        if (filterType === "template" && r.trigger_type !== "template_reply") return false;
        if (filterType === "new_message" && r.trigger_type !== "new_message") return false;

        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          (r.templateNames || []).some((tn) => tn.toLowerCase().includes(q)) ||
          (r.trigger_prompt || "").toLowerCase().includes(q) ||
          (r.agent_prompt || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.priority - b.priority);
  }, [rules, filterType, searchQuery]);

  const handleToggleStatus = (ruleId: string) => {
    toggleRuleEnabled(ruleId);
    toast.success("SMS agent rule updated");
  };

  const columns: TableColumn<SmsAgentRule>[] = [
    {
      id: "name",
      header: "RULE NAME",
      align: "left",
      width: "240px",
      render: (row) => (
        <button
          type="button"
          onClick={() => onEditRule?.(row)}
          className="text-xs font-bold text-fg-soft-alt hover:text-brand-fg transition-colors text-left cursor-pointer"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {row.name}
        </button>
      ),
    },
    {
      id: "trigger",
      header: "TRIGGER / TEMPLATE",
      align: "left",
      render: (row) => {
        if (row.trigger_type === "new_message") {
          return (
            <span className="text-xs text-fg-tertiary">
              New SMS{row.trigger_prompt ? ` · ${row.trigger_prompt}` : ""}
            </span>
          );
        }
        const names = row.templateNames || [];
        return (
          <span className="text-xs text-fg-tertiary">
            {names.length > 0 ? names[0] : "Template reply"}
            {names.length > 1 ? ` +${names.length - 1} more` : ""}
          </span>
        );
      },
    },
    {
      id: "reply_mode",
      header: "REPLY WITH",
      align: "left",
      width: "140px",
      render: (row) => (
        <span className="text-xs font-medium text-fg-tertiary">
          {row.reply_mode === "template" ? "SMS Template" : "AI Prompt"}{" "}
          <span className="text-fg-subtle">({row.send_mode === "auto" ? "Auto" : "Draft"})</span>
        </span>
      ),
    },
    {
      id: "handoff_conditions",
      header: "TRANSFER TO HUMAN",
      align: "left",
      width: "160px",
      render: (row) => {
        const count =
          row.handoff_enabled !== false && Array.isArray(row.handoff_conditions)
            ? row.handoff_conditions.length
            : 0;
        return count > 0 ? (
          <span className="text-xs font-medium text-fg-tertiary">
            {count} {count === 1 ? "condition" : "conditions"}
          </span>
        ) : (
          <span className="text-xs text-fg-subtle">—</span>
        );
      },
    },
    {
      id: "status",
      header: "STATUS",
      align: "left",
      width: "110px",
      render: (row) => {
        const isActive = row.is_active !== undefined ? row.is_active : row.enabled;
        return (
          <span className={`text-xs font-medium ${isActive ? "text-fg-tertiary" : "text-fg-subtle"}`}>
            {isActive ? "Active" : "Inactive"}
          </span>
        );
      },
    },
  ];

  const rowActions: TableRowAction<SmsAgentRule>[] = [
    {
      label: "Edit Rule",
      icon: <Pencil className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (row) => onEditRule?.(row),
    },
    {
      label: "Duplicate",
      icon: <Copy className="w-3.5 h-3.5 text-fg-muted" />,
      onClick: (row) => {
        duplicateRule(row.id);
        toast.success(`Duplicated "${row.name}"`);
      },
    },
    {
      label: "Toggle Status",
      icon: <SlidersHorizontal className="w-3.5 h-3.5 text-fg-muted" />,
      onClick: (row) => handleToggleStatus(row.id),
    },
    {
      label: "Delete Rule",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (row) => {
        deleteRule(row.id);
        toast.success(`Deleted "${row.name}"`);
      },
    },
  ];

  return (
    <TableComponent<SmsAgentRule>
      className="rounded-2xl border-line-alt/90 shadow-xs"
      data={filteredRules}
      columns={columns}
      getRowId={(r) => r.id}
      rowActions={rowActions}
      enableSelection={true}
      selectedIds={selectedIds}
      onSelectionChange={setSelectedIds}
      bulkActions={[
        {
          label: "Delete Selected",
          icon: <Trash2 className="w-3.5 h-3.5" />,
          isDanger: true,
          onClick: (ids) => {
            ids.forEach((id) => deleteRule(String(id)));
            setSelectedIds(new Set());
            toast.success("Selected SMS rules deleted");
          },
        },
      ]}
      onRowClick={(row) => onEditRule?.(row)}
      defaultRowsPerPage={20}
      emptyMessage="No SMS agent rules found. Click '+ New Rule' to automate SMS replies and transfers."
    />
  );
}
