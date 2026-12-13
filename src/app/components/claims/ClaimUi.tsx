import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, GripVertical, Paperclip, Plus, X } from "lucide-react";
import type { ClaimDocument } from "../../../lib/claimsStore";

/** Card and input styles for the claim drawer. Same look as the contact and appointment drawers (DESIGN.md 4.1, 4.2). */

export function ClaimCard({
  id, title, children, collapsed, onToggle, right, drag,
}: {
  id: string; title: string; children: React.ReactNode; collapsed?: boolean; onToggle?: () => void;
  right?: React.ReactNode;
  /** Reorder: only the grip drags, so typing and selecting text in inputs still works. */
  drag?: { onStart: () => void; onOver: () => void; onDrop: () => void };
}) {
  return (
    <div
      className="rounded-2xl border border-line bg-surface p-5 shadow-xs"
      data-testid={`card-${id}`}
      onDragOver={drag ? (e) => { e.preventDefault(); drag.onOver(); } : undefined}
      onDrop={drag ? (e) => { e.preventDefault(); drag.onDrop(); } : undefined}
    >
      <div className={`flex items-center justify-between ${collapsed ? "" : "mb-4"}`}>
        <div className="flex items-center gap-2">
          <span draggable={!!drag} onDragStart={drag ? (e) => { e.dataTransfer.effectAllowed = "move"; drag.onStart(); } : undefined} className="cursor-grab"><GripVertical className="h-3.5 w-3.5 text-fg-faint" /></span>
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{title}</h3>
        </div>
        <div className="flex items-center gap-2">
          {right}
          {onToggle && (
            <button type="button" onClick={onToggle} aria-label={collapsed ? "Expand" : "Collapse"} className="text-fg-subtle hover:text-fg-secondary cursor-pointer">
              <ChevronDown className={`h-4 w-4 transition-transform ${collapsed ? "-rotate-90" : ""}`} />
            </button>
          )}
        </div>
      </div>
      {!collapsed && children}
    </div>
  );
}

const label = "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2";
const box = "relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 transition-all hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10";
const input = "min-w-0 flex-1 border-none bg-transparent text-xs font-medium text-fg-soft-alt outline-none disabled:cursor-not-allowed disabled:text-fg-muted";

export const Grid = ({ children, cols = 2 }: { children: React.ReactNode; cols?: 1 | 2 | 3 }) => (
  <div className={`grid gap-x-4 gap-y-3.5 ${cols === 3 ? "grid-cols-3" : cols === 2 ? "grid-cols-2" : "grid-cols-1"}`}>{children}</div>
);

export const Field = ({ label: l, children, span }: { label: string; children: React.ReactNode; span?: boolean }) => (
  <div className={span ? "col-span-full" : ""}>
    <label className={label}>{l}</label>
    {children}
  </div>
);

/** Text, number, date, tel, email and money inputs. Commits on blur so each edit saves once. */
export function TextField({
  label: l, value, onCommit, type = "text", disabled, placeholder, span, money, mono,
}: {
  label: string; value: string | number | undefined; onCommit: (v: string) => void; type?: string; disabled?: boolean;
  placeholder?: string; span?: boolean; money?: boolean; mono?: boolean;
}) {
  const [v, setV] = useState(value === undefined || value === null ? "" : String(value));
  const last = useRef(v);
  useEffect(() => {
    const n = value === undefined || value === null ? "" : String(value);
    setV(n);
    last.current = n;
  }, [value]);
  return (
    <Field label={l} span={span}>
      <div className={box}>
        <input
          type={money ? "number" : type}
          min={money ? 0 : undefined}
          value={v}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={l}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => { if (v !== last.current) { last.current = v; onCommit(v); } }}
          className={`${input} ${money ? "text-right tabular-nums" : ""} ${mono ? "font-mono" : ""}`}
        />
      </div>
    </Field>
  );
}

