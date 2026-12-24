/** Money for invoices and payments: ₹1,25,000 for an India clinic, $1,250.00 for a US one. No other imports, so any file can use it. */
/** The one region reader. A stored value wins; with none stored the clinic is US. */
export const regionOf = (): "IN" | "US" => {
  try { return localStorage.getItem("mantra_claim_region") === "IN" ? "IN" : "US"; } catch { return "US"; }
};
export const fmtMoney = (n: number): string => {
  const v = Number(n) || 0;
  return regionOf() === "IN"
    ? "₹" + v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
