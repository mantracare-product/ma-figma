import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Copy,
  RefreshCw,
  Trash2,
  Users,
  Activity,
  PhoneCall,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import BookingSelect, {
  type BookingSelectOption,
} from "../../../../components/appointments/booking/BookingSelect";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import MetricCapsuleRow from "../../../../components/ui/MetricCapsuleRow";
import TableComponent, { TableColumn } from "../../../../components/ui/TableComponent";
import { useFieldRegistry } from "../../../../context/FieldRegistryContext";
import { useContactCategories } from "../../../../../lib/contactCategoriesStore";
import {
  reconnectMetaAccount,
  removeLeadSource,
  updateLeadSource,
  useAdLeadSources,
  type AdLeadEvent,
  type AdLeadSource,
  type DuplicateRule,
} from "../../../../../lib/adLeadSourcesStore";

interface LeadSourceDetailDrawerProps {
  sourceId: string | null;
  onClose: () => void;
}

const COUNTRY_CODE_OPTS: BookingSelectOption[] = [
  { value: "+1", label: "+1 (US / Canada)" },
  { value: "+91", label: "+91 (India)" },
  { value: "+44", label: "+44 (UK)" },
  { value: "+971", label: "+971 (UAE)" },
  { value: "+61", label: "+61 (Australia)" },
];

