import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Building2 } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import MetricCapsuleRow from "../ui/MetricCapsuleRow";
import TaskStyleSections from "../ui/TaskStyleSections";
import PayerRatesTab from "./PayerRatesTab";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import { getStoredClaims } from "../../../lib/claimsStore";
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
  payer,
  isOpen,
  onClose,
  patients = 0,
  claims = 0,
  initialTab = "general",
  initialName = "",
  zIndex = 1200,
  onSaved,
}: {
  payer: OrgPayer | null;
  isOpen: boolean;
  onClose: () => void;
  patients?: number;
  claims?: number;
  initialTab?: "general" | "rates";
  initialName?: string;
  zIndex?: number;
  onSaved?: (saved: OrgPayer) => void;
}) {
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
  const blank = (): OrgPayer => ({ id: newPayerId(), name: initialName || "", payerId: "", type: "Commercial", region: "US" });
  const [tab, setTab] = useState<"general" | "rates">(initialTab);
  const [values, setValues] = useState<Record<string, any>>(() => toValues(blank()));
  const [draftId, setDraftId] = useState(() => newPayerId());
  const [savedPayer, setSavedPayer] = useState<OrgPayer | null>(payer);

  const sections = useMemo(
    () => getAllSections("orgPayer").map((s) => ({ id: s.id, title: s.title, description: s.description, fieldKeys: s.fieldKeys })),
    [getAllSections],
  );

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setDraftId(newPayerId());
    setSavedPayer(payer);
    if (!payer) { setValues(toValues(blank())); return; }
    const ins = findInsurer(payer.id, payer.name);
    setValues(toValues({
      ...payer,
      contactEmail: payer.contactEmail ?? ins?.claimsEmail,
      preauthEmail: payer.preauthEmail ?? ins?.preauthEmail,
      hardCopyRequired: payer.hardCopyRequired ?? ins?.hardCopyRequired,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, payer?.id, initialTab, initialName]);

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
    setSavedPayer(rec);
    onSaved?.(rec);
    toast.success(payer ? "Payer saved" : "Payer added");
    onClose();
  };

  const isIndia = values.payer_region === "IN";

  const payerKpis = useMemo(() => {
    if (!savedPayer) return [];
    const targetName = savedPayer.name.trim().toLowerCase();
    const payerClaims = getStoredClaims().filter(
      (c) =>
        c.payer?.id === savedPayer.id ||
        (c.payer?.name || "").trim().toLowerCase() === targetName
    );
    const filedCount = payerClaims.length || claims;
    const approvedCount = payerClaims.filter((c) => {
      const s = (c.status || "").toLowerCase();
      return (
        Boolean((c as any).approvedAt) ||
        s === "approved" ||
        s === "paid" ||
        s === "settled" ||
        s === "partially paid"
      );
    }).length;
    const approvalRate =
      payerClaims.length > 0
        ? `${Math.round((approvedCount / payerClaims.length) * 100)}%`
        : "0%";

    const paidClaims = payerClaims.filter((c) => Number(c.totalCharge) > 0 && Number(c.amountPaid) > 0);
    const avgPayingRate =
      paidClaims.length > 0
        ? `${Math.round(
            (paidClaims.reduce((sum, c) => sum + Number(c.amountPaid) / Number(c.totalCharge), 0) /
              paidClaims.length) *
              100
          )}%`
        : "0%";

    return [
      { id: "filed", label: "CLAIMS FILED", value: filedCount },
      { id: "approval", label: "APPROVAL RATE", value: approvalRate },
      { id: "paying", label: "AVG PAYING RATE", value: avgPayingRate },
    ];
  }, [savedPayer, claims]);

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={savedPayer ? String(values.payer_name || "Payer") : "Add Payer"}
      subtitle={savedPayer ? `${isIndia ? "India" : "United States"} · ${values.payer_kind}` : "A company the clinic bills"}
      icon={<Building2 className="h-4 w-4" />}
      width="max-w-2xl"
      zIndex={zIndex}
      tabs={
        !isIndia ? (
          <div className="flex items-center gap-6 -mb-2.5">
            {(
              [
                { id: "general", label: "General" },
                { id: "rates", label: "Rates" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-2.5 text-[13px] transition-colors relative cursor-pointer focus:outline-none ${
                  tab === t.id
                    ? "text-brand-fg font-semibold"
                    : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {t.label}
                {tab === t.id && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                )}
              </button>
            ))}
          </div>
        ) : undefined
      }
      footer={
        tab === "rates" ? (
          <div className="flex w-full justify-end">
            <button className={`${btn} border border-line text-fg-secondary`} onClick={onClose}>Close</button>
          </div>
        ) : (
          <div className="flex w-full justify-end gap-2.5">
            <button className={`${btn} border border-line text-fg-secondary`} onClick={onClose}>Cancel</button>
            <button className={`${btn} bg-primary-600 text-fg-on-emphasis`} data-testid="save-org-payer" onClick={save}>Save Payer</button>
          </div>
        )
      }
    >
      {tab === "rates" && !isIndia ? (
        <PayerRatesTab orgPayer={savedPayer} zIndex={zIndex} />
      ) : (
        <div className="space-y-4">
          {savedPayer && (
            <MetricCapsuleRow
              items={payerKpis}
              gridClassName="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              dataTestId="payer-usage"
            />
          )}
          <TaskStyleSections
            customFieldsModule="orgPayer"
            sections={sections}
            fieldValues={values}
            onFieldValueChange={set}
            fieldOptionsOverride={payerOptionsOverride}
            columns={1}
          />
        </div>
      )}
    </DrawerShell>
  );
}
