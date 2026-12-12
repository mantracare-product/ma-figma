/** Per-client defaults that carry into new claims and visits: diagnosis, medications, treatment plan. */
export interface ClientDefaults { diagnosis: string; medications: string; treatmentPlan: string }
const KEY = "mantra_client_defaults_v1";
const read = (): Record<string, ClientDefaults> => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; } };
export const getClientDefaults = (clientId: string): ClientDefaults => ({ diagnosis: "", medications: "", treatmentPlan: "", ...(read()[clientId] || {}) });
export function saveClientDefaults(clientId: string, patch: Partial<ClientDefaults>): ClientDefaults {
  const all = read();
  const next = { ...getClientDefaults(clientId), ...patch };
  all[clientId] = next;
  localStorage.setItem(KEY, JSON.stringify(all));
  return next;
}
