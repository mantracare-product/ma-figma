/** Last visited menu destinations, a per-device convenience. */
const KEY = "mantraassist-mobile-recents";
const MAX = 4;

export function readRecents(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecent(path: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([path, ...readRecents().filter((p) => p !== path)].slice(0, MAX)));
  } catch {
    /* storage unavailable */
  }
}
