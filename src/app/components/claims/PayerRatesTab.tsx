import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { CalendarOff, Edit3, Plus } from "lucide-react";
import { Button } from "../ui/Button";
import DrawerShell from "../ui/DrawerShell";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent, type TableColumn } from "../ui/TableComponent";
import TaskStyleSections from "../ui/TaskStyleSections";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import { InfoTooltip } from "../help/InfoTooltip";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import {
  billToOf,
  codeSystemOf,
  getStoredServices,
  type Service,
} from "../../../lib/servicesStore";
import { type OrgPayer } from "../../../lib/orgPayersStore";
import {
  endPayerRate,
  getRatesForPayer,
  hasOverlappingRate,
  newPayerRateId,
  PAYER_RATES_CHANGED_EVENT,
  savePayerRate,
  type PayerRate,
} from "../../../lib/payerRatesStore";
import { fmtDate } from "../../../lib/dateFmt";

interface RateTableRow {
  rowId: string;
  code: string;
  codeSystem: "CPT" | "HCPCS";
  modifier?: string;
  serviceNames: string[];
  clinicPrice: number;
  rate?: PayerRate;
}

const fmtUsd = (n: number) => `$${n.toFixed(2)}`;

const formatDiff = (diff: number) => {
  if (diff === 0) return "$0.00";
  return diff > 0 ? `$${diff.toFixed(2)}` : `-$${Math.abs(diff).toFixed(2)}`;
};

interface PayerRateDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgPayer: OrgPayer;
  initialCode?: string;
  editingRate?: PayerRate;
  zIndex?: number;
  onSaved?: () => void;
}