export function TextArea({ label: l, ariaLabel, value, onCommit, disabled, rows = 2, span = true }: {
  /** Name for screen readers when the card title stands in for a visible label. */
  ariaLabel?: string;
  label: string; value?: string; onCommit: (v: string) => void; disabled?: boolean; rows?: number; span?: boolean;
}) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  return (
    <Field label={l} span={span}>
      <div className={box}>
        <textarea rows={rows} value={v} disabled={disabled} aria-label={l || ariaLabel} onChange={(e) => setV(e.target.value)} onBlur={() => v !== (value ?? "") && onCommit(v)} className={`${input} resize-none`} />
      </div>
    </Field>
  );
}

export function SelectField({ label: l, value, options, onCommit, disabled, span, placeholder = "Select" }: {
  label: string; value?: string; options: Array<string | { value: string; label: string }>; onCommit: (v: string) => void;
  disabled?: boolean; span?: boolean; placeholder?: string;
}) {
  return (
    <Field label={l} span={span}>
      <div className={box}>
        <select value={value ?? ""} disabled={disabled} aria-label={l} onChange={(e) => onCommit(e.target.value)} className={`${input} cursor-pointer`}>
          <option value="">{placeholder}</option>
          {options.map((o) => {
            const ov = typeof o === "string" ? o : o.value;
            return <option key={ov} value={ov}>{typeof o === "string" ? o : o.label}</option>;
          })}
        </select>
      </div>
    </Field>
  );
}

/** A file upload stored on the claim as a document. Letters are always files, never text. */
export function FileField({ label: l, value, onCommit, disabled, kind, span }: {
  label: string; value?: ClaimDocument; onCommit: (d: ClaimDocument | undefined) => void; disabled?: boolean; kind?: ClaimDocument["kind"]; span?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const pick = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => onCommit({ id: `doc-${Date.now()}`, name: f.name, kind, mime: f.type, size: f.size, dataUrl: String(r.result), at: Date.now() });
    r.readAsDataURL(f);
  };
  return (
    <Field label={l} span={span}>
      <div className={box}>
        <input ref={ref} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" disabled={disabled} aria-label={l} onChange={(e) => pick(e.target.files?.[0])} />
        {value ? (
          <>
            <Paperclip className="mr-2 h-3.5 w-3.5 shrink-0 text-fg-subtle" />
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-fg-soft-alt">{value.name}</span>
            {!disabled && <button type="button" aria-label="Remove file" onClick={() => onCommit(undefined)} className="text-fg-subtle hover:text-danger-fg-500 cursor-pointer"><X className="h-3.5 w-3.5" /></button>}
          </>
        ) : (
          <button type="button" disabled={disabled} onClick={() => ref.current?.click()} className="text-xs font-medium text-fg-muted hover:text-primary-fg-600 disabled:cursor-not-allowed cursor-pointer">Upload file</button>
        )}
      </div>
    </Field>
  );
}

/** Subtle grey text button, per DESIGN.md 5.1. */
export const AddLink = ({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) => (
  <div className="mt-3 flex justify-end">
    <button type="button" onClick={onClick} disabled={disabled} className="flex items-center gap-1 text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline disabled:hidden cursor-pointer transition-colors">
      <Plus className="h-3.5 w-3.5" />
      {children}
    </button>
  </div>
);

/** Two or three options in a row; the chosen one is dark so it reads at a glance. `onPick` omitted = read only. */
export function SegToggle<T extends string>({ label: l, value, options, onPick, testId }: {
  label: string; value: T; options: Array<{ value: T; label: string }>; onPick?: (v: T) => void; testId?: string;
}) {
  return (
    <div data-testid={testId}>
      <label className={label}>{l}</label>
      <div className="inline-flex rounded-xl border border-line bg-surface-muted p-0.5 text-xs font-semibold" role="tablist" aria-label={l}>
        {options.map((o) => (
          <button
            key={o.value} type="button" role="tab" aria-selected={value === o.value} disabled={!onPick && value !== o.value}
            onClick={() => onPick && onPick(o.value)}
            className={`rounded-[10px] px-3.5 py-1.5 transition-colors ${onPick ? "cursor-pointer" : "cursor-default"} ${value === o.value ? "bg-emphasis-soft-alt3 text-fg-on-emphasis shadow-sm" : "text-fg-muted hover:text-fg-soft"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
