/** The one date format in the app: 12 Dec 2026. Date inputs keep the browser's own format. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(v?: string | number | Date | null): string {
  if (v === undefined || v === null || v === "") return "";
  let d: Date;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) d = new Date(`${v}T00:00:00`); // a plain date has no time zone
  else d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtDateTime(v?: string | number | Date | null): string {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  const h = d.getHours() % 12 || 12;
  return `${fmtDate(d)}, ${h}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "am" : "pm"}`;
}
