import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Download, MoreHorizontal, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { useTheme } from "../../context/ThemeContext";
import { PRESETS, getPreset, presetModes } from "../../../theme/presets";
import { themeFileName, type CustomTheme } from "../../../theme/themeFile";
import type { PresetDefinition } from "../../../theme/tokens";
import ThemeThumb from "./ThemeThumb";
import { downloadCustomTheme } from "./themeDownload";

const TAGS: Record<string, string[]> = {
  classic: ["Default", "Navy focal"], slate: ["Hairline"], crystal: ["Glass", "Monochrome"], mint: ["Green"], ember: ["Warm"],
  midnight: ["Deep navy"], noir: ["Pastel"], volt: ["Lime"], orchid: ["Violet"], indigo: ["Deep sidebar"],
  cobalt: ["EHR", "Blue rail"],
  azure: ["EHR", "Airy"],
};
export const modeLabel = (p: PresetDefinition) => {
  const modes = presetModes(p);
  return modes.length === 2 ? "Light + Dark" : modes[0] === "dark" ? "Dark only" : "Light only";
};

export const THEME_FILTERS = [
  ["all", "All"],
  ["light", "Light"],
  ["dark", "Dark"],
  ["both", "Light + Dark"],
] as const;
export type ThemeFilter = (typeof THEME_FILTERS)[number][0];

const supportsFilter = (p: PresetDefinition, filter: ThemeFilter) => {
  const modes = presetModes(p);
  return filter === "all" || (filter === "both" ? modes.length === 2 : modes.includes(filter));
};

const CARD = "w-[76vw] max-w-[300px] shrink-0 sm:w-[300px]";
const pill = "rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-fg-secondary";

interface Item { key: string; name: string; preset: PresetDefinition; tags: string[]; description: string; custom?: CustomTheme }

