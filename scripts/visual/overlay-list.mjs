const click = (loc) => loc.filter({ visible: true }).first().click({ timeout: 5000 });
export const OVERLAYS = [
  ["contact-drawer", "/clients/CL-005", async () => {}],
  ["invoice-drawer", "/invoices", (p) => click(p.getByRole("button", { name: /create invoice/i }))],
  ["claim-new", "/claims", (p) => click(p.getByRole("button", { name: /new claim/i }))],
  ["claim-detail", "/claims", (p) => click(p.getByText("CLM-2026-0042"))],
  ["modal-import", "/clients", (p) => click(p.locator("button:has(svg.lucide-upload)"))],
  ["dropdown", "/clients", (p) => click(p.getByRole("button", { name: /^leads$/i }))],
  ["palette", "/clients", (p) => p.keyboard.press("Control+k")],
];