export function PayerRateDrawer({
  isOpen,
  onClose,
  orgPayer,
  initialCode = "",
  editingRate,
  zIndex = 1240,
  onSaved,
}: PayerRateDrawerProps) {
  const { getAllFields } = useFieldRegistry();
  const rateFields = useMemo(() => getAllFields("payerRate"), [getAllFields]);

  const billableServices = useMemo(
    () =>
      getStoredServices().filter((s) => {
        if (billToOf(s) === "patient") return false;
        const code = (s.cptCode || "").trim();
        const sys = codeSystemOf(s);
        return Boolean(code) && (sys === "CPT" || sys === "HCPCS");
      }),
    [isOpen]
  );

  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [values, setValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const defaultPlan = useMemo(
    () => (Array.isArray(orgPayer.policies) && orgPayer.policies[0]) || "",
    [orgPayer.policies]
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    const targetCode = (editingRate?.code || initialCode || "").trim().toUpperCase();
    const matchedSvc = targetCode
      ? billableServices.find((s) => (s.cptCode || "").trim().toUpperCase() === targetCode)
      : billableServices[0];
    setSelectedServiceId(matchedSvc ? String(matchedSvc.id) : "");

    if (editingRate) {
      setValues({
        code: editingRate.code,
        modifier: editingRate.modifier || "",
        plan: editingRate.plan || defaultPlan,
        rate: editingRate.rate,
        effective_from: editingRate.effectiveFrom,
        effective_to: editingRate.effectiveTo || "",
      });
    } else {
      setValues({
        code: matchedSvc?.cptCode?.trim().toUpperCase() || targetCode,
        modifier: matchedSvc?.defaultModifiers?.[0] || "",
        plan: defaultPlan,
        rate: "",
        effective_from: new Date().toISOString().slice(0, 10),
        effective_to: "",
      });
    }
  }, [isOpen, editingRate, initialCode, billableServices, defaultPlan]);

  const selectedService = useMemo(
    () => billableServices.find((s) => String(s.id) === selectedServiceId),
    [billableServices, selectedServiceId]
  );

  const planOptions = useMemo(() => {
    const policies = Array.isArray(orgPayer.policies) ? orgPayer.policies : [];
    return policies.map((p, i) => ({ id: i + 1, label: p, value: p }));
  }, [orgPayer.policies]);

  const serviceOptions = useMemo(
    () =>
      billableServices.map((s) => ({
        id: s.id,
        label: `${s.name} (${(s.cptCode || "").trim().toUpperCase()})`,
        value: String(s.id),
      })),
    [billableServices]
  );

  const handleServiceSelect = (svcId: string) => {
    setSelectedServiceId(svcId);
    const svc = billableServices.find((s) => String(s.id) === svcId);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.service;
      delete next.code;
      return next;
    });
    if (svc) {
      setValues((prev) => ({
        ...prev,
        code: (svc.cptCode || "").trim().toUpperCase(),
        modifier: svc.defaultModifiers?.[0] || "",
      }));
    }
  };

  const handleChange = (key: string, val: any) => {
    setErrors((prev) => {
      if (!prev[key] && !prev.effective_from && !prev.effective_to) return prev;
      const next = { ...prev };
      delete next[key];
      if (key === "effective_from" || key === "effective_to") {
        delete next.effective_from;
        delete next.effective_to;
      }
      return next;
    });
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = () => {
    const nextErrors: Record<string, string> = {};
    const code = String(values.code || selectedService?.cptCode || "").trim().toUpperCase();
    const modifier = String(values.modifier || selectedService?.defaultModifiers?.[0] || "").trim().toUpperCase() || undefined;
    const plan = String(values.plan || "").trim() || undefined;
    const rateNum = Number(values.rate);
    const effectiveFrom = String(values.effective_from || "").trim();
    const effectiveTo = String(values.effective_to || "").trim() || undefined;

    if (!code) nextErrors.service = "Select a product / service";
    if (!(rateNum > 0)) nextErrors.rate = "Payer rate must be above 0";
    if (!effectiveFrom) nextErrors.effective_from = "Effective from is required";
    if (effectiveFrom && effectiveTo && effectiveTo < effectiveFrom) {
      nextErrors.effective_to = "Effective to cannot be before Effective from";
    }

    const codeSystem: "CPT" | "HCPCS" = /^[A-Z]\d{4}$/.test(code) ? "HCPCS" : "CPT";
    const candidate: PayerRate = {
      id: editingRate?.id || newPayerRateId(),
      payerId: orgPayer.id,
      code,
      codeSystem,
      modifier,
      plan,
      rate: rateNum,
      effectiveFrom,
      effectiveTo,
    };

    if (
      !nextErrors.service &&
      !nextErrors.effective_from &&
      !nextErrors.effective_to &&
      hasOverlappingRate(candidate)
    ) {
      nextErrors.effective_from =
        "Overlaps an existing rate for this code, modifier, and plan";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    savePayerRate(candidate);
    toast.success(editingRate ? "Payer rate updated" : "Payer rate added");
    onSaved?.();
    onClose();
  };

  const rateSections = useMemo(
    () => [
      {
        id: "sec-payer-rate",
        title: "Rate details",
        description: "Agreed insurer rate for this service",
        fieldKeys: ["plan", "rate", "effective_from", "effective_to"],
      },
    ],
    []
  );

  const serviceField = useMemo(
    () => ({
      id: 999901,
      key: "service",
      label: "Product / Service",
      module: "payerRate" as const,
      source: "system" as const,
      inputType: "select" as const,
      required: true,
      options: serviceOptions,
      helpText: "Pick the product or service to fetch its code and clinic price.",
      createdAt: 0,
    }),
    [serviceOptions]
  );

  const errorBanner = Object.values(errors).filter(Boolean);

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={editingRate ? "Edit rate" : "Add rate"}
      subtitle={orgPayer.name}
      width="max-w-lg"
      zIndex={zIndex}
      bodyClassName="p-5 sm:p-6 space-y-4"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} data-testid="save-payer-rate">
            Save rate
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Service section (Task detail drawer card style) */}
        <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
          <div className="flex items-center gap-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
              Product / Service
            </h3>
            <InfoTooltip content="Select the product or service from your catalog." />
          </div>
          <div>
            <div className={errors.service ? "rounded-lg ring-1 ring-danger-500" : ""}>
              <FieldInputRenderer
                field={serviceField}
                value={selectedServiceId}
                onChange={(v) => handleServiceSelect(String(v || ""))}
              />
            </div>
            {errors.service && (
              <p className="mt-1 text-[11px] text-danger-fg-600">{errors.service}</p>
            )}
          </div>
          {selectedService && (
            <div className="grid grid-cols-3 gap-3 rounded-lg bg-surface-subtle border border-line-subtle px-3.5 py-2.5 text-xs">
              <div>
                <span className="text-[10px] text-fg-muted block">CPT / HCPCS</span>
                <span className="font-mono font-semibold text-fg">
                  {(selectedService.cptCode || "").trim().toUpperCase()}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-fg-muted block">Clinic price</span>
                <span className="font-mono font-semibold text-fg">
                  {fmtUsd(Number(selectedService.price || 0))}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-fg-muted block">Modifier</span>
                <span className="font-mono font-medium text-fg">
                  {selectedService.defaultModifiers?.[0] || "None"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Rate details section using TaskStyleSections */}
        <TaskStyleSections
          customFieldsModule="payerRate"
          columns={2}
          sections={rateSections}
          fieldValues={values}
          onFieldValueChange={handleChange}
          highlightRequiredKeys={Object.keys(errors)}
          fieldOptionsOverride={{ plan: planOptions }}
          renderSectionFooter={() =>
            errorBanner.length > 0 ? (
              <p className="text-xs text-danger-fg-600">{errorBanner[0]}</p>
            ) : null
          }
        />
      </div>
    </DrawerShell>
  );
}

