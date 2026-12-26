import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Building2 } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import DraggableOverviewSections, { type OverviewSection } from "../profile/DraggableOverviewSections";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import { saveOrgPayer, newPayerId, type OrgPayer } from "../../../lib/orgPayersStore";
import { getActiveAdminPayers, useAdminPayers } from "../../../lib/adminPayersStore";
import { findInsurer, saveInsurerEntry } from "../../../lib/insurerDirectory";

const btn = "h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer";

const toValues = (p: OrgPayer): Record<string, any> => ({
  payer_name: p.name, payer_edi_id: p.payerId, payer_kind: p.type, payer_region: p.region, payer_address: p.address ?? "",
  payer_policies: Array.isArray(p.policies) ? p.policies : [],
  payer_phone: p.contactPhone ?? "", payer_email: p.contactEmail ?? "", payer_preauth_email: p.preauthEmail ?? "", payer_hard_copy: !!p.hardCopyRequired,
});

/**
 * Add or open a payer of the organization. Every field comes from the field registry (module "orgPayer"), stacked in one column.
 * Contact details are also saved to the insurer directory, which the claim flow reads.
 */
export default function PayerDrawer({
  payer, isOpen, onClose, patients = 0, claims = 0,
}: { payer: OrgPayer | null; isOpen: boolean; onClose: () => void; patients?: number; claims?: number }) {
  const { getAllSections } = useFieldRegistry();
  const adminPayersAll = useAdminPayers();
  const adminPayers = useMemo(() => adminPayersAll.filter((p) => p.active !== false), [adminPayersAll]);
  const payerOptionsOverride = useMemo(
    () => ({
      payer_name: adminPayers.map((p, i) => ({
        id: i + 1,
        label: `${p.name}${p.payerId ? ` (${p.payerId})` : ""}`,
        value: p.name,
      })),
    }),
    [adminPayers]
  );
  const blank = (): OrgPayer => ({ id: newPayerId(), name: "", payerId: "", type: "Commercial", region: "US" });
  const [values, setValues] = useState<Record<string, any>>(() => toValues(blank()));
  const [draftId, setDraftId] = useState(() => newPayerId());

  const sections = useMemo(
    () => getAllSections("orgPayer").map((s) => ({ id: s.id, title: s.title, description: s.description, fieldKeys: s.fieldKeys, isCustom: s.source !== "system" })) as OverviewSection[],
    [getAllSections],
  );

  useEffect(() => {
    if (!isOpen) return;
    setDraftId(newPayerId());
    if (!payer) { setValues(toValues(blank())); return; }
    const ins = findInsurer(payer.id, payer.name);
    setValues(toValues({
      ...payer,
      contactEmail: payer.contactEmail ?? ins?.claimsEmail,
      preauthEmail: payer.preauthEmail ?? ins?.preauthEmail,
      hardCopyRequired: payer.hardCopyRequired ?? ins?.hardCopyRequired,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, payer?.id]);

  const set = (k: string, v: any) => {
    if (k === "payer_name") {
      const matched = getActiveAdminPayers().find(
        (p) => p.name.toLowerCase() === String(v || "").trim().toLowerCase() || p.id === v
      );
      if (matched) {
        setValues((x) => ({
          ...x,
          payer_name: matched.name,
          payer_edi_id: matched.payerId || x.payer_edi_id || "",
          payer_kind: matched.type || x.payer_kind || "Commercial",
          payer_region: matched.region || x.payer_region || "US",
          payer_address: matched.address ?? x.payer_address ?? "",
          payer_policies: matched.policies?.length ? matched.policies : x.payer_policies || [],
          payer_phone: matched.contactPhone ?? x.payer_phone ?? "",
          payer_email: matched.contactEmail ?? x.payer_email ?? "",
          payer_preauth_email: matched.preauthEmail ?? x.payer_preauth_email ?? "",
          payer_hard_copy: matched.hardCopyRequired ?? x.payer_hard_copy ?? false,
        }));
        return;
      }
    }
    setValues((x) => ({ ...x, [k]: v }));
  };
  const save = () => {
    const name = String(values.payer_name || "").trim();
    if (!name) { toast.error("Payer name is required"); return; }
    const rec: OrgPayer = {
      ...(payer ?? { id: draftId }),
      id: payer?.id ?? draftId, name, payerId: String(values.payer_edi_id || ""), type: (values.payer_kind || "Commercial") as OrgPayer["type"],
      region: (values.payer_region || "US") as OrgPayer["region"], address: values.payer_address || undefined,
      policies: Array.isArray(values.payer_policies)
        ? values.payer_policies.map((s: any) => String(s).trim()).filter(Boolean)
        : String(values.payer_policies || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
      contactPhone: values.payer_phone || undefined, contactEmail: values.payer_email || undefined,
      preauthEmail: values.payer_preauth_email || undefined, hardCopyRequired: values.payer_hard_copy === true,
    };
    saveOrgPayer(rec);
    const prev = findInsurer(rec.id, rec.name);
    if (prev || rec.contactEmail || rec.preauthEmail || rec.hardCopyRequired) {
      saveInsurerEntry({ ...(prev || {}), id: prev?.id || rec.id, name: rec.name, claimsEmail: rec.contactEmail || "", preauthEmail: rec.preauthEmail || "", hardCopyRequired: !!rec.hardCopyRequired });
    }
    toast.success(payer ? "Payer saved" : "Payer added");
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={payer ? String(values.payer_name || "Payer") : "Add Payer"}
      subtitle={payer ? `${values.payer_region === "IN" ? "India" : "United States"} · ${values.payer_kind}` : "A company the clinic bills"}
      icon={<Building2 className="h-4 w-4" />}
      width="max-w-xl"
      zIndex={1200}
      footer={<div className="flex w-full justify-end gap-2.5">
        <button className={`${btn} border border-line text-fg-secondary`} onClick={onClose}>Cancel</button>
        <button className={`${btn} bg-primary-600 text-fg-on-emphasis`} data-testid="save-org-payer" onClick={save}>Save Payer</button>
      </div>}
    >
      <div className="space-y-4">
        {payer && (
          <div className="grid grid-cols-2 gap-3" data-testid="payer-usage">
            <div className="rounded-xl border border-line bg-surface p-3"><div className="text-[11px] font-bold uppercase text-fg-tertiary-alt2">Patients</div><div className="font-mono text-lg">{patients}</div></div>
            <div className="rounded-xl border border-line bg-surface p-3"><div className="text-[11px] font-bold uppercase text-fg-tertiary-alt2">Claims</div><div className="font-mono text-lg">{claims}</div></div>
          </div>
        )}
        <DraggableOverviewSections
          mode="claim"
          customFieldsModule="orgPayer"
          sections={sections}
          onSectionsChange={() => {}}
          fieldValues={values}
          onFieldValueChange={set}
          fieldOptionsOverride={payerOptionsOverride}
          columns={1}
        />
      </div>
    </DrawerShell>
  );
}
