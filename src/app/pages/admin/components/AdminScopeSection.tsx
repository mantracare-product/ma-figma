import React from "react";
import { Globe } from "lucide-react";
import type { ScopingRule } from "../../../context/FieldRegistryContext";
import { AdminScopingRulesEditor } from "./AdminScopingRulesEditor";

interface AdminScopeSectionProps {
  scopingRules: ScopingRule[];
  onScopingRulesChange: (rules: ScopingRule[]) => void;
  title?: string;
  subtitle?: string;
}

export default function AdminScopeSection({
  scopingRules,
  onScopingRulesChange,
  title = "Admin Scope & Targeting",
  subtitle = "Scope this template to specific industry categories, industries, and locations. Leave empty for Global.",
}: AdminScopeSectionProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3.5 bg-slate-50/70 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1456f0] flex items-center justify-center shrink-0">
          <Globe className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      <div className="p-4">
        <AdminScopingRulesEditor
          rules={scopingRules}
          onChange={onScopingRulesChange}
          showHeader={false}
          allowEntities={false}
        />
      </div>
    </div>
  );
}
