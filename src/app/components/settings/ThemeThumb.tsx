import { useMemo, type CSSProperties } from "react";
import { effectiveMode } from "../../../theme/presets";
import { buildTokens, sidebarTokens, type Mode, type PresetDefinition } from "../../../theme/tokens";

const VARS = ["header-bg", "canvas", "sidebar-bg", "line", "line-subtle", "sidebar-item-active-bg", "fg-faint", "fg", "primary", "surface", "table-header-from", "table-header-to", "table-row-selected", "link", "fg-muted", "success-solid", "glass-bg", "glass-border", "glass-ambient-1", "glass-ambient-2", "kpi-tile-1", "kpi-tile-2", "kpi-tile-3"];
const v = (name: string) => `var(--${name})`;
const scoped = (t: Record<string, string>) => Object.fromEntries(VARS.map((n) => [`--${n}`, t[n]])) as CSSProperties;


/** A miniature of the app (header, rail, KPI tiles, table) drawn from one theme's real tokens. */
export default function ThemeThumb({ preset, mode, primary, secondary }: { preset: PresetDefinition; mode: Mode; primary?: string; secondary?: string }) {
  const { style, chrome } = useMemo(() => {
    const shown = effectiveMode(preset, mode);
    const panel = sidebarTokens(preset, shown);
    return { style: scoped(buildTokens(preset, shown, { primary, secondary })), chrome: panel ? scoped(panel) : undefined };
  }, [preset, mode, primary, secondary]);
  const glass = !!preset.glass;
  // A rail-only panel covers the logo block, not the header beside it.
  const top = preset.railScope ? undefined : chrome;
  const edge = `1px solid ${v(glass ? "glass-border" : "line")}`;
  const panel = { background: v(glass ? "glass-bg" : "surface"), border: edge };
  return (
    <span aria-hidden="true" data-allow-offtheme style={style} className="block aspect-[16/10] w-full overflow-hidden rounded-xl">
      <span className="flex h-full w-full flex-col" style={{ background: glass ? `radial-gradient(70% 70% at 0% 0%, ${v("glass-ambient-1")}, transparent 70%), radial-gradient(70% 70% at 100% 100%, ${v("glass-ambient-2")}, transparent 70%), ${v("canvas")}` : v("canvas") }}>
        <span className="flex h-[14%] shrink-0 items-center gap-1.5 pr-2" style={{ ...top, background: v(glass ? "glass-bg" : "header-bg") }}>
          <span className="flex h-full w-[22%] items-center px-2" style={preset.railScope ? { ...chrome, background: v("sidebar-bg") } : undefined}>
            <span className="h-1.5 w-full rounded-full" style={{ background: v("fg") }} />
          </span>
          <span className="ml-auto h-1.5 w-1.5 rounded-full" style={{ background: v("fg-muted") }} />
          <span className="h-2.5 w-6 rounded" style={{ background: v("sidebar-item-active-bg") }} />
        </span>
        <span className="flex min-h-0 flex-1">
          <span className="flex w-[22%] flex-col gap-1.5 p-1.5" style={{ ...chrome, background: v(glass ? "glass-bg" : "sidebar-bg") }}>
            <span className="h-2.5 rounded" style={{ background: v("sidebar-item-active-bg") }} />
            {[0, 1, 2].map((i) => (
              <span key={i} className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 shrink-0 rounded-[2px]" style={{ background: v("fg-muted") }} />
                <span className="h-1 flex-1 rounded-full" style={{ background: v("fg-faint") }} />
              </span>
            ))}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-2">
            <span className="flex items-center justify-between">
              <span className="h-2 w-1/3 rounded-full" style={{ background: v("fg") }} />
              <span className="h-3 w-8 rounded-md" style={{ background: v("primary") }} />
            </span>
            <span className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((n) => (
                <span key={n} className="flex h-6 flex-col justify-center gap-1 rounded-md px-1.5" style={preset.id === "noir" ? { background: v(`kpi-tile-${n}`) } : panel}>
                  <span className="h-1 w-2/3 rounded-full" style={{ background: v("fg-muted") }} />
                  <span className="h-1.5 w-1/2 rounded-full" style={{ background: v("fg") }} />
                </span>
              ))}
            </span>
            <span className="block min-h-0 flex-1 overflow-hidden rounded-md" style={panel}>
              <span className="block h-2.5" style={{ background: `linear-gradient(to right, ${v("table-header-from")}, ${v("table-header-to")})` }} />
              {[0, 1, 2].map((i) => (
                <span key={i} className="flex h-3 items-center gap-2 px-1.5" style={{ borderTop: `1px solid ${v("line-subtle")}`, background: i === 1 ? v("table-row-selected") : undefined }}>
                  <span className="h-1 w-1/4 rounded-full" style={{ background: v("link") }} />
                  <span className="h-1 w-1/3 rounded-full" style={{ background: v("fg-muted") }} />
                  <span className="ml-auto h-1.5 w-4 rounded-full" style={{ background: v("success-solid") }} />
                </span>
              ))}
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}
