import React, { useState, useEffect, useRef } from "react";
import DrawerShell from "../ui/DrawerShell";
import { Sparkles, MessageSquare } from "lucide-react";
import { SmsTemplate } from "../../../lib/messagingTemplatesStore";
import DocumentSelectFieldsModal from "../ui/DocumentSelectFieldsModal";
import { toast } from "sonner";
import AdminScopeSection from "../../pages/admin/components/AdminScopeSection";
import type { ScopingRule } from "../../context/FieldRegistryContext";

interface SmsTemplateDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  template: SmsTemplate | null;
  onSave: (tpl: SmsTemplate) => void;
  isAdminMode?: boolean;
  scopingRules?: ScopingRule[];
  onScopingRulesChange?: (rules: ScopingRule[]) => void;
}

const CATEGORIES = [
  "Utility",
  "Follow-up",
  "Welcome / Onboarding",
  "Billing",
  "Clinical Care",
  "Marketing",
];

export default function SmsTemplateDrawer({
  isOpen,
  onClose,
  template,
  onSave,
  isAdminMode = false,
  scopingRules = [],
  onScopingRulesChange,
}: SmsTemplateDrawerProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Utility");
  const [bodyText, setBodyText] = useState("");
  const [variableModalOpen, setVariableModalOpen] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (template) {
      setName(template.name || "");
      setCategory(template.category || "Utility");
      setBodyText(template.bodyText || "");
    } else {
      setName("");
      setCategory("Utility");
      setBodyText("");
    }
  }, [template, isOpen]);

  const charCount = bodyText.length;
  const segments = Math.max(1, Math.ceil(charCount / 160));

  const handleInsertVariable = (token: string) => {
    const textarea = bodyRef.current;
    if (!textarea) {
      setBodyText((prev) => (prev ? `${prev} ${token}` : token));
    } else {
      const start = textarea.selectionStart ?? bodyText.length;
      const end = textarea.selectionEnd ?? bodyText.length;
      setBodyText(bodyText.substring(0, start) + token + bodyText.substring(end));
    }
    setVariableModalOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a template name");
      return;
    }
    if (!bodyText.trim()) {
      toast.error("Please enter the SMS message body");
      return;
    }
    onSave({
      id: template ? template.id : `sms-tpl-${Date.now()}`,
      name: name.trim(),
      category,
      bodyText: bodyText.trim(),
      lastModified: "Just now",
    });
    toast.success(template ? "SMS template updated" : "SMS template created");
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={template ? "Edit SMS Template" : "New SMS Template"}
      subtitle="Create reusable SMS templates with dynamic merge fields"
      width="max-w-lg"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-9 px-4 rounded-lg bg-brand hover:bg-primary-800-alt text-xs font-semibold text-fg-on-emphasis shadow-xs cursor-pointer"
          >
            {template ? "Save Changes" : "Create Template"}
          </button>
        </div>
      }
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
            Template Name <span className="text-danger-fg-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Appointment Reminder"
            className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-fg-secondary">
              SMS Message <span className="text-danger-fg-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => setVariableModalOpen(true)}
              className="h-7 px-2.5 text-xs font-medium text-fg-secondary bg-surface border border-line rounded-md hover:bg-surface-subtle flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-primary-fg-600" />
              <span>Insert variable</span>
            </button>
          </div>
          <textarea
            ref={bodyRef}
            rows={5}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            placeholder="Hi {{client_name}}, reminder for your appointment on {{appointment_date}}..."
            className="w-full p-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
          />
          <div className="flex items-center justify-between mt-1.5 text-[11px] text-fg-muted">
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="w-3 h-3 text-success-fg-600" />
              <span>Standard SMS GSM-7</span>
            </span>
            <span>
              {charCount} chars · {segments} {segments === 1 ? "segment" : "segments"}
            </span>
          </div>
        </div>

        {isAdminMode && onScopingRulesChange && (
          <AdminScopeSection
            scopingRules={scopingRules}
            onScopingRulesChange={onScopingRulesChange}
          />
        )}
      </form>

      <DocumentSelectFieldsModal
        isOpen={variableModalOpen}
        onClose={() => setVariableModalOpen(false)}
        onInsert={handleInsertVariable}
        tokenFormat="double_curly"
        zIndex={10050}
      />
    </DrawerShell>
  );
}
