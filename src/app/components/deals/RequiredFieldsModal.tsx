/**
 * RequiredFieldsModal.tsx
 * Path: src/app/components/deals/RequiredFieldsModal.tsx
 *
 * Dedicated modal dialog presented when a stage is moved manually and there are
 * missing mandatory required fields for the target stage.
 */

import React, { useState, useEffect } from "react";
import { X, ArrowRight, AlertCircle, Calendar, DollarSign, Check, Info } from "lucide-react";
import type { FieldDefinition } from "../../context/FieldRegistryContext";
import type { MissingRequiredField } from "../../../lib/processFieldValidation";
import { isFieldValueEmpty } from "../../../lib/processFieldValidation";

export interface RequiredFieldsModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  clientId: string;
  processName: string;
  targetStageName: string;
  missingFields: MissingRequiredField[];
  allFields: FieldDefinition[];
  initialValues?: Record<string, any>;
  onConfirm: (filledValues: Record<string, any>) => void;
  zIndex?: number;
}

export function RequiredFieldsModal({
  isOpen,
  onClose,
  clientName,
  processName,
  targetStageName,
  missingFields,
  allFields,
  initialValues = {},
  onConfirm,
  zIndex = 9999,
}: RequiredFieldsModalProps) {
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize values from initialValues whenever modal opens or missingFields change
  useEffect(() => {
    if (isOpen) {
      const initial: Record<string, any> = {};
      missingFields.forEach((mf) => {
        const val = initialValues[mf.key];
        initial[mf.key] = val !== undefined && val !== null ? val : "";
      });
      setFormValues(initial);
      setErrors({});
      setIsSubmitting(false);
    }
  }, [isOpen, missingFields, initialValues]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFieldChange = (key: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    missingFields.forEach((mf) => {
      const val = formValues[mf.key];
      if (isFieldValueEmpty(val)) {
        newErrors[mf.key] = `${mf.label || mf.key} is required.`;
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      onConfirm(formValues);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-emphasis/60 backdrop-blur-xs animate-in fade-in duration-200"
      style={{ zIndex }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-surface rounded-2xl shadow-2xl border border-line/80 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-line-subtle bg-gradient-to-r from-warning-500/10 via-warning-500/5 to-transparent flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning-500/15 border border-warning-500/30 text-warning-fg-600 flex items-center justify-center shrink-0 mt-0.5">
              <AlertCircle className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-fg">
                  Required Fields Needed
                </h3>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-warning-100 text-warning-fg-900 border border-warning-200">
                  {missingFields.length} {missingFields.length === 1 ? "field" : "fields"} required
                </span>
              </div>
              <p className="text-xs text-fg-tertiary mt-1 leading-relaxed">
                To move <strong className="text-fg">{clientName}</strong> to stage{" "}
                <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-primary-50 text-primary-fg-700 font-semibold border border-primary-200 text-[11px]">
                  {targetStageName}
                </span>{" "}
                in <span className="text-fg-secondary font-medium">{processName}</span>, please complete the required fields below.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-tertiary hover:bg-surface-muted transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {missingFields.map((mf) => {
            const fieldDef = allFields.find((f) => f.key === mf.key);
            const inputType = fieldDef?.inputType || "text";
            const val = formValues[mf.key] ?? "";
            const hasError = Boolean(errors[mf.key]);

            return (
              <div key={mf.key} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-fg-soft flex items-center gap-1">
                    {mf.label || fieldDef?.label || mf.key}
                    <span className="text-danger-fg-500 font-bold">*</span>
                  </label>
                  {fieldDef?.tooltip && (
                    <span className="text-[11px] text-fg-subtle" title={fieldDef.tooltip}>
                      <Info className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                {/* Field Controls based on type */}
                {inputType === "select" || inputType === "list_select" || inputType === "list" || inputType === "multiselect" ? (
                  <div className="relative">
                    <select
                      value={val}
                      onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                        hasError
                          ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                          : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                      }`}
                    >
                      <option value="">Select an option...</option>
                      {fieldDef?.options?.map((opt) => {
                        const optVal = typeof opt === "string" ? opt : opt.value;
                        const optLabel = typeof opt === "string" ? opt : opt.label || opt.value;
                        return (
                          <option key={optVal} value={optVal}>
                            {optLabel}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ) : inputType === "yes_no" ? (
                  <div className="flex items-center gap-2">
                    {["Yes", "No"].map((opt) => {
                      const isSelected = val === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleFieldChange(mf.key, opt)}
                          className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            isSelected
                              ? opt === "Yes"
                                ? "bg-success-500 text-fg-on-emphasis border-success-600 shadow-2xs"
                                : "bg-accent-rose-500 text-fg-on-emphasis border-accent-rose-600 shadow-2xs"
                              : "bg-surface border-line text-fg-secondary hover:bg-surface-subtle"
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : inputType === "textarea" || inputType === "richtext" ? (
                  <textarea
                    value={val}
                    onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                    placeholder={fieldDef?.placeholder || `Enter ${mf.label}...`}
                    rows={3}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all resize-none ${
                      hasError
                        ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                        : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                    }`}
                  />
                ) : inputType === "date" || inputType === "date_time" ? (
                  <div className="relative flex items-center">
                    <input
                      type="date"
                      value={val}
                      onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all ${
                        hasError
                          ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                          : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                      }`}
                    />
                    <Calendar className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                  </div>
                ) : inputType === "money" ? (
                  <div className="relative flex items-center">
                    <DollarSign className="w-4 h-4 text-fg-subtle absolute left-3 pointer-events-none" />
                    <input
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                      placeholder={fieldDef?.placeholder || "0.00"}
                      className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all ${
                        hasError
                          ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                          : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                      }`}
                    />
                  </div>
                ) : inputType === "number" ? (
                  <input
                    type="number"
                    value={val}
                    onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                    placeholder={fieldDef?.placeholder || "Enter number..."}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all ${
                      hasError
                        ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                        : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                    }`}
                  />
                ) : inputType === "email" ? (
                  <input
                    type="email"
                    value={val}
                    onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                    placeholder={fieldDef?.placeholder || "example@email.com"}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all ${
                      hasError
                        ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                        : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                    }`}
                  />
                ) : inputType === "file" ? (
                  <div className="space-y-1.5">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      data-testid={`required-file-${mf.key}`}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () =>
                          handleFieldChange(mf.key, { id: `doc-${Date.now()}`, name: f.name, mime: f.type, size: f.size, dataUrl: String(reader.result), at: Date.now() });
                        reader.readAsDataURL(f);
                      }}
                      className={`w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-surface-muted file:px-3 file:py-2 file:text-xs file:font-semibold file:text-fg-secondary hover:file:bg-surface-strong ${hasError ? "text-danger-fg-600" : "text-fg-tertiary"}`}
                    />
                    {val && typeof val === "object" && <p className="text-[11px] text-fg-muted">{val.name}</p>}
                  </div>
                ) : inputType === "tel" ? (
                  <input
                    type="tel"
                    value={val}
                    onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                    placeholder={fieldDef?.placeholder || "+1 (555) 000-0000"}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all ${
                      hasError
                        ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                        : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                    }`}
                  />
                ) : (
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => handleFieldChange(mf.key, e.target.value)}
                    placeholder={fieldDef?.placeholder || `Enter ${mf.label || "value"}...`}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium bg-surface focus:outline-none focus:ring-2 transition-all ${
                      hasError
                        ? "border-danger-300 focus:ring-danger-400/20 focus:border-danger-500"
                        : "border-line focus:ring-primary-500/20 focus:border-primary-500"
                    }`}
                  />
                )}

                {hasError && (
                  <p className="text-[11px] text-danger-fg-500 font-medium">{errors[mf.key]}</p>
                )}
              </div>
            );
          })}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-line-subtle bg-surface-subtle flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-strong/60 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold rounded-xl shadow-md shadow-primary-500/20 hover:shadow-lg hover:shadow-primary-500/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <span>Save & Move Stage</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default RequiredFieldsModal;