export default function LeadSourceDetailDrawer({
  sourceId,
  onClose,
}: LeadSourceDetailDrawerProps) {
  const { accounts, googleAccounts, sources, events } = useAdLeadSources();
  const { getAllFields } = useFieldRegistry();
  const contactCategories = useContactCategories();

  const [tab, setTab] = useState<"general" | "logs">("general");

  const source: AdLeadSource | null = useMemo(
    () => (sourceId ? sources.find((s) => s.id === sourceId) || null : null),
    [sourceId, sources]
  );

  const account = useMemo(
    () =>
      source?.accountId
        ? accounts.find((a) => a.id === source.accountId) || null
        : null,
    [accounts, source?.accountId]
  );

  const googleAccount = useMemo(
    () =>
      source?.accountId
        ? googleAccounts.find((a) => a.id === source.accountId) || null
        : null,
    [googleAccounts, source?.accountId]
  );

  const sourceEvents = useMemo(
    () => (source ? events.filter((e) => e.sourceId === source.id) : []),
    [events, source]
  );

  const kpiStats = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = sourceEvents.filter(
      (e) => new Date(e.receivedAt).getTime() >= cutoff
    );
    return {
      totalLeads: sourceEvents.filter((e) => e.status === "processed").length,
      leads7d: recent.filter((e) => e.status === "processed").length,
      reached: sourceEvents.filter((e) => e.reached).length,
      errors: sourceEvents.filter(
        (e) => e.status === "failed" || e.status === "skipped"
      ).length,
    };
  }, [sourceEvents]);

  const contactFieldOptions = useMemo<BookingSelectOption[]>(() => {
    const sysOpts: BookingSelectOption[] = [
      { value: "", label: "Skip this question" },
      { value: "__consent__", label: "Lead Consent (Opt-in)" },
      { value: "name", label: "Contact Name" },
      { value: "phone", label: "Phone Number" },
      { value: "email", label: "Email Address" },
      { value: "location", label: "City / Location" },
      { value: "companyName", label: "Company Name" },
    ];
    const seen = new Set(sysOpts.map((o) => o.value));
    for (const f of getAllFields("client") || []) {
      if (!seen.has(f.key)) {
        seen.add(f.key);
        sysOpts.push({ value: f.key, label: f.label });
      }
    }
    return sysOpts;
  }, [getAllFields]);

  const categoryOptions = useMemo<BookingSelectOption[]>(() => {
    const names = [...contactCategories];
    if (!names.includes("Lead")) names.unshift("Lead");
    return names.map((n) => ({ value: n, label: n }));
  }, [contactCategories]);

  if (!source) return null;

  const platformLabel =
    source.platform === "facebook"
      ? "Facebook Lead Ads"
      : source.platform === "instagram"
        ? "Instagram Lead Ads"
        : "Google Ads";

  const logColumns: TableColumn<AdLeadEvent>[] = [
    {
      id: "contactName",
      header: "LEAD / CONTACT",
      width: "34%",
      render: (ev) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-fg truncate">
              {ev.contactName}
            </span>
            {ev.isTest && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-surface-muted text-fg-secondary">
                Test
              </span>
            )}
            {ev.isSimulated && !ev.isTest && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary-50 text-primary-fg-700">
                Simulated
              </span>
            )}
            {ev.isImported && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-surface-muted text-fg-muted">
                Imported
              </span>
            )}
          </div>
          {ev.error && (
            <div className="text-[11px] text-amber-700 truncate mt-0.5">
              {ev.error}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "adName",
      header: "AD / FORM",
      width: "30%",
      render: (ev) => (
        <div className="min-w-0">
          <div className="text-xs font-medium text-fg-soft truncate">
            {ev.adName || ev.formName}
          </div>
          {ev.campaignName && (
            <div className="text-[11px] text-fg-muted truncate">
              {ev.campaignName}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: "STATUS",
      width: "14%",
      render: (ev) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            ev.status === "processed"
              ? "bg-success-50 text-success-fg-700-alt"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {ev.status}
        </span>
      ),
    },
    {
      id: "receivedAt",
      header: "RECEIVED",
      width: "22%",
      render: (ev) => (
        <span className="text-xs text-fg-tertiary-alt tabular-nums whitespace-nowrap">
          {new Date(ev.receivedAt).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      ),
    },
  ];

  return (
    <DrawerShell
      isOpen={Boolean(source)}
      onClose={onClose}
      title={source.formName}
      subtitle={`${platformLabel}${source.pageName ? ` · ${source.pageName}` : ""}${source.accountName ? ` · ${source.accountName}` : ""}`}
      width="max-w-4xl"
      zIndex={700}
      tabs={
        <div className="flex items-center gap-6 -mb-2.5">
          {(
            [
              { id: "general", label: "General" },
              { id: "logs", label: "Logs" },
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
      }
      bodyClassName="p-5 sm:p-6 bg-surface-subtle/50 space-y-5 overflow-y-auto"
    >
      {/* ── GENERAL TAB: Saved settings in exact AddLeadSourceDrawer UI ── */}
      {tab === "general" && (
        <div
          className="space-y-4 animate-in fade-in duration-150"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {/* Lost Permission Banner */}
          {account?.status === "permission_lost" && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <strong>Meta permission lost:</strong>{" "}
                  {account.permissionError ||
                    "Reconnect with Facebook to resume syncing."}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  reconnectMetaAccount(account.id);
                  toast.success("Meta account reconnected");
                }}
                className="h-8 px-3 rounded-lg bg-brand text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reconnect
              </button>
            </div>
          )}

          {/* Section 1: Source (Matches AddLeadSourceDrawer) */}
          <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
              Source
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                <span>Select Source</span>
                <InfoTooltip text="Connected ad platform pulling lead form submissions." />
              </label>
              <div className="h-[38px] px-3 rounded-lg border border-line bg-surface-subtle/60 flex items-center text-[13px] font-medium text-fg">
                {platformLabel}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                <span>Connected Account</span>
                <InfoTooltip text="Connected ad account that owns this page or lead form." />
              </label>
              <div className="h-[38px] px-3 rounded-lg border border-line bg-surface-subtle/60 flex items-center justify-between text-[13px] font-medium text-fg">
                <span className="truncate">
                  {source.accountName ||
                    account?.accountName ||
                    googleAccount?.accountName ||
                    "—"}
                </span>
                {(account?.email || googleAccount?.customerId) && (
                  <span className="text-xs text-fg-muted ml-2 shrink-0">
                    {account?.email || `ID: ${googleAccount?.customerId}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Page & Form (Matches AddLeadSourceDrawer) */}
          {source.platform !== "google" ? (
            <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                Page &amp; Form
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                  <span>Facebook Page</span>
                  <InfoTooltip text="Page whose Instant Form is being captured." />
                </label>
                <div className="h-[38px] px-3 rounded-lg border border-line bg-surface-subtle/60 flex items-center text-[13px] font-medium text-fg">
                  {source.pageName || "—"}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                  <span>Lead Form</span>
                  <InfoTooltip text="Instant Form synced into Contacts." />
                </label>
                <div className="h-[38px] px-3 rounded-lg border border-line bg-surface-subtle/60 flex items-center justify-between text-[13px] font-medium text-fg">
                  <span className="truncate">{source.formName}</span>
                  <span className="text-xs text-fg-muted ml-2 shrink-0">
                    {source.mappings.length} questions ·{" "}
                    {source.adsUsingForm.length} ad
                    {source.adsUsingForm.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-line rounded-lg bg-surface p-4 space-y-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                Form &amp; Webhook
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                  <span>Lead Form</span>
                  <InfoTooltip text="Google Ads lead form asset receiving submissions." />
                </label>
                <div className="h-[38px] px-3 rounded-lg border border-line bg-surface-subtle/60 flex items-center text-[13px] font-medium text-fg">
                  {source.formName}
                </div>
              </div>
              {source.webhookUrl && (
                <div className="flex items-center gap-2 bg-surface-subtle border border-line rounded-lg px-3 py-2">
                  <code className="text-xs text-fg-soft flex-1 break-all">
                    {source.webhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(source.webhookUrl || "");
                      toast.success("Webhook URL copied");
                    }}
                    className="h-7 px-2.5 rounded-lg border border-line bg-surface text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Section 3: Sync & History (Meta — Matches AddLeadSourceDrawer) */}
          {source.platform !== "google" && (
            <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                Sync &amp; History
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-line bg-surface">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[13px] font-medium text-fg">
                    Auto-sync future forms
                  </span>
                  <InfoTooltip text="Automatically add new forms created on this Page later (paused until configured)." />
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(source.syncFutureForms)}
                  onClick={() => {
                    const next = !source.syncFutureForms;
                    updateLeadSource(source.id, { syncFutureForms: next });
                    toast.success(
                      next
                        ? "Auto-sync future forms enabled"
                        : "Auto-sync future forms disabled"
                    );
                  }}
                  className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                    source.syncFutureForms ? "bg-brand" : "bg-surface-stronger"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
                      source.syncFutureForms ? "translate-x-5" : ""
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-line bg-surface">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[13px] font-medium text-fg">
                    Import last 90 days
                  </span>
                  <InfoTooltip text="When enabled, also imports leads from the last 90 days (never triggers calls or messages). Otherwise captures new leads only." />
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(source.importPast90Days)}
                  onClick={() => {
                    const next = !source.importPast90Days;
                    updateLeadSource(source.id, { importPast90Days: next });
                    toast.success(
                      next
                        ? "Import last 90 days enabled"
                        : "Import last 90 days disabled"
                    );
                  }}
                  className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                    source.importPast90Days ? "bg-brand" : "bg-surface-stronger"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
                      source.importPast90Days ? "translate-x-5" : ""
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* Section 4: Destination (Matches AddLeadSourceDrawer) */}
          <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
              Destination
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                <span>Contact Category</span>
                <InfoTooltip text="New leads from this form will be saved in this contact category." />
              </label>
              <BookingSelect
                label="Contact Category"
                roundedClassName="rounded-lg"
                value={source.destinationCategory}
                options={categoryOptions}
                onChange={(v) => {
                  updateLeadSource(source.id, { destinationCategory: v });
                  toast.success("Contact category updated");
                }}
              />
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                <span>Duplicate Handling</span>
                <InfoTooltip text="Rule applied when a lead matches an existing contact by phone or email." />
              </label>
              <BookingSelect
                label="Duplicate Handling"
                roundedClassName="rounded-lg"
                value={source.duplicateRule}
                options={[
                  { value: "update", label: "Update existing (default)" },
                  { value: "create", label: "Create new contact" },
                  { value: "skip", label: "Skip duplicate" },
                ]}
                onChange={(v) => {
                  updateLeadSource(source.id, {
                    duplicateRule: v as DuplicateRule,
                  });
                  toast.success("Duplicate handling updated");
                }}
              />
            </div>
          </div>

          {/* Section 5: Phone Formatting (Matches AddLeadSourceDrawer) */}
          <div className="border border-line rounded-lg bg-surface p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
              Phone Formatting
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                <span>Default Country Code</span>
                <InfoTooltip text="Applied when a lead submits a phone number without a country code." />
              </label>
              <BookingSelect
                label="Default Country Code"
                roundedClassName="rounded-lg"
                value={source.defaultCountryCode || "+1"}
                options={COUNTRY_CODE_OPTS}
                onChange={(v) => {
                  updateLeadSource(source.id, { defaultCountryCode: v });
                  toast.success("Default country code updated");
                }}
              />
            </div>
          </div>

          {/* Section 6: Field Mapping (Matches AddLeadSourceDrawer) */}
          <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
            <div>
              <div className="text-[13px] font-semibold text-fg">
                Map Questions · {source.formName}
              </div>
              <p className="m-0 text-[11px] text-fg-muted mt-0.5">
                Select a Contact field for each question or skip it.
              </p>
            </div>
            <div className="divide-y divide-line border border-line rounded-lg overflow-hidden">
              {source.mappings.map((m) => (
                <div
                  key={m.questionId}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_240px] gap-2.5 items-center p-3 bg-surface"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-fg truncate">
                      {m.questionLabel}
                    </div>
                    <div className="text-[11px] text-fg-muted font-mono truncate">
                      {m.questionKey}
                    </div>
                  </div>
                  <BookingSelect
                    label="Contact field"
                    roundedClassName="rounded-lg"
                    value={m.targetFieldKey}
                    options={contactFieldOptions}
                    searchable
                    onChange={(val) => {
                      updateLeadSource(source.id, {
                        mappings: source.mappings.map((item) =>
                          item.questionId === m.questionId
                            ? { ...item, targetFieldKey: val }
                            : item
                        ),
                      });
                      toast.success("Mapping updated");
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Remove Source */}
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                removeLeadSource(source.id);
                onClose();
                toast.success(
                  "Lead source removed (existing contacts kept)"
                );
              }}
              className="h-9 px-4 rounded-xl border border-danger-200 bg-danger-50/50 hover:bg-danger-50 text-danger-fg-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove source</span>
            </button>
          </div>
        </div>
      )}

      {/* ── LOGS TAB: 4 KPIs in single row (MetricCapsuleRow) + Leads TableComponent ── */}
      {tab === "logs" && (
        <div className="space-y-4 animate-in fade-in duration-150">
          <MetricCapsuleRow
            gridClassName="grid-cols-2 sm:grid-cols-4"
            items={[
              {
                id: "total-leads",
                label: "TOTAL LEADS",
                value: kpiStats.totalLeads,
                subLabel: "all time",
                icon: <Users className="w-3.5 h-3.5" />,
                className: "px-2.5 py-1.5 gap-1.5",
              },
              {
                id: "leads-7d",
                label: "7 DAYS",
                value: kpiStats.leads7d,
                subLabel: "recent",
                icon: <Activity className="w-3.5 h-3.5" />,
                valueColor: "#2563EB",
                className: "px-2.5 py-1.5 gap-1.5",
              },
              {
                id: "reached",
                label: "REACHED",
                value: kpiStats.reached,
                subLabel: "contacted",
                icon: <PhoneCall className="w-3.5 h-3.5" />,
                valueColor: "#15803D",
                className: "px-2.5 py-1.5 gap-1.5",
              },
              {
                id: "errors",
                label: "ERRORS",
                value: kpiStats.errors,
                subLabel: "skipped",
                icon: <AlertTriangle className="w-3.5 h-3.5" />,
                valueColor: kpiStats.errors > 0 ? "#B45309" : undefined,
                className: "px-2.5 py-1.5 gap-1.5",
              },
            ]}
          />

          <TableComponent<AdLeadEvent>
            data={sourceEvents}
            columns={logColumns}
            keyExtractor={(ev) => ev.id}
            defaultRowsPerPage={10}
            emptyState={{
              icon: Users,
              title: "No leads captured yet",
              description:
                "Leads coming from this source will appear here. Use 'Send test lead' or 'Simulate incoming lead' in the General tab to test.",
            }}
          />
        </div>
      )}
    </DrawerShell>
  );
}
