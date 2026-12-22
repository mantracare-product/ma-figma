import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

export interface BookingSelectOption {
  value: string;
  label: string;
  /** secondary line (email, address, duration...) */
  meta?: string;
  disabled?: boolean;
  /** shown under the label when disabled; also exposed to assistive tech */
  reason?: string;
}

export interface BookingSelectFooterAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

interface Props {
  id?: string;
  label: string;
  value: string;
  options: BookingSelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** hint shown (and read out) when the whole control is disabled, e.g. "Select a service first" */
  disabledHint?: string;
  searchable?: boolean;
  invalid?: boolean;
  required?: boolean;
  /** footer CTAs ("Add account", "Connect another channel") */
  footerActions?: BookingSelectFooterAction[];
  emptyText?: string;
  onBlur?: () => void;
  roundedClassName?: string;
}

/**
 * Accessible listbox dropdown used across the appointment drawer.
 * - disabled options stay visible with aria-disabled + a visible reason
 * - optional search, footer CTAs, full keyboard support
 * - renders in a portal so it is never clipped by the drawer's scroll area
 */
export default function BookingSelect({
  id,
  label,
  value,
  options,
  placeholder = "Select",
  onChange,
  disabled,
  disabledHint,
  searchable,
  invalid,
  required,
  footerActions,
  emptyText = "No options",
  onBlur,
  roundedClassName = "rounded-xl",
}: Props) {
  const uid = useId();
  const btnId = id ?? `bsel-${uid}`;
  const listId = `${btnId}-list`;
  const hintId = `${btnId}-hint`;
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; flip: boolean; maxH: number } | null>(null);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.meta ?? ""}`.toLowerCase().includes(q));
  }, [options, query]);

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const flip = spaceBelow < 260 && r.top > spaceBelow;
    setRect({
      left: r.left,
      top: flip ? r.top : r.bottom,
      width: r.width,
      flip,
      maxH: Math.max(180, Math.min(360, (flip ? r.top : spaceBelow) - 16)),
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
      onBlur?.();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, onBlur]);

  useEffect(() => {
    if (open) {
      setQuery("");
      const idx = Math.max(0, options.findIndex((o) => o.value === value));
      setActive(idx);
      if (searchable) setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  const close = (refocus = true) => {
    setOpen(false);
    onBlur?.();
    if (refocus) btnRef.current?.focus();
  };

  const choose = (o: BookingSelectOption) => {
    if (o.disabled) return;
    onChange(o.value);
    close();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      // stop the drawer from also closing
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation?.();
      close();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(filtered.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const o = filtered[active];
      if (o) choose(o);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    popRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  return (
    <div className="relative">
      <button
        ref={btnRef}
        id={btnId}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        aria-disabled={disabled || undefined}
        aria-describedby={disabled && disabledHint ? hintId : undefined}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          } else if (open) onKey(e);
        }}
        className={`w-full min-h-[38px] px-3 py-1.5 ${roundedClassName} border text-left text-xs flex items-center justify-between gap-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand ${
          disabled
            ? "bg-surface-muted border-line text-fg-muted-alt2 cursor-not-allowed"
            : invalid
              ? "bg-surface border-danger-400 text-fg-soft-alt cursor-pointer"
              : "bg-surface border-line hover:border-line-strong text-fg-soft-alt cursor-pointer"
        }`}
      >
        <span className="min-w-0 flex-1">
          {selected ? (
            <>
              <span className="block truncate font-medium">{selected.label}</span>
              {selected.meta && <span className="block truncate text-[11px] text-fg-muted-alt2">{selected.meta}</span>}
            </>
          ) : (
            <span className="block truncate text-fg-muted-alt2">{disabled && disabledHint ? disabledHint : placeholder}</span>
          )}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-fg-muted-alt2 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {disabled && disabledHint && (
        <span id={hintId} className="sr-only">
          {disabledHint}
        </span>
      )}

      {open &&
        rect &&
        createPortal(
          <div
            ref={popRef}
            className="fixed bg-surface border border-line rounded-xl shadow-xl overflow-hidden flex flex-col"
            style={{
              left: rect.left,
              width: rect.width,
              zIndex: 20000,
              maxHeight: rect.maxH,
              ...(rect.flip ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.top + 4 }),
            }}
            onKeyDown={onKey}
          >
            {searchable && (
              <div className="p-2 border-b border-line flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-fg-muted-alt2 shrink-0" aria-hidden="true" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  placeholder="Search"
                  aria-label={`Search ${label}`}
                  className="flex-1 min-w-0 h-7 text-xs bg-transparent outline-none"
                />
              </div>
            )}
            <ul id={listId} role="listbox" aria-label={label} className="m-0 p-1 list-none overflow-y-auto flex-1">
              {filtered.length === 0 && <li className="px-3 py-3 text-xs text-fg-muted-alt2">{emptyText}</li>}
              {filtered.map((o, idx) => {
                const isSel = o.value === value;
                return (
                  <li
                    key={o.value}
                    data-idx={idx}
                    role="option"
                    aria-selected={isSel}
                    aria-disabled={o.disabled || undefined}
                    onMouseEnter={() => !o.disabled && setActive(idx)}
                    onClick={() => choose(o)}
                    className={`px-2.5 py-2 rounded-lg text-xs flex items-start justify-between gap-2 ${
                      o.disabled
                        ? "text-fg-muted-alt2 cursor-not-allowed opacity-80"
                        : `cursor-pointer ${idx === active ? "bg-surface-muted" : ""} text-fg-soft-alt`
                    }`}
                  >
                    <span className="min-w-0">
                      <span className={`block truncate ${isSel ? "font-semibold" : "font-medium"}`}>{o.label}</span>
                      {o.meta && <span className="block truncate text-[11px] text-fg-muted-alt2">{o.meta}</span>}
                      {o.disabled && o.reason && <span className="block text-[11px] text-warning-fg-700">{o.reason}</span>}
                    </span>
                    {isSel && <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />}
                  </li>
                );
              })}
            </ul>
            {footerActions && footerActions.length > 0 && (
              <div className="border-t border-line p-1 bg-surface-subtle">
                {footerActions.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      a.onClick();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-brand-fg hover:bg-primary-50 flex items-center gap-2 cursor-pointer text-left"
                  >
                    {a.icon}
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