interface PayerRatesTabProps {
  orgPayer: OrgPayer | null;
  readOnly?: boolean;
  /** Patient payer mode: insurer name when orgPayer is missing */
  missingPayerName?: string;
  zIndex?: number;
  onAddToPayerList?: () => void;
  onEditRates?: () => void;
}

export default function PayerRatesTab({
  orgPayer,
  readOnly = false,
  missingPayerName,
  zIndex = 1220,
  onAddToPayerList,
  onEditRates,
}: PayerRatesTabProps) {
  const [search, setSearch] = useState("");
  const [tick, setTick] = useState(0);
  const [rateDrawer, setRateDrawer] = useState<{
    open: boolean;
    code?: string;
    rate?: PayerRate;
  }>({ open: false });

  useEffect(() => {
    const h = () => setTick((v) => v + 1);
    window.addEventListener(PAYER_RATES_CHANGED_EVENT, h);
    window.addEventListener("ma_services_changed", h);
    return () => {
      window.removeEventListener(PAYER_RATES_CHANGED_EVENT, h);
      window.removeEventListener("ma_services_changed", h);
    };
  }, []);

  const { rows, noCodeCount } = useMemo(() => {
    if (!orgPayer) return { rows: [] as RateTableRow[], noCodeCount: 0 };
    const services = getStoredServices().filter((s) => billToOf(s) !== "patient");
    let noCode = 0;
    const byCode = new Map<
      string,
      { code: string; codeSystem: "CPT" | "HCPCS"; services: Service[] }
    >();

    services.forEach((s) => {
      const code = (s.cptCode || "").trim().toUpperCase();
      const sys = codeSystemOf(s);
      if (!code || sys === "None") {
        noCode += 1;
        return;
      }
      if (sys !== "CPT" && sys !== "HCPCS") return;
      const existing = byCode.get(code);
      if (existing) {
        existing.services.push(s);
      } else {
        byCode.set(code, { code, codeSystem: sys, services: [s] });
      }
    });

    const payerRates = getRatesForPayer(orgPayer.id);
    const out: RateTableRow[] = [];

    byCode.forEach((entry) => {
      const serviceNames = entry.services.map((s) => s.name);
      const clinicPrice = Number(entry.services[0]?.price || 0);
      const matchingRates = payerRates.filter(
        (r) => r.code.trim().toUpperCase() === entry.code
      );
      if (matchingRates.length === 0) {
        out.push({
          rowId: `empty-${entry.code}`,
          code: entry.code,
          codeSystem: entry.codeSystem,
          serviceNames,
          clinicPrice,
        });
      } else {
        matchingRates.forEach((r) => {
          out.push({
            rowId: r.id,
            code: entry.code,
            codeSystem: entry.codeSystem,
            modifier: r.modifier,
            serviceNames,
            clinicPrice,
            rate: r,
          });
        });
      }
    });

    return { rows: out, noCodeCount: noCode };
  }, [orgPayer, tick]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        (r.modifier || "").toLowerCase().includes(q) ||
        r.serviceNames.some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [rows, search]);

  if (!orgPayer) {
    if (readOnly) {
      return (
        <div className="py-12 text-center space-y-3" data-testid="payer-not-in-list">
          <p className="text-sm text-fg-muted">
            This payer is not in your payer list{missingPayerName ? ` (${missingPayerName})` : ""}
          </p>
          {onAddToPayerList && (
            <Button variant="primary" size="sm" onClick={onAddToPayerList}>
              <Plus className="w-3.5 h-3.5" />
              Add to payer list
            </Button>
          )}
        </div>
      );
    }
    return (
      <div className="py-12 text-center text-sm text-fg-muted">
        Save this payer to add rates
      </div>
    );
  }

  const columns: TableColumn<RateTableRow>[] = [
    {
      id: "code",
      header: "CPT / HCPCS",
      render: (r) => (
        <span className="font-mono text-xs font-medium text-fg">
          {r.code}
          {r.modifier ? ` · ${r.modifier}` : ""}
        </span>
      ),
    },
    {
      id: "service",
      header: "Service",
      render: (r) => (
        <span className="text-xs text-fg">{r.serviceNames.join(", ")}</span>
      ),
    },
    {
      id: "clinicPrice",
      header: "Clinic price",
      render: (r) => (
        <span className="font-mono text-xs text-fg-secondary">
          {fmtUsd(r.clinicPrice)}
        </span>
      ),
    },
    {
      id: "payerRate",
      header: "Payer rate",
      render: (r) =>
        r.rate ? (
          <span className="font-mono text-xs font-semibold text-fg">
            {fmtUsd(r.rate.rate)}
          </span>
        ) : (
          <span className="text-xs text-fg-muted">Not set</span>
        ),
    },
    {
      id: "difference",
      header: "Difference",
      render: (r) =>
        r.rate ? (
          <span className="font-mono text-xs text-fg-secondary">
            {formatDiff(r.clinicPrice - r.rate.rate)}
          </span>
        ) : (
          <span className="text-xs text-fg-muted">—</span>
        ),
    },
    {
      id: "plan",
      header: "Plan",
      render: (r) => (
        <span className="text-xs text-fg-secondary">
          {r.rate?.plan || "—"}
        </span>
      ),
    },
    {
      id: "effectiveFrom",
      header: "Effective from",
      render: (r) => (
        <span className="text-xs text-fg-secondary">
          {r.rate?.effectiveFrom ? fmtDate(r.rate.effectiveFrom) : "—"}
        </span>
      ),
    },
    {
      id: "effectiveTo",
      header: "Effective to",
      render: (r) => (
        <span className="text-xs text-fg-secondary">
          {r.rate?.effectiveTo ? fmtDate(r.rate.effectiveTo) : r.rate ? "Ongoing" : "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageTopBar
        searchQuery={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by code or service..."
        secondaryActions={
          readOnly ? (
            onEditRates ? (
              <Button variant="outline" size="sm" onClick={onEditRates}>
                <Edit3 className="w-3.5 h-3.5" />
                Edit rates
              </Button>
            ) : undefined
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setRateDrawer({ open: true })}
              data-testid="add-payer-rate"
            >
              <Plus className="w-3.5 h-3.5" />
              Add rate
            </Button>
          )
        }
      />

      {noCodeCount > 0 && (
        <p className="text-xs text-fg-muted">
          {noCodeCount} {noCodeCount === 1 ? "service has" : "services have"} no CPT or HCPCS code{" "}
          <Link to="/services" className="text-brand-fg hover:underline font-medium">
            Products and services
          </Link>
        </p>
      )}

      <TableComponent
        data={filteredRows}
        columns={columns}
        getRowId={(r) => r.rowId}
        defaultRowsPerPage={20}
        onRowClick={
          readOnly
            ? undefined
            : (r) => setRateDrawer({ open: true, code: r.code, rate: r.rate })
        }
        rowActions={
          readOnly
            ? undefined
            : [
                {
                  label: "Edit",
                  icon: <Edit3 className="w-3.5 h-3.5" />,
                  onClick: (r) =>
                    setRateDrawer({ open: true, code: r.code, rate: r.rate }),
                },
                {
                  label: "End rate",
                  icon: <CalendarOff className="w-3.5 h-3.5" />,
                  hidden: (r) => !r.rate || Boolean(r.rate.effectiveTo),
                  onClick: (r) => {
                    if (!r.rate) return;
                    endPayerRate(r.rate.id);
                    toast.success("Rate ended today");
                    setTick((v) => v + 1);
                  },
                },
              ]
        }
        emptyMessage="No billable services match your search."
      />

      {!readOnly && (
        <PayerRateDrawer
          isOpen={rateDrawer.open}
          onClose={() => setRateDrawer({ open: false })}
          orgPayer={orgPayer}
          initialCode={rateDrawer.code}
          editingRate={rateDrawer.rate}
          zIndex={zIndex + 20}
          onSaved={() => setTick((v) => v + 1)}
        />
      )}
    </div>
  );
}
