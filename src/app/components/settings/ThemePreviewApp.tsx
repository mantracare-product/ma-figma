import type { CSSProperties } from "react";
import { Bell, LayoutDashboard, Mic, Phone, Search, Settings, Sparkles, Users } from "lucide-react";
import type { PreviewTheme } from "../../../theme/draft";

const v = (name: string) => `var(--${name})`;
const RAIL = [LayoutDashboard, Users, Phone, Settings];
const ROWS = [["Sarah Johnson", "success", "Paid"], ["James Taylor", "warning", "Pending"], ["Priya Sharma", "info", "New"]] as const;
const KPIS = [["Leads", "128"], ["Calls", "54"], ["Revenue", "8.2L"]] as const;

/**
 * A miniature app drawn only from the variables on its own wrapper, so it shows a draft theme while the
 * page around it keeps the active one. Decorative: hidden from assistive tech and not focusable.
 */
export default function ThemePreviewApp({ theme, drawer = false, narrow = false }: { theme: PreviewTheme; drawer?: boolean; narrow?: boolean }) {
  const surface: CSSProperties = { background: v(theme.glass ? "glass-bg" : "surface"), border: `1px solid ${v(theme.glass ? "glass-border" : "line")}` };
  const chrome: CSSProperties = { ...(theme.chrome as CSSProperties), background: v("sidebar-bg"), color: v("fg") };
  const chip = (tone: string): CSSProperties => ({ background: v(`${tone}-bg`), color: v(`${tone}-fg`), border: `1px solid ${v(`${tone}-border`)}` });

  return (
    <div
      aria-hidden="true"
      {...({ inert: "" } as object)}
      data-theme={theme.mode}
      className={`${theme.mode === "dark" ? "dark " : ""}pointer-events-none relative mx-auto flex h-full select-none flex-col overflow-hidden text-[10px] leading-none ${narrow ? "w-[220px]" : "w-full"}`}
      style={{ ...(theme.vars as CSSProperties), background: v("canvas"), color: v("fg"), fontFamily: "DM Sans, sans-serif" }}
    >
      {theme.background && (
        <>
          <div className="absolute inset-0" style={{ background: theme.background }} />
          {theme.scrim > 0 && <div className="absolute inset-0" style={{ background: v("canvas"), opacity: theme.scrim }} />}
        </>
      )}

      {/* Header */}
      <div className="relative flex h-7 shrink-0 items-center gap-1.5 px-2" style={{ ...chrome, borderBottom: `1px solid ${v("line")}` }}>
        <span className="text-[11px] font-bold" style={{ fontFamily: "Outfit, sans-serif" }}>M</span>
        {!narrow && (
          <span className="ml-4 flex h-4 w-28 items-center gap-1 rounded-full px-1.5" style={{ border: `1px solid ${v("line")}`, color: v("fg-muted") }}>
            <Search className="h-2.5 w-2.5" />Search
          </span>
        )}
        <span className="ml-auto flex h-4 items-center gap-0.5 rounded px-1.5" style={{ border: `1px solid ${v("line")}` }}><Mic className="h-2.5 w-2.5" />{!narrow && "Scribe"}</span>
        <span className="flex h-4 items-center gap-0.5 rounded px-1.5 font-semibold" style={theme.ai}><Sparkles className="h-2.5 w-2.5" />AI</span>
        <Bell className="h-3 w-3" />
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* Rail */}
        <div className="flex w-8 shrink-0 flex-col items-center gap-1.5 py-2" style={{ ...chrome, borderRight: `1px solid ${v("line")}` }}>
          {RAIL.map((Icon, i) => (
            <span key={i} className="flex h-5 w-5 items-center justify-center rounded-md" style={i === 1 ? { background: v("sidebar-item-active-bg"), color: v("sidebar-item-active-fg") } : { color: v("fg-muted") }}>
              <Icon className="h-3 w-3" />
            </span>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2">
          <div className="flex gap-1.5">
            {KPIS.slice(0, narrow ? 2 : 3).map(([label, value]) => (
              <div key={label} className="flex flex-1 flex-col gap-1 rounded-lg p-1.5" style={surface}>
                <span style={{ color: v("fg-muted") }}>{label}</span>
                <span className="text-[13px] font-bold">{value}</span>
              </div>
            ))}
            {!narrow && (
              <div className="flex w-20 items-end rounded-lg p-1.5" style={surface}>
                <svg viewBox="0 0 60 20" className="h-full w-full" preserveAspectRatio="none">
                  <polyline points="0,17 10,12 20,14 30,7 40,10 50,4 60,6" fill="none" strokeWidth="2" style={{ stroke: v("chart-1") }} />
                </svg>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-lg" style={surface}>
            <div className="flex h-5 items-center px-2 font-bold" style={{ background: `linear-gradient(to right, ${v("table-header-from")}, ${v("table-header-to")})`, color: v("table-header-fg") }}>
              Name<span className="ml-auto">Status</span>
            </div>
            {ROWS.map(([name, tone, status], i) => (
              <div key={name} className="flex h-5 items-center px-2" style={{ borderTop: `1px solid ${v("line-subtle")}`, background: i === 1 ? v("table-row-selected") : undefined }}>
                <span className="truncate font-semibold" style={{ color: v("link") }}>{name}</span>
                <span className="ml-auto rounded-full px-1.5 py-0.5" style={chip(tone)}>{status}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-1.5">
            <span className="rounded-full px-2.5 py-1 font-semibold" style={{ background: v("primary"), color: v("primary-foreground") }}>Add lead</span>
            <span className="rounded-full px-2.5 py-1 font-semibold" style={surface}>Export</span>
          </div>
        </div>
      </div>

      {drawer && (
        <>
          <div className="absolute inset-0 opacity-40" style={{ background: v("scrim") }} />
          <div className="absolute inset-y-0 right-0 flex w-[62%] flex-col gap-2 p-2.5 shadow-xl" style={{ background: v("surface"), borderLeft: `1px solid ${v("line")}` }}>
            <span className="text-[12px] font-bold">New claim</span>
            <div className="flex gap-0.5">
              {["New", "Docs", "Approved"].map((s, i) => (
                <span key={s} className="flex-1 rounded px-1 py-1.5 text-center font-semibold" style={i === 0 ? { background: v("primary"), color: v("primary-foreground") } : { background: v("surface-muted"), color: v("fg-secondary") }}>{s}</span>
              ))}
            </div>
            <div className="flex gap-3" style={{ borderBottom: `1px solid ${v("line")}` }}>
              <span className="pb-1 font-bold" style={{ color: v("link"), borderBottom: `2px solid ${v("primary")}` }}>Overview</span>
              <span className="pb-1" style={{ color: v("fg-muted") }}>Payments</span>
            </div>
            <div className="flex gap-1">
              <span className="rounded-full px-2 py-1 font-semibold" style={{ background: v("primary"), color: v("primary-foreground") }}>Activity</span>
              <span className="rounded-full px-2 py-1" style={{ background: v("surface-muted"), color: v("fg-secondary") }}>Comment</span>
            </div>
            <span className="rounded-md px-2 py-2" style={{ border: `1px solid ${v("line")}`, color: v("fg-muted") }}>Things to do</span>
            <span className="mt-auto self-end rounded-full px-3 py-1.5 font-semibold" style={{ background: v("primary"), color: v("primary-foreground") }}>Create claim</span>
          </div>
        </>
      )}
    </div>
  );
}
