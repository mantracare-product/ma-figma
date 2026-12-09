import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { URL_ERROR, normalizeExternalUrl, type SidebarLinkType } from "../../../lib/sidebarLinks";

/** Shared form controls for "add a sidebar item": used by the client dialog and the admin layout editor. */

const CONTROL =
  "w-full h-11 px-3.5 rounded-xl border bg-white text-sm text-left flex items-center justify-between gap-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]";

export function LinkTypeSelect({ value, onChange }: { value: SidebarLinkType; onChange: (v: SidebarLinkType) => void }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700">Link type</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as SidebarLinkType)}
        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#1456f0] focus:ring-2 focus:ring-[#1456f0]/15"
      >
        <option value="internal">Internal page</option>
        <option value="external">External link</option>
      </select>
    </div>
  );
}

export function ExternalUrlField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const invalid = touched && value.trim() !== "" && normalizeExternalUrl(value) === null;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700">Link URL</label>
      <input
        id={id}
        type="text"
        inputMode="url"
        value={value}
        maxLength={2048}
        onChange={(e) => {
          setTouched(false);
          onChange(e.target.value);
        }}
        onBlur={() => {
          setTouched(true);
          const n = normalizeExternalUrl(value);
          if (n && n !== value.trim()) onChange(n); // auto-prefix https://
        }}
        placeholder="https://example.com"
        aria-invalid={invalid}
        className={`w-full h-11 px-3.5 rounded-xl border bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
          invalid ? "border-red-400 focus:ring-red-200" : "border-slate-200 focus:border-[#1456f0] focus:ring-[#1456f0]/15"
        }`}
      />
      {invalid ? <p className="m-0 text-[11px] text-red-600">{URL_ERROR}</p> : <p className="m-0 text-[11px] text-slate-500">Opens in a new tab.</p>}
    </div>
  );
}

export interface IconChoice {
  name: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

/** Icon field: closed state shows the icon + name; opens a grid popover rendered in a portal so dialogs never clip it. */
export function IconDropdown({ icons, value, onChange }: { icons: IconChoice[]; value: string; onChange: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [rect, setRect] = useState<{ left: number; width: number; top: number; bottom: number } | null>(null);
  const [active, setActive] = useState(0);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const label = useId();

  const current = icons.find((i) => i.name === value) || icons[0];
  const shown = query.trim() ? icons.filter((i) => `${i.label} ${i.name}`.toLowerCase().includes(query.toLowerCase())) : icons;
  const showSearch = icons.length > 18;

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setRect({ left: r.left, width: r.width, top: r.top, bottom: r.bottom });
  };
  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, shown.findIndex((i) => i.name === value));
    setActive(idx);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.focus();
  }, [active, open]);

  const close = () => {
    setOpen(false);
    setQuery("");
    btnRef.current?.focus();
  };
  const choose = (name: string) => {
    onChange(name);
    close();
  };

  const onGridKey = (e: React.KeyboardEvent) => {
    const cols = 6;
    const move = (d: number) => {
      e.preventDefault();
      setActive((a) => Math.min(shown.length - 1, Math.max(0, a + d)));
    };
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // closes the popover only, not the dialog
      close();
    } else if (e.key === "ArrowRight") move(1);
    else if (e.key === "ArrowLeft") move(-1);
    else if (e.key === "ArrowDown") move(cols);
    else if (e.key === "ArrowUp") move(-cols);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (shown[active]) choose(shown[active].name);
    }
  };

  // Flip above the field when there isn't room below.
  const PANEL_H = 260;
  const flip = rect ? window.innerHeight - rect.bottom < PANEL_H + 12 && rect.top > PANEL_H : false;
  const CurrentIcon = current.Icon;

  return (
    <div className="space-y-1.5">
      <span id={label} className="block text-xs font-semibold text-slate-700">Icon</span>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={label}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            close();
          }
        }}
        className={`${CONTROL} ${open ? "border-[#1456f0] ring-2 ring-[#1456f0]/15" : "border-slate-200 hover:border-slate-300"}`}
      >
        <span className="flex items-center gap-2.5 min-w-0 text-slate-900 font-medium">
          <CurrentIcon className="w-5 h-5 shrink-0 text-slate-600" />
          <span className="truncate">{current.label}</span>
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && rect &&
        createPortal(
          <div
            ref={panelRef}
            onKeyDown={onGridKey}
            role="listbox"
            aria-label="Icons"
            className="fixed z-[100000] bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden flex flex-col"
            style={{
              left: Math.max(8, rect.left),
              width: Math.min(rect.width, window.innerWidth - 16),
              maxHeight: PANEL_H,
              ...(flip ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
            }}
          >
            {showSearch && (
              <div className="p-2 border-b border-slate-100 flex items-center gap-2 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 ml-1" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search icons"
                  className="w-full text-xs bg-transparent outline-none py-1"
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setActive(0);
                    }
                  }}
                />
              </div>
            )}
            <div className="p-3 grid grid-cols-6 gap-2 overflow-y-auto">
              {shown.length === 0 && <div className="col-span-6 py-4 text-center text-xs text-slate-400">No icons match.</div>}
              {shown.map(({ name, label: lbl, Icon }, i) => {
                const selected = name === value;
                return (
                  <button
                    key={name}
                    data-i={i}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    tabIndex={i === active ? 0 : -1}
                    title={lbl}
                    onClick={() => choose(name)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] ${
                      selected
                        ? "bg-blue-50 text-[#1456f0] ring-2 ring-[#1456f0]"
                        : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-slate-900"
                    }`}
                  >
                    {selected && <Check className="sr-only" />}
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
