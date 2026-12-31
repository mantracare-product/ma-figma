import React, { useContext, useMemo } from "react";
import { ExternalLink } from "lucide-react";
import { InfoTooltip } from "../help/InfoTooltip";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import { FieldBindContext } from "../fields/FieldBindContext";
import {
  useFieldRegistry,
  type FieldModule,
} from "../../context/FieldRegistryContext";
import { isVisibleWhen } from "../../../lib/fieldVisibility";

export interface TaskStyleSectionDef {
  id: string;
  title: string;
  description?: string;
  fieldKeys: string[];
}

export interface TaskStyleSectionsProps {
  customFieldsModule: FieldModule;
  sections: TaskStyleSectionDef[];
  fieldValues: Record<string, any>;
  onFieldValueChange: (key: string, value: any) => void;
  columns?: 1 | 2;
  region?: "US" | "IN";
  highlightRequiredKeys?: string[];
  fieldOptionsOverride?: Record<string, Array<{ id?: number | string; label: string; value: string }>>;
  fieldLabelOverride?: Record<string, string>;
  fieldRequiredOverride?: Record<string, boolean>;
  visibilityContext?: Record<string, any>;
  renderSectionFooter?: (section: TaskStyleSectionDef) => React.ReactNode;
}

export default function TaskStyleSections({
  customFieldsModule,
  sections,
  fieldValues,
  onFieldValueChange,
  columns = 1,
  region = "US",
  highlightRequiredKeys = [],
  fieldOptionsOverride,
  fieldLabelOverride,
  fieldRequiredOverride,
  visibilityContext,
  renderSectionFooter,
}: TaskStyleSectionsProps) {
  const { getAllFields } = useFieldRegistry();
  const bindCtx = useContext(FieldBindContext);

  const fieldByKey = useMemo(() => {
    const map: Record<string, any> = {};
    getAllFields(customFieldsModule).forEach((f) => {
      map[f.key] = f;
    });
    return map;
  }, [getAllFields, customFieldsModule]);

  const visCtx = visibilityContext ?? bindCtx?.visibility ?? fieldValues;

  return (
    <div className="space-y-4">
      {sections.map((sec) => {
        const visibleKeys = sec.fieldKeys.filter((k) => {
          const f = fieldByKey[k];
          if (!f) return false;
          return isVisibleWhen(f.visibleWhen, visCtx);
        });
        if (visibleKeys.length === 0) return null;

        return (
          <div
            key={sec.id}
            className="rounded-xl border border-line bg-surface p-4 space-y-3.5"
          >
            <div className="flex items-center gap-1.5 pb-1 border-b border-line-subtle">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                {sec.title}
              </h3>
              {sec.description && <InfoTooltip content={sec.description} />}
            </div>

            <div
              className={
                columns === 2
                  ? "grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                  : "space-y-3.5"
              }
            >
              {visibleKeys.map((key) => {
                const f = fieldByKey[key];
                const bindInfo = bindCtx?.bind?.[key];
                const overrideOpts =
                  fieldOptionsOverride?.[key] ??
                  (bindCtx?.options as Record<string, any> | undefined)?.[key];
                const resolvedField = overrideOpts
                  ? { ...f, options: overrideOpts }
                  : f;
                const isInvalid = highlightRequiredKeys.includes(key);
                const isReadOnly = Boolean(f.readOnly || bindInfo?.readOnly);
                const labelText = fieldLabelOverride?.[key] || f.label;
                const isReq =
                  fieldRequiredOverride && key in fieldRequiredOverride
                    ? fieldRequiredOverride[key]
                    : Boolean(f.required);
                const tooltipText =
                  region === "IN"
                    ? f.helpTextIN || f.helpText || f.tooltip || ""
                    : f.helpText || f.tooltip || "";

                return (
                  <div key={key} className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <label className="text-[13px] font-medium text-fg-secondary truncate">
                          {labelText}
                          {isReq && (
                            <span className="text-danger-fg-500 ml-0.5">*</span>
                          )}
                        </label>
                        {tooltipText && <InfoTooltip content={tooltipText} />}
                      </div>
                      {bindInfo?.label &&
                        (bindInfo.onOpen ? (
                          <button
                            type="button"
                            onClick={bindInfo.onOpen}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary-fg-600 hover:underline shrink-0 cursor-pointer"
                          >
                            {bindInfo.label}
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-fg-muted shrink-0">
                            {bindInfo.label}
                          </span>
                        ))}
                    </div>

                    <div
                      className={
                        isInvalid ? "rounded-lg ring-1 ring-danger-500" : ""
                      }
                    >
                      <FieldInputRenderer
                        field={resolvedField}
                        value={fieldValues[key]}
                        onChange={(val) => onFieldValueChange(key, val)}
                        disabled={isReadOnly}
                        rowValues={fieldValues}
                      />
                    </div>
                    {isInvalid && (
                      <p className="text-[11px] text-danger-fg-600">
                        This field is required
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {renderSectionFooter && renderSectionFooter(sec)}
          </div>
        );
      })}
    </div>
  );
}
