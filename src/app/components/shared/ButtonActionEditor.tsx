import React from "react";
import { Plus, Trash2, Phone, ExternalLink, Mail, MessageSquare } from "lucide-react";
import { ButtonAction } from "../../../lib/chatbotTypes";

interface ButtonActionEditorProps {
  buttons: Array<ButtonAction | string>;
  onChange: (buttons: ButtonAction[]) => void;
  maxButtons?: number;
  label?: string;
  description?: string;
}

export default function ButtonActionEditor({
  buttons = [],
  onChange,
  maxButtons = 3,
  label = "Buttons / Actions",
  description = "Configure quick reply choices or client actions (call, link, email)."
}: ButtonActionEditorProps) {

  const safeButtons: ButtonAction[] = buttons.map((b, i) =>
    typeof b === "string"
      ? { id: `btn-${i}`, label: b, actionType: "quick_reply" as const, value: "" }
      : { id: b?.id || `btn-${i}`, label: b?.label || "", actionType: b?.actionType || "quick_reply", value: b?.value || "" }
  );

  const handleAdd = () => {
    if (safeButtons.length >= maxButtons) return;
    const newBtn: ButtonAction = {
      id: `btn-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      label: "",
      actionType: "quick_reply",
      value: ""
    };
    onChange([...safeButtons, newBtn]);
  };

  const handleRemove = (index: number) => {
    onChange(safeButtons.filter((_, i) => i !== index));
  };

  const handleChange = (index: number, patch: Partial<ButtonAction>) => {
    const updated = safeButtons.map((btn, i) => {
      if (i !== index) return btn;
      const next = { ...btn, ...patch };
      // Reset value if actionType changes to quick_reply
      if (patch.actionType === "quick_reply") {
        next.value = "";
      }
      return next;
    });
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      {label && (
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-xs font-bold text-fg-secondary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
              {label}
            </label>
            {description && <p className="text-[11px] text-fg-muted-alt">{description}</p>}
          </div>
          <span className="text-[10px] font-semibold text-fg-subtle-alt bg-surface-muted-alt px-2 py-0.5 rounded-full">
            {safeButtons.length}/{maxButtons}
          </span>
        </div>
      )}

      <div className="space-y-2">
        {safeButtons.map((btn, idx) => (
          <div key={btn.id || idx} className="p-3 border border-line-alt rounded-lg bg-surface-subtle/50 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={btn.label}
                onChange={e => handleChange(idx, { label: e.target.value })}
                placeholder={`Button ${idx + 1} Label`}
                className="flex-1 px-3 py-1.5 border border-line-alt rounded-md text-xs bg-surface text-fg-soft-alt2 focus:outline-none focus:ring-1 focus:ring-primary-500 font-medium"
              />
              <select
                value={btn.actionType || "quick_reply"}
                onChange={e => handleChange(idx, { actionType: e.target.value as ButtonAction["actionType"] })}
                className="px-2.5 py-1.5 border border-line-alt rounded-md text-xs bg-surface text-fg-soft-alt2 focus:outline-none focus:ring-1 focus:ring-primary-500 font-medium"
              >
                <option value="quick_reply">Quick Reply</option>
                <option value="call">Call Phone</option>
                <option value="url">Open URL</option>
                <option value="email">Send Email</option>
              </select>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="p-1.5 text-fg-subtle-alt hover:text-danger-fg-600 hover:bg-danger-50 rounded-md transition-colors"
                title="Remove button"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Conditional input based on actionType */}
            {btn.actionType === "call" && (
              <div className="flex items-center gap-2 pl-1">
                <Phone className="w-3.5 h-3.5 text-accent-green-fg-600 shrink-0" />
                <input
                  type="tel"
                  value={btn.value || ""}
                  onChange={e => handleChange(idx, { value: e.target.value })}
                  placeholder="Phone number (e.g. +1 555 123 4567)"
                  className="flex-1 px-2.5 py-1 border border-line-alt rounded text-xs bg-surface text-fg-soft-alt2 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            )}

            {btn.actionType === "url" && (
              <div className="flex items-center gap-2 pl-1">
                <ExternalLink className="w-3.5 h-3.5 text-primary-fg-600 shrink-0" />
                <input
                  type="url"
                  value={btn.value || ""}
                  onChange={e => handleChange(idx, { value: e.target.value })}
                  placeholder="URL (e.g. https://mantrahealth.com/book)"
                  className="flex-1 px-2.5 py-1 border border-line-alt rounded text-xs bg-surface text-fg-soft-alt2 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            )}

            {btn.actionType === "email" && (
              <div className="flex items-center gap-2 pl-1">
                <Mail className="w-3.5 h-3.5 text-accent-purple-fg-600 shrink-0" />
                <input
                  type="email"
                  value={btn.value || ""}
                  onChange={e => handleChange(idx, { value: e.target.value })}
                  placeholder="Email address (e.g. support@mantrahealth.com)"
                  className="flex-1 px-2.5 py-1 border border-line-alt rounded text-xs bg-surface text-fg-soft-alt2 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {safeButtons.length < maxButtons && (
        <button
          type="button"
          onClick={handleAdd}
          className="flex items-center gap-1.5 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:bg-primary-50 px-3 py-1.5 rounded-lg border border-primary-200 border-dashed transition-colors w-full justify-center"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Button
        </button>
      )}
    </div>
  );
}