/** One smoothly scrolling row of theme cards with mode filtering, wheel glide, and hover-edge sliding. */
export default function ThemeCarousel({ filter = "all", onPick }: { filter?: ThemeFilter; onPick: (presetId: string) => void }) {
  const { config, resolvedTheme, customThemes, setPreset, applyTheme, deleteCustomTheme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const hoverVelRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const items: Item[] = [
    ...PRESETS.map((p) => ({ key: p.id, name: p.name, preset: p, tags: [modeLabel(p), ...(TAGS[p.id] ?? [])], description: p.description })),
    ...customThemes.map((c) => {
      const base = getPreset(c.theme.basePreset);
      return { key: c.id, name: c.theme.name, preset: base, tags: ["Imported", modeLabel(base)], description: `Based on ${base.name}.`, custom: c };
    }),
  ].filter((item) => supportsFilter(item.preset, filter));
  const selected = items.some((i) => i.key === config.custom) ? config.custom! : config.preset;

  const measure = useCallback(() => {
    const el = scroller.current;
    if (el) setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  const stopHoverScroll = useCallback(() => {
    hoverVelRef.current = 0;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tickHoverScroll = useCallback(() => {
    const el = scroller.current;
    const v = hoverVelRef.current;
    if (!el || v === 0) {
      rafRef.current = null;
      return;
    }
    const max = el.scrollWidth - el.clientWidth;
    if ((v < 0 && el.scrollLeft <= 0) || (v > 0 && el.scrollLeft >= max - 1)) {
      hoverVelRef.current = 0;
      rafRef.current = null;
      return;
    }
    el.scrollLeft += v;
    measure();
    rafRef.current = requestAnimationFrame(tickHoverScroll);
  }, [measure]);

  const handlePointerMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = scroller.current;
      if (!el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      if (el.scrollWidth <= el.clientWidth + 4) {
        stopHoverScroll();
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const edgeZone = Math.min(96, rect.width * 0.16);
      const maxSpeed = 7.5;
      if (x < edgeZone) {
        const ratio = (edgeZone - x) / edgeZone;
        hoverVelRef.current = -Math.max(1.2, ratio * maxSpeed);
      } else if (x > rect.width - edgeZone) {
        const ratio = (x - (rect.width - edgeZone)) / edgeZone;
        hoverVelRef.current = Math.max(1.2, ratio * maxSpeed);
      } else {
        stopHoverScroll();
        return;
      }
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(tickHoverScroll);
      }
    },
    [stopHoverScroll, tickHoverScroll]
  );

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Reset scroll slightly when filter changes and bring active card into view without scrolling page.
    el.scrollLeft = 0;
    const card = el.querySelector<HTMLElement>('[aria-checked="true"]')?.parentElement;
    if (card) el.scrollLeft = Math.max(0, card.offsetLeft - 32);
    measure();
  }, [filter, measure]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Smooth wheel scrolling across the row until it reaches an end, then pass scroll to the page.
    let targetLeft = el.scrollLeft;
    let wheelRaf: number | null = null;

    const animateWheel = () => {
      const diff = targetLeft - el.scrollLeft;
      if (Math.abs(diff) < 0.75) {
        el.scrollLeft = targetLeft;
        wheelRaf = null;
        measure();
        return;
      }
      el.scrollLeft += diff * 0.22;
      measure();
      wheelRaf = requestAnimationFrame(animateWheel);
    };

    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      if (wheelRaf === null) targetLeft = el.scrollLeft;
      targetLeft = Math.max(0, Math.min(max, targetLeft + e.deltaY * 1.15));
      if (wheelRaf === null) {
        wheelRaf = requestAnimationFrame(animateWheel);
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", measure);
      if (wheelRaf !== null) cancelAnimationFrame(wheelRaf);
      stopHoverScroll();
    };
  }, [measure, stopHoverScroll]);

  const step = (direction: 1 | -1) => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    scroller.current?.scrollBy({ left: direction * 312, behavior: reduce ? "auto" : "smooth" });
  };

  const choose = (item: Item) => {
    setError(null);
    onPick(item.preset.id);
    if (!item.custom) return setPreset(item.preset.id);
    applyTheme(item.custom.theme, item.custom.id).catch((e) => setError(e instanceof Error ? e.message : "That theme could not be applied."));
  };

  // Arrows move focus only; Enter, Space or a click selects.
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const at = radios.indexOf(document.activeElement as HTMLButtonElement);
    const to = ({ ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: radios.length - 1 } as Record<string, number>)[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    const target = radios[(to + radios.length) % radios.length];
    target.focus({ preventScroll: true });
    target.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const fade = `linear-gradient(to right, ${edges.start ? "black" : "transparent"}, black 28px, black calc(100% - 28px), ${edges.end ? "black" : "transparent"})`;
  const arrow = (direction: 1 | -1, disabled: boolean, label: string, icon: ReactNode) => (
    <button type="button" aria-label={label} disabled={disabled} onClick={() => step(direction)}
      className={`absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-fg opacity-0 shadow-md transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 disabled:!hidden [@media(hover:hover)]:flex ${direction < 0 ? "left-1" : "right-1"}`}>
      {icon}
    </button>
  );

  return (
    <div
      className="group/row relative min-w-0"
      onMouseMove={handlePointerMove}
      onMouseLeave={stopHoverScroll}
    >
      {arrow(-1, edges.start, "Previous themes", <ChevronLeft className="size-4" aria-hidden="true" />)}
      <div ref={scroller} onScroll={measure} data-testid="theme-carousel"
        className="relative flex gap-3 overflow-x-auto scroll-p-1 p-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: fade, WebkitMaskImage: fade }}>
        <div role="radiogroup" aria-label="Theme" onKeyDown={move} className="contents">
          {items.map((item) => {
            const active = item.key === selected;
            return (
              <div key={item.key} className={`relative ${CARD}`}>
                <button type="button" role="radio" aria-checked={active} tabIndex={active ? 0 : -1} data-theme-card={item.key} onClick={() => choose(item)}
                  className={`flex h-full w-full cursor-pointer flex-col rounded-2xl border bg-surface p-2.5 text-left transition-[translate,box-shadow] hover:shadow-md motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring ${active ? "border-transparent ring-2 ring-primary" : "border-line"}`}>
                  <span className="relative block w-full overflow-hidden rounded-xl border border-line-subtle">
                    <ThemeThumb preset={item.preset} mode={resolvedTheme} primary={item.custom?.theme.primary} secondary={item.custom?.theme.secondary} />
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-2 px-1">
                    <span className="truncate text-base font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{item.name}</span>
                    {active && (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-fg-on-primary">
                        <Check className="size-3" aria-hidden="true" />Active
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-1 px-1">
                    {item.tags.map((tag) => <span key={tag} className={pill}>{tag}</span>)}
                  </span>
                  <span className="mt-1.5 line-clamp-2 px-1 pb-1 text-xs leading-relaxed text-fg-muted">{item.description}</span>
                </button>
                {item.custom && (
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label={`Options for ${item.name}`} className="absolute right-4 top-4 flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-fg shadow-sm sm:size-8">
                      <MoreHorizontal className="size-4" aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => void downloadCustomTheme(item.custom!, themeFileName(item.name))}><Download className="size-4" />Export</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => deleteCustomTheme(item.custom!.id)}><Trash2 className="size-4" />Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {arrow(1, edges.end, "Next themes", <ChevronRight className="size-4" aria-hidden="true" />)}
      {error && <p role="alert" className="px-1 text-xs text-danger-fg">{error}</p>}
    </div>
  );
}
