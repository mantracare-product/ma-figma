import { useMemo } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { TableComponent, type TableColumn } from "../ui/TableComponent";
import { getStoredClaims } from "../../../lib/claimsStore";
import { getClientInsurance } from "../../../lib/clientInsuranceStore";
import { deleteOrgPayer, getOrgPayers, type OrgPayer } from "../../../lib/orgPayersStore";

/**
 * Claims > Payers: the companies the organization bills, with the contact details from the insurer directory,
 * how many patients have them on file and how many claims go to them. The search box, "Add Payer" button and
 * the drawer live on the Claims page (one top bar for the page). Arranges existing components only.
 */
export interface PayerRow extends OrgPayer { patients: number; claims: number }

export function usePayerRows(tick: number): PayerRow[] {
  return useMemo(() => {
    const claims = getStoredClaims();
    const pols = getClientInsurance();
    return getOrgPayers().map((p) => ({
      ...p,
      patients: new Set(pols.filter((x) => x.insurerId === p.id).map((x) => x.clientId)).size,
      claims: claims.filter((c) => c.payer?.id === p.id).length,
    }));
  }, [tick]);
}

export default function ClaimsPayersTab({ rows, search, onOpen }: { rows: PayerRow[]; search: string; onOpen: (p: PayerRow) => void }) {
  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => !q || `${r.name} ${r.payerId} ${r.type} ${r.region} ${r.address ?? ""} ${r.contactEmail ?? ""} ${r.contactPhone ?? ""}`.toLowerCase().includes(q));

  const columns: TableColumn<PayerRow>[] = [
    { id: "name", header: "Payer", render: (r) => <button type="button" onClick={() => onOpen(r)} className="text-left text-sm font-semibold text-brand-fg hover:underline cursor-pointer">{r.name}</button> },
    { id: "address", header: "Address", render: (r) => <span className="text-xs text-fg-secondary">{r.address || "—"}</span> },
    { id: "payerId", header: "Payer ID", render: (r) => <span className="font-mono text-xs">{r.payerId || "—"}</span> },
    { id: "type", header: "Type", render: (r) => <span className="text-xs">{r.type}</span> },
    { id: "region", header: "Region", render: (r) => <span className="text-xs">{r.region === "US" ? "United States" : "India"}</span> },
    { id: "phone", header: "Contact phone", render: (r) => <span className="text-xs">{r.contactPhone || "—"}</span> },
    { id: "email", header: "Contact email", render: (r) => <span className="text-xs">{r.contactEmail || "—"}</span> },
    { id: "patients", header: "Patients", align: "right", render: (r) => <span className="font-mono text-xs">{r.patients}</span> },
    { id: "claims", header: "Claims", align: "right", render: (r) => <span className="font-mono text-xs">{r.claims}</span> },
  ];

  return (
    <div data-testid="claims-payers-tab">
      <TableComponent
        data={shown}
        columns={columns}
        getRowId={(r) => r.id}
        onRowClick={onOpen}
        rowActions={[
          { label: "Open", icon: <Pencil className="w-3.5 h-3.5" />, onClick: (r) => onOpen(r) },
          {
            label: "Remove", icon: <Trash2 className="w-3.5 h-3.5" />,
            onClick: (r) => {
              if (r.claims > 0 || r.patients > 0) { toast.error(`${r.name} is used by ${r.patients} patient(s) and ${r.claims} claim(s) and can't be removed`); return; }
              deleteOrgPayer(r.id); toast.success("Payer removed");
            },
          },
        ]}
        emptyMessage="No payers found."
      />
    </div>
  );
}
