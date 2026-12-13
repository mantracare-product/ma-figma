/** Every destination, grouped exactly like the sidebar config, with a filter and recents. */
import { useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { useLocation } from "react-router";
import { useOrganization } from "../context/OrganizationContext";
import { getSidebarIcon } from "../components/layout/ConfigureMenuModal";
import UpgradeFeatureDrawer from "../components/billing/UpgradeFeatureDrawer";
import { FeatureGateResult, getWorkspaceFeatureGate } from "../../lib/featureGating";
import BottomSheet from "./BottomSheet";
import { isActivePath, MobileNavItem, MobileNavSection } from "./nav";
import { readRecents } from "./recents";
import { useSheetRoute } from "./useSheetRoute";

export default function MoreSheet({ sections }: { sections: MobileNavSection[] }) {
  const { pathname } = useLocation();
  const { activeOrganization } = useOrganization();
  const { closeSheet, goFromSheet } = useSheetRoute();
  const [query, setQuery] = useState("");
  const [upgrade, setUpgrade] = useState<{ gate: FeatureGateResult; label: string } | null>(null);

  const q = query.trim().toLowerCase();
  const all = sections.flatMap((s) => s.items);
  const recents = readRecents().map((path) => all.find((i) => i.path === path)).filter((i): i is MobileNavItem => Boolean(i));
  const groups = q
    ? sections.map((s) => ({ ...s, items: s.items.filter((i) => i.label.toLowerCase().includes(q)) })).filter((s) => s.items.length)
    : [...(recents.length ? [{ id: "recent", title: "RECENT", items: recents }] : []), ...sections];

  const open = (item: MobileNavItem) => {
    if (item.external) {
      window.open(item.url, "_blank", "noopener,noreferrer");
      return;
    }
    const gate = getWorkspaceFeatureGate(activeOrganization?.id, item.path, activeOrganization?.industryCategory || activeOrganization?.default_category);
    if (!gate.allowed) setUpgrade({ gate, label: item.label });
    else goFromSheet(item.path);
  };

  return (
    <>
      <BottomSheet open onClose={closeSheet} title="More" size="full">
        <label className="m-field sticky top-0 z-10 flex items-center gap-2 rounded-xl px-3">
          <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search menu" aria-label="Search menu" className="h-11 min-w-0 flex-1 bg-transparent outline-none" />
        </label>
        {groups.length === 0 && <p className="py-10 text-center text-sm text-fg-muted">Nothing matches "{query}".</p>}
        {groups.map((section) => (
          <section key={section.id} className="mt-5">
            <h3 className="m-overline mb-2">{section.title}</h3>
            <ul className="grid grid-cols-2 gap-2">
              {section.items.map((item) => {
                const Icon = getSidebarIcon(item.iconName);
                const active = !item.external && isActivePath(item.path, pathname);
                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => open(item)} aria-current={active ? "page" : undefined} className="m-tile flex h-full w-full items-center gap-3 p-3 text-left">
                      <span className="m-tile-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"><Icon className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{item.label}</span>
                      {item.external && <ExternalLink className="h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </BottomSheet>
      <UpgradeFeatureDrawer
        gate={upgrade?.gate ?? null}
        featureLabel={upgrade?.label}
        onClose={() => setUpgrade(null)}
        onExplorePlans={(category, tier) => {
          setUpgrade(null);
          goFromSheet(`/settings/billing/plans?category=${encodeURIComponent(category)}&tier=${encodeURIComponent(tier)}`);
        }}
      />
    </>
  );
}
