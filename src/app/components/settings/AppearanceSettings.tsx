import { Search } from "lucide-react";
import { useState } from "react";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { useTheme } from "../../context/ThemeContext";
import { PRESETS, getPreset, presetModes } from "../../../theme/presets";
import type { PresetDefinition } from "../../../theme/tokens";
import { isCustomized, lockedMode, previewTheme, startDraft } from "../../../theme/draft";
import ThemePreviewApp from "./ThemePreviewApp";
import ThemeDrawer, { type DrawerTab } from "./ThemeDrawer";
import { modeBadge } from "./themeDetails";

const FILTERS = [["all", "All"], ["light", "Light"], ["dark", "Dark"], ["both", "Light + Dark"]] as const;
type Filter = (typeof FILTERS)[number][0];
const supports = (p: PresetDefinition, f: Filter) => {
  const modes = presetModes(p);
  return f === "all" || (f === "both" ? modes.length === 2 : modes.includes(f));
};

function ThemeCard({ preset, active, onOpen }: { preset: PresetDefinition; active: boolean; onOpen: () => void }) {
  const { config, imageUrl } = useTheme();
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const preview = previewTheme(startDraft(config, preset.id), systemDark, imageUrl);
  return (
    <button type="button" onClick={onOpen} aria-label={`${preset.name}, ${modeBadge(preset)}${active ? ", active" : ""}. Preview`}
      className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-xs transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary-border hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${active ? "border-primary-border" : "border-line"}`}>
      <div className="relative h-40 w-full overflow-hidden border-b border-line">
        {/* Drawn larger than the card and scaled down, so the miniature keeps its proportions. */}
        <div className="h-[200px] w-[125%] origin-top-left scale-[0.8]"><ThemePreviewApp theme={preview} /></div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{preset.name}</span>
          {active && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-success-border bg-success-bg px-2 py-0.5 text-[10px] font-semibold text-success-fg">
              <span className="h-1.5 w-1.5 rounded-full bg-success-solid" />Active
            </span>
          )}
        </div>
        <span className="line-clamp-2 text-xs leading-relaxed text-fg-muted">{preset.description}</span>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-fg-muted">{modeBadge(preset)}</span>
          <span className="flex gap-1" aria-hidden="true">
            {["canvas", "primary", "secondary", "chart-2"].map((t) => <span key={t} className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: preview.vars[`--${t}`] }} />)}
          </span>
        </div>
      </div>
    </button>
  );
}

/**
 * Appearance: a gallery of themes. Each opens a drawer with a live preview and its options; nothing
 * changes until it is applied. Stored only on this device. Used in Settings and in the profile-menu
 * sheet (all roles).
 */
export default function AppearanceSettings({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { config, resolvedTheme } = theme;
  const active = getPreset(config.preset);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<{ id: string; tab: DrawerTab } | null>(null);

  const matches = PRESETS.filter((p) => supports(p, filter) && `${p.name} ${p.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  const others = matches.filter((p) => p.id !== active.id);
  const sections: Array<[string, PresetDefinition[]]> = [
    ["Active", matches.filter((p) => p.id === active.id)],
    ["Light and Dark", others.filter((p) => presetModes(p).length === 2)],
    ["Dark only", others.filter((p) => lockedMode(p.id) === "dark")],
  ];
  const grid = compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 min-[1920px]:grid-cols-5";
  const modeLabel = config.mode === "system" && !lockedMode(active.id) ? "System" : resolvedTheme === "dark" ? "Dark" : "Light";

  return (
    <div className="space-y-5">
      {!compact && (
        <div>
          <h2 className="text-2xl font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Appearance</h2>
          <p className="mt-0.5 text-xs text-fg-muted sm:text-sm">Choose how MantraAssist looks on this device.</p>
        </div>
      )}

      <section aria-label="Your theme" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-card px-4 py-3 shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">Your theme</span>
        <span className="text-sm font-bold text-fg">{active.name}</span>
        <span className="text-xs text-fg-muted">{modeLabel}</span>
        {isCustomized(config) && <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-fg-secondary">Customized</span>}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => setOpen({ id: active.id, tab: "colours" })} className="min-h-11 cursor-pointer rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-fg-secondary hover:bg-surface-muted sm:min-h-9">Customize</button>
          <button type="button" onClick={() => theme.resetTheme()} className="min-h-11 cursor-pointer rounded-xl px-3.5 text-xs font-semibold text-fg-muted hover:bg-surface-muted hover:text-fg sm:min-h-9">Reset to default</button>
        </div>
      </section>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search themes</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search themes"
            className="h-11 w-full rounded-full border border-line bg-surface pl-9 pr-3 text-xs text-fg placeholder:text-fg-muted sm:h-9" />
        </label>
        <div role="group" aria-label="Filter themes by mode" className="flex flex-wrap gap-1.5">
          {FILTERS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
              className="min-h-11 cursor-pointer rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-fg-muted hover:text-fg aria-pressed:border-primary-border aria-pressed:bg-surface-muted aria-pressed:text-fg sm:min-h-9">{label}</button>
          ))}
        </div>
      </div>

      {sections.map(([title, list]) => list.length > 0 && (
        <section key={title} aria-label={title}>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-fg">{title}</h3>
          <div className={`grid gap-3 ${grid}`}>
            {list.map((p) => <ThemeCard key={p.id} preset={p} active={p.id === active.id} onOpen={() => setOpen({ id: p.id, tab: "overview" })} />)}
          </div>
        </section>
      ))}
      {matches.length === 0 && <p role="status" className="py-8 text-center text-sm text-fg-muted">No themes match your search.</p>}

      {open && <ThemeDrawer key={open.id} presetId={open.id} initialTab={open.tab} onClose={() => setOpen(null)} />}
    </div>
  );
}
