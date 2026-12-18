import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

/**
 * Horizontally scrollable, non-wrapping chip row with a right-edge fade that
 * hints at more content. Mobile-only helper for page `leftElement` variants.
 */
export function MobileChipRow({
  children,
  ariaLabel,
}: {
  children: ReactNode;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, children]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={ariaLabel}
      onScroll={measure}
      className={`flex w-full min-w-0 items-center gap-2 overflow-x-auto scrollbar-hide ${
        more ? "mtb-chip-fade" : ""
      }`}
    >
      {children}
    </div>
  );
}

export function MobileChip({
  active = false,
  onClick,
  count,
  icon,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  count?: number | string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`mtb-hit-chip inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
        active
          ? "border-transparent bg-emphasis-soft-alt3 text-fg-on-emphasis"
          : "border-border bg-surface text-fg-secondary-alt"
      }`}
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      {icon}
      <span>{children}</span>
      {count !== undefined && <span className="text-[11px] opacity-80">{count}</span>}
    </button>
  );
}

/** Full-width underline tabs (e.g. Chats Inbox | Agent | Templates). */
export function MobileTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex h-10 w-full border-b border-border"
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`mtb-hit relative flex-1 text-[14px] font-semibold ${
              active ? "text-brand-fg" : "text-fg-muted-alt"
            }`}
          >
            {tab.label}
            {active && (
              <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-brand" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );
}
