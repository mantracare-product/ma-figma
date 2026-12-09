/**
 * Sidebar item link helpers: external URL normalisation/validation and the
 * backward-compatible link type default. Shared by the client "Add to Sidebar"
 * dialog, the admin layout editor and the template store (which re-validates on save).
 */

export type SidebarLinkType = "internal" | "external";

export const MAX_URL_LENGTH = 2048;
export const URL_ERROR = "Enter a valid web address starting with http:// or https://";

/** Trim, auto-prefix https:// on bare domains, and accept only http(s). Returns null when invalid. */
export function normalizeExternalUrl(input: string): string | null {
  const raw = (input || "").trim();
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  // Any explicit scheme must be http or https (rejects javascript:, data:, file:, ftp:, ...).
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(raw);
  let candidate = raw;
  if (scheme) {
    // "example.com:8080" looks like a scheme to the regex: treat host:port as a bare domain.
    if (/^[^/?#]*:\d+(?:[/?#]|$)/.test(raw) && !/^https?:/i.test(raw)) candidate = `https://${raw}`;
    else if (!/^https?:$/i.test(`${scheme[1]}:`)) return null;
  } else if (raw.startsWith("//")) {
    candidate = `https:${raw}`;
  } else {
    candidate = `https://${raw}`;
  }
  if (candidate.length > MAX_URL_LENGTH) return null;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname || /\s/.test(candidate)) return null;
    // Require a dotted host or localhost so "foo" alone is not accepted.
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return candidate;
  } catch {
    return null;
  }
}

/** Items saved before this feature have no linkType and are internal. */
export function getLinkType(item: { linkType?: string; url?: string }): SidebarLinkType {
  return item.linkType === "external" ? "external" : "internal";
}

export interface SidebarItemLike {
  id?: string;
  label?: string;
  linkType?: SidebarLinkType;
  path?: string;
  url?: string;
  openInNewTab?: boolean;
}

/** Returns an error message, or null if the item is valid. Used on save (never trust the client). */
export function validateSidebarItem(item: SidebarItemLike): string | null {
  if (!item.label || !item.label.trim()) return "Item name is required.";
  if (getLinkType(item) === "external") {
    if (!item.url || !item.url.trim()) return "External items need a URL.";
    if (normalizeExternalUrl(item.url) !== item.url.trim()) return URL_ERROR;
    return null;
  }
  if (!item.path || !item.path.trim()) return "Internal items need a page.";
  return null;
}

/** Normalise an item for storage: defaults linkType, cleans the URL, forces new-tab for external. */
export function normalizeSidebarItem<T extends SidebarItemLike>(item: T): T {
  if (getLinkType(item) === "external") {
    const url = normalizeExternalUrl(item.url || "") || "";
    return { ...item, linkType: "external", url, path: "", openInNewTab: true };
  }
  return { ...item, linkType: "internal" };
}

/** For logging/analytics: origin only, never the query string or path. */
export function safeUrlForLog(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return "invalid-url";
  }
}
