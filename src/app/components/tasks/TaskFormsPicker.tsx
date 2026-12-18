import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, ClipboardList, Plus, Search, X, ArrowUp, ArrowDown } from "lucide-react";
import { getStoredForms } from "../../../data/forms";
import type { TaskAttachedForm } from "../../../types/task";

/** Collapsible "Forms" row: search + multi-select picker, reorder, Required flag. Controlled. */
export default function TaskFormsPicker({
  value,
  onChange,
  defaultOpen = false,
  compact = false,
  variant = "row",
}: {
  value: TaskAttachedForm[];
  onChange: (next: TaskAttachedForm[]) => void;
  defaultOpen?: boolean;
  compact?: boolean;
  /** "chip": capsule chip + popover, same size/style as the Resources and Checklists chips. "row": collapsible row. */
  variant?: "row" | "chip";
}) {
  const [open, setOpen] = useState(defaultOpen || value.length > 0);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const forms = useMemo(() => getStoredForms().filter((f) => f.status === "live" || value.some((v) => v.formId === f.id)), [value]);
  const filtered = forms.filter((f) => !query.trim() || f.name.toLowerCase().includes(query.trim().toLowerCase()));
  const ordered = [...value].sort((a, b) => a.order - b.order);

  const renumber = (list: TaskAttachedForm[]) => list.map((f, i) => ({ ...f, order: i }));
  const toggle = (id: number, name: string) => {
    if (value.some((v) => v.formId === id)) onChange(renumber(ordered.filter((v) => v.formId !== id)));
    else onChange(renumber([...ordered, { formId: id, formName: name, required: false, order: ordered.length }]));
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= ordered.length) return;
    const next = [...ordered];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(renumber(next));
  };

  const chipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (variant !== "chip" || !open) return;
    const h = (e: MouseEvent) => {
      if (chipRef.current && !chipRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [variant, open]);

  if (variant === "chip") {
    return (
      <div className="relative" ref={chipRef} data-testid="task-forms-chip">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            value.length > 0 ? "border-primary-200 bg-primary-50/70 text-brand-fg" : "border-line bg-surface hover:bg-surface-subtle text-fg-tertiary"
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Forms{value.length > 0 ? ` (${value.length})` : ""}</span>
        </button>
        {open && (
          <div role="dialog" aria-label="Attach forms" className="absolute left-0 bottom-full mb-1.5 w-80 bg-surface border border-line rounded-xl shadow-2xl p-2 z-50 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search forms" aria-label="Search forms" className="w-full h-8 pl-8 pr-2 rounded-lg border border-line bg-surface text-xs" />
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {filtered.length === 0 && <p className="m-0 p-2 text-[11px] text-fg-muted">No forms match.</p>}
              {filtered.map((f) => {
                const sel = ordered.find((v) => v.formId === f.id);
                const idx = sel ? ordered.indexOf(sel) : -1;
                return (
                  <div key={f.id} className={`rounded-lg px-2 py-1.5 ${sel ? "bg-primary-50/50" : "hover:bg-surface-subtle"}`}>
                    <div className="flex items-center gap-2">
                      <input type="checkbox" checked={!!sel} onChange={() => toggle(f.id, f.name)} aria-label={f.name} />
                      <span className="flex-1 min-w-0 truncate text-xs text-fg-secondary">{f.name}</span>
                      {sel && (
                        <>
                          <button type="button" aria-label={`Move ${f.name} up`} disabled={idx === 0} onClick={() => move(idx, -1)} className="p-0.5 text-fg-muted disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                          <button type="button" aria-label={`Move ${f.name} down`} disabled={idx === ordered.length - 1} onClick={() => move(idx, 1)} className="p-0.5 text-fg-muted disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                        </>
                      )}
                    </div>
                    {sel && (
                      <label className="mt-1 ml-6 inline-flex items-center gap-1.5 text-[11px] text-fg-muted cursor-pointer">
                        <input type="checkbox" checked={sel.required} onChange={(e) => onChange(ordered.map((x) => (x.formId === f.id ? { ...x, required: e.target.checked } : x)))} />
                        Required to complete
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="border border-line rounded-lg bg-surface" data-testid="task-forms-row">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between ${compact ? "px-3 py-2" : "p-4"} text-left cursor-pointer hover:bg-surface-subtle/80 rounded-lg`}
      >
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-fg">
          <ClipboardList className="w-4 h-4 text-fg-muted" aria-hidden="true" /> Forms
        </span>
        <span className="inline-flex items-center gap-2 text-xs font-medium text-fg-muted">
          {value.length} {value.length === 1 ? "form" : "forms"}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className={`${compact ? "px-3 pb-3" : "px-4 pb-4"} border-t border-line-subtle pt-3 space-y-2.5`}>
          {ordered.length === 0 && <p className="m-0 text-xs text-fg-muted">No forms attached. Attach forms the assignee must fill in.</p>}
          {ordered.map((f, i) => (
            <div key={f.formId} className="flex items-center gap-2 rounded-lg border border-line bg-surface-subtle px-2.5 py-1.5">
              <span className="text-[11px] text-fg-muted tabular-nums w-4">{i + 1}</span>
              <span className="flex-1 min-w-0 truncate text-xs font-semibold text-fg">{f.formName}</span>
              <label className="inline-flex items-center gap-1 text-[11px] text-fg-secondary cursor-pointer">
                <input type="checkbox" checked={f.required} onChange={(e) => onChange(ordered.map((x) => (x.formId === f.formId ? { ...x, required: e.target.checked } : x)))} />
                Required to complete
              </label>
              <button type="button" aria-label={`Move ${f.formName} up`} disabled={i === 0} onClick={() => move(i, -1)} className="p-1 text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" aria-label={`Move ${f.formName} down`} disabled={i === ordered.length - 1} onClick={() => move(i, 1)} className="p-1 text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
              <button type="button" aria-label={`Remove ${f.formName}`} onClick={() => toggle(f.formId, f.formName)} className="p-1 text-fg-muted hover:text-danger-fg-500 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
            </div>
          ))}

          {!picking ? (
            <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-50 text-brand-fg hover:bg-primary-100 text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add forms
            </button>
          ) : (
            <div className="rounded-lg border border-line p-2 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
                <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search forms" aria-label="Search forms" className="w-full h-8 pl-8 pr-2 rounded-md border border-line bg-surface text-xs" />
              </div>
              <div className="max-h-44 overflow-y-auto">
                {filtered.length === 0 && <p className="m-0 p-2 text-[11px] text-fg-muted">No forms match.</p>}
                {filtered.map((f) => (
                  <label key={f.id} className="flex items-start gap-2 px-2 py-1.5 rounded-md hover:bg-surface-subtle cursor-pointer text-xs text-fg">
                    <input type="checkbox" className="mt-0.5" checked={value.some((v) => v.formId === f.id)} onChange={() => toggle(f.id, f.name)} />
                    <span>
                      {f.name}
                      <span className="block text-[10px] text-fg-muted">{f.fieldCount} fields</span>
                    </span>
                  </label>
                ))}
              </div>
              <button type="button" onClick={() => { setPicking(false); setQuery(""); }} className="text-xs font-semibold text-primary-fg-600 cursor-pointer">Done</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
