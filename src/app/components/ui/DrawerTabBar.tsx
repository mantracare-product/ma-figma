import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Settings } from "lucide-react";

const STORAGE_KEY = "mantra_hidden_drawer_tabs_v1";
const EVENT_NAME = "mantra_hidden_drawer_tabs_changed";

function readHiddenTabs(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeHiddenTabs(map: Record<string, string[]>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // ignore
  }
}

export interface DrawerTabItem {
  id: string;
  label: string;
  count?: number;
}

export interface DrawerTabBarProps {
  drawerId: string;
  tabs: DrawerTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  className?: string;
}

export default function DrawerTabBar({
  drawerId,
  tabs,
  activeTab,
  onTabChange,
  className = "flex-shrink-0 bg-surface-subtle-alt px-7 flex items-center border-b border-line-subtle gap-7",
}: DrawerTabBarProps) {
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => readHiddenTabs()[drawerId] || []);
  const [openMenuTabId, setOpenMenuTabId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setHiddenIds(readHiddenTabs()[drawerId] || []);
    sync();
    window.addEventListener(EVENT_NAME, sync);
    return () => window.removeEventListener(EVENT_NAME, sync);
  }, [drawerId]);

  useEffect(() => {
    if (!openMenuTabId) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuTabId(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [openMenuTabId]);

  const visibleTabs = tabs.filter((t) => !hiddenIds.includes(t.id));
  const hiddenTabs = tabs.filter((t) => hiddenIds.includes(t.id));

  const hideTab = (tabId: string) => {
    if (visibleTabs.length <= 1) {
      setOpenMenuTabId(null);
      return;
    }
    const map = readHiddenTabs();
    const next = Array.from(new Set([...(map[drawerId] || []), tabId]));
    map[drawerId] = next;
    writeHiddenTabs(map);
    setHiddenIds(next);
    setOpenMenuTabId(null);
    if (activeTab === tabId) {
      const fallback = visibleTabs.find((t) => t.id !== tabId);
      if (fallback) onTabChange(fallback.id);
    }
  };

  const showTab = (tabId: string) => {
    const map = readHiddenTabs();
    const next = (map[drawerId] || []).filter((id) => id !== tabId);
    map[drawerId] = next;
    writeHiddenTabs(map);
    setHiddenIds(next);
    setOpenMenuTabId(null);
  };

  return (
    <div className={className} ref={menuRef}>
      {visibleTabs.map((tab) => {
        const isSelected = activeTab === tab.id;
        const isMenuOpen = openMenuTabId === tab.id;
        return (
          <div key={tab.id} className="relative group/tab flex items-center">
            <button
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`py-3 text-[13px] transition-colors flex items-center gap-1.5 relative cursor-pointer ${
                isSelected
                  ? "text-brand-fg font-semibold"
                  : "text-fg-subtle hover:text-fg-secondary font-medium"
              }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && tab.count > 0 && (
                <span
                  className={`text-[11px] font-semibold ${
                    isSelected ? "text-brand-fg" : "text-fg-subtle"
                  }`}
                >
                  ({tab.count})
                </span>
              )}
              {isSelected && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuTabId((prev) => (prev === tab.id ? null : tab.id));
              }}
              title="Tab options"
              aria-label={`${tab.label} tab options`}
              className={`ml-1 p-1 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-muted transition-opacity cursor-pointer ${
                isMenuOpen ? "opacity-100 bg-surface-muted" : "opacity-0 group-hover/tab:opacity-100"
              }`}
            >
              <Settings className="w-3 h-3" />
            </button>

            {isMenuOpen && (
              <div className="absolute left-0 top-full mt-1 w-48 rounded-xl border border-line bg-surface shadow-lg py-1.5 z-50">
                <button
                  type="button"
                  disabled={visibleTabs.length <= 1}
                  onClick={() => hideTab(tab.id)}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left ${
                    visibleTabs.length <= 1
                      ? "text-fg-subtle opacity-50 cursor-not-allowed"
                      : "text-fg-secondary hover:bg-surface-subtle cursor-pointer"
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Hide tab</span>
                </button>
                {hiddenTabs.length > 0 && (
                  <>
                    <div className="my-1 border-t border-line-subtle" />
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                      Hidden tabs
                    </div>
                    {hiddenTabs.map((ht) => (
                      <button
                        key={ht.id}
                        type="button"
                        onClick={() => showTab(ht.id)}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-fg-secondary hover:bg-surface-subtle text-left cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-primary-fg-600" />
                        <span>Show {ht.label}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
