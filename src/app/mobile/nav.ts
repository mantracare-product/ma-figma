/** Pure helpers that turn the sidebar menu config into tab bar, More sheet and app bar data. */
import type { SidebarMenuConfig } from "../context/SidebarMenuContext";

export interface MobileNavItem {
  id: string;
  label: string;
  iconName: string;
  path: string;
  badge?: string;
  external?: boolean;
  url?: string;
}

export interface MobileNavSection {
  id: string;
  title: string;
  items: MobileNavItem[];
}

/** Tab candidates in priority order; hidden or missing items are skipped and the next one moves up. */
export const TAB_PRIORITY = [
  "overview", "clients", "call-logs", "appointments",
  "chats", "tasks", "processes", "invoices", "insurance-claims", "reports",
];
export const TAB_COUNT = 4; // the fifth slot is "More"

export function navSections(config: SidebarMenuConfig): MobileNavSection[] {
  return config.sections
    .map((sec) => ({
      id: sec.id,
      title: sec.title || sec.id.toUpperCase(),
      items: sec.items
        .filter((i) => i.visible && i.id !== "settings-security" && i.id !== "settings")
        .map((i) => ({
          id: i.id,
          label: i.label,
          iconName: i.iconName,
          path: i.path,
          badge: i.badge,
          external: i.linkType === "external",
          url: i.url,
        })),
    }))
    .filter((sec) => sec.items.length > 0);
}

export function tabItems(sections: MobileNavSection[], count = TAB_COUNT): MobileNavItem[] {
  const all = sections.flatMap((s) => s.items).filter((i) => !i.external);
  const ranked = TAB_PRIORITY.map((id) => all.find((i) => i.id === id)).filter((i): i is MobileNavItem => Boolean(i));
  const rest = all.filter((i) => !TAB_PRIORITY.includes(i.id));
  return [...ranked, ...rest].slice(0, count);
}

const basePath = (path: string) => path.split("?")[0];

export function isActivePath(itemPath: string, pathname: string): boolean {
  const base = basePath(itemPath);
  if (base === "/") return pathname === "/";
  return pathname === base || pathname.startsWith(`${base}/`);
}

const PARENTS: Record<string, string> = { calls: "/call-logs", admin: "/admin" };

/** Parent route of a detail screen, or null for a top-level screen. */
export function parentPath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2 || parts[0] === "settings" && parts.length === 2) return null;
  if (parts.length === 2) return PARENTS[parts[0]] ?? `/${parts[0]}`;
  return `/${parts.slice(0, -1).join("/")}`;
}

/** Longest matching nav label, else the humanised first segment. */
export function titleFor(pathname: string, sections: MobileNavSection[]): string {
  const match = sections
    .flatMap((s) => s.items)
    .filter((i) => !i.external && !i.path.includes("?") && isActivePath(i.path, pathname))
    .sort((a, b) => b.path.length - a.path.length)[0];
  if (match) return match.label;
  const first = pathname.split("/").filter(Boolean)[0] ?? "Overview";
  return first.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Scrolling list and dashboard screens that show a large title above their content. */
const LARGE_TITLE = ["/", "/clients", "/call-logs", "/appointments", "/invoices", "/claims", "/tasks", "/reports", "/services", "/knowledge-base", "/web-forms"];
export const hasLargeTitle = (pathname: string) => LARGE_TITLE.includes(pathname);
