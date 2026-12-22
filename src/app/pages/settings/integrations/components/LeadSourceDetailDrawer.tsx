import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import BookingSelect, { type BookingSelectOption } from "../../../../components/appointments/booking/BookingSelect";
import { useFieldRegistry } from "../../../../context/FieldRegistryContext";
import { useContactCategories } from "../../../../../lib/contactCategoriesStore";
import { useCallAgentStore } from "../../../../../lib/callAgentStore";
import { useWhatsappTemplates } from "../../../../../lib/useWhatsappTemplates";
import {
  ingestSimulatedLead,
  reconnectMetaAccount,
  removeLeadSource,
  toggleLeadSourceActive,
  updateLeadSource,
  useAdLeadSources,
  type AdLeadSource,
  type DuplicateRule,
  type OutsideHoursAction,
} from "../../../../../lib/adLeadSourcesStore";

interface LeadSourceDetailDrawerProps {
  sourceId: string | null;
  onClose: () => void;
}

export default function LeadSourceDetailDrawer({ sourceId, onClose }: LeadSourceDetailDrawerProps) {
  const navigate = useNavigate();
  const { accounts, sources, events } = useAdLeadSources();
  const { getAllFields } = useFieldRegistry();
  const contactCategories = useContactCategories();
  const { rules: callAgents } = useCallAgentStore();
  const [waTemplates] = useWhatsappTemplates();

  const [tab, setTab] = useState<"overview" | "mapping" | "followup">("overview");

  const source: AdLeadSource | null = useMemo(
    () => (sourceId ? sources.find((s) => s.id === sourceId) || null : null),
    [sourceId, sources]
  );

  const account = useMemo(
    () => (source?.accountId ? accounts.find((a) => a.id === source.accountId) || null : null),
    [accounts, source?.accountId]
  );

  const sourceEvents = useMemo(
    () => (source ? events.filter((e) => e.sourceId === source.id) : []),
    [events, source]
  );

  const stats7d = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = sourceEvents.filter((e) => new Date(e.receivedAt).getTime() >= cutoff);
    return {
      leads7d: recent.filter((e) => e.status === "processed").length,
      reached: recent.filter((e) => e.reached).length,
      errors: recent.filter((e) => e.status === "failed" || e.status === "skipped").length,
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

  const agentOptions = useMemo<BookingSelectOption[]>(() => {
    const list = (callAgents || []).map((a: any) => ({
      value: a.agentName || a.name || a.id,
      label: a.agentName || a.name || a.id,
    }));
    if (list.length === 0) list.push({ value: "Inbound & Lead Qualifier AI", label: "Inbound & Lead Qualifier AI" });
    return list;
  }, [callAgents]);

  const templateOptions = useMemo<BookingSelectOption[]>(() => {
    const list = (waTemplates || []).map((t: any) => ({ value: t.id || t.name, label: t.name || t.title || "Approved Template" }));
    if (list.length === 0) list.push({ value: "tpl_welcome_lead", label: "Welcome Lead Callback Template" });
    return list;
  }, [waTemplates]);

  if (!source) return null;

  const platformLabel =
    source.platform === "facebook" ? "Facebook Lead Ads" : source.platform === "instagram" ? "Instagram Lead Ads" : "Google Ads";
  const sourceFilterValue =
    source.platform === "facebook" ? "Facebook" : source.platform === "instagram" ? "Instagram" : "Google Ads";

  return (
    <DrawerShell
      isOpen={Boolean(source)}
      onClose={onClose}
      title={source.formName}
      subtitle={`${platformLabel}${source.pageName ? ` · ${source.pageName}` : ""}${source.accountName ? ` · ${source.accountName}` : ""}`}
      width="max-w-2xl"
      zIndex={700}
      tabs={
        <div className="flex items-center gap-6 -mb-2.5">
          {([
            { id: "overview", label: "Overview" },
            { id: "mapping", label: "Mapping" },
            { id: "followup", label: "Follow-up" },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2.5 text-[13px] transition-colors relative cursor-pointer focus:outline-none ${
                tab === t.id ? "text-brand-fg font-semibold" : "text-fg-subtle hover:text-fg-secondary font-medium"
              }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {t.label}
              {tab === t.id && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
            </button>
          ))}
        </div>
      }
      bodyClassName="p-6 bg-surface-subtle space-y-5 overflow-y-auto"
    >
      {tab === "overview" && (
        <div className="space-y-4">
          {/* Lost Permission Banner */}
          {account?.status === "permission_lost" && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <strong>Meta permission lost:</strong> {account.permissionError || "Reconnect with Facebook to resume syncing."}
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

          {/* Status & Simulation Actions */}
          <div className="bg-surface border border-line rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                {source.active ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-success-50 text-success-fg-700-alt">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Active
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-muted text-fg-muted">
                    Paused
                  </span>
                )}
                <span className="text-xs text-fg-muted">Goes to: <strong className="text-fg">{source.destinationCategory}</strong></span>
              </div>

              <button
                type="button"
                onClick={() => {
                  toggleLeadSourceActive(source.id, !source.active);
                  toast.success(source.active ? "Source paused" : "Source activated");
                }}
                className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg-secondary cursor-pointer"
              >
                {source.active ? "Pause source" : "Activate source"}
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-line-subtle">
              <button
                type="button"
                onClick={() => {
                  const res = ingestSimulatedLead(source, { isTest: true });
                  toast.success(`Test lead "${res.contact?.name}" added to ${source.destinationCategory} (no follow-up triggered)`);
                }}
                className="h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5 text-fg-muted" />
                <span>Send test lead</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = ingestSimulatedLead(source, { isTest: false });
                  if (res.status === "skipped") {
                    toast.info(res.event.error || "Lead skipped");
                  } else {
                    toast.success(`Simulated incoming lead "${res.contact?.name}" (${res.status}) with simulated follow-up`);
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-brand hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Simulate incoming lead</span>
              </button>

              {source.platform !== "google" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const res = ingestSimulatedLead(source, { isTest: false, isImported: true });
                      toast.success(`Synced missed lead "${res.contact?.name}" (imported, no auto follow-up)`);
                    }}
                    className="h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-fg-muted" />
                    <span>Sync missed leads</span>
                  </button>

                  {account && (
                    <button
                      type="button"
                      onClick={() => {
                        reconnectMetaAccount(account.id);
                        toast.success(`Reconnected ${account.accountName}`);
                      }}
                      className="h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg-secondary cursor-pointer"
                    >
                      Reconnect
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/clients?source=${encodeURIComponent(sourceFilterValue)}`);
                }}
                className="h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-primary-fg-600 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>View leads in Contacts</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 7-day Stats */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Leads (7 days)", value: stats7d.leads7d },
              { label: "Reached", value: stats7d.reached },
              { label: "Sync errors / skipped", value: stats7d.errors },
            ].map((stat) => (
              <div key={stat.label} className="bg-surface border border-line rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-fg-muted">{stat.label}</div>
                <div className="text-xl font-bold text-fg mt-1 tabular-nums">{stat.value}</div>
              </div>
            ))}
          </div>

          {/* Ads using this form */}
          <div className="bg-surface border border-line rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">Ads using this form</div>
            {source.adsUsingForm.length === 0 ? (
              <p className="m-0 text-xs text-fg-muted">No ads recorded yet. Send a test lead or simulate an incoming lead.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {source.adsUsingForm.map((ad) => (
                  <span key={ad} className="px-2.5 py-1 rounded-lg bg-surface-subtle border border-line text-xs text-fg-soft font-medium">
                    {ad}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Recent Sync Log */}
          <div className="bg-surface border border-line rounded-2xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">Recent Sync Log</div>
            {sourceEvents.length === 0 ? (
              <p className="m-0 text-xs text-fg-muted">No sync events yet. Use &ldquo;Send test lead&rdquo; or &ldquo;Simulate incoming lead&rdquo; above.</p>
            ) : (
              <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
                {sourceEvents.slice(0, 10).map((ev) => (
                  <div key={ev.id} className="p-3 flex items-center justify-between gap-3 bg-surface text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-fg truncate">{ev.contactName}</span>
                        {ev.isTest && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-surface-muted text-fg-secondary">Test</span>
                        )}
                        {ev.isSimulated && !ev.isTest && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary-50 text-primary-fg-700">Simulated</span>
                        )}
                        {ev.isImported && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-surface-muted text-fg-muted">Imported</span>
                        )}
                      </div>
                      <div className="text-[11px] text-fg-muted truncate mt-0.5">
                        {ev.adName || ev.formName} · {new Date(ev.receivedAt).toLocaleString()}
                      </div>
                      {ev.error && <div className="text-[11px] text-amber-700 mt-0.5">{ev.error}</div>}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        ev.status === "processed"
                          ? "bg-success-50 text-success-fg-700-alt"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {ev.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Remove Source */}
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                removeLeadSource(source.id);
                onClose();
                toast.success("Lead source removed (existing contacts kept)");
              }}
              className="h-9 px-4 rounded-xl border border-danger-200 bg-danger-50/50 hover:bg-danger-50 text-danger-fg-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove source</span>
            </button>
          </div>
        </div>
      )}

      {tab === "mapping" && (
        <div className="bg-surface border border-line rounded-2xl p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">Field Mapping</div>
          <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
            {source.mappings.map((m) => (
              <div key={m.questionId} className="grid grid-cols-1 sm:grid-cols-[1fr_240px] gap-2.5 items-center p-3 bg-surface">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-fg truncate">{m.questionLabel}</div>
                  <div className="text-[11px] text-fg-muted font-mono truncate">{m.questionKey}</div>
                </div>
                <BookingSelect
                  label="Contact field"
                  value={m.targetFieldKey}
                  options={contactFieldOptions}
                  searchable
                  onChange={(val) => {
                    updateLeadSource(source.id, {
                      mappings: source.mappings.map((item) =>
                        item.questionId === m.questionId ? { ...item, targetFieldKey: val } : item
                      ),
                    });
                    toast.success("Mapping updated");
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "followup" && (
        <div className="bg-surface border border-line rounded-2xl p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-tertiary mb-1.5">
                Contact Category
              </label>
              <BookingSelect
                label="Category"
                value={source.destinationCategory}
                options={categoryOptions}
                onChange={(v) => {
                  updateLeadSource(source.id, { destinationCategory: v });
                  toast.success("Category updated");
                }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-tertiary mb-1.5">
                Duplicate Rule
              </label>
              <BookingSelect
                label="Duplicate rule"
                value={source.duplicateRule}
                options={[
                  { value: "update", label: "Update existing (default)" },
                  { value: "create", label: "Create new contact" },
                  { value: "skip", label: "Skip duplicate" },
                ]}
                onChange={(v) => {
                  updateLeadSource(source.id, { duplicateRule: v as DuplicateRule });
                  toast.success("Duplicate rule updated");
                }}
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-line-subtle">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-fg cursor-pointer">
              <span>AI Voice Call</span>
              <input
                type="checkbox"
                checked={source.followUp.voiceCallEnabled}
                onChange={(e) =>
                  updateLeadSource(source.id, { followUp: { ...source.followUp, voiceCallEnabled: e.target.checked } })
                }
              />
            </label>
            {source.followUp.voiceCallEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px] gap-2">
                <BookingSelect
                  label="AI Voice Agent"
                  value={source.followUp.voiceAgentId}
                  options={agentOptions}
                  onChange={(v) =>
                    updateLeadSource(source.id, { followUp: { ...source.followUp, voiceAgentId: v } })
                  }
                />
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={source.followUp.voiceDelayMinutes}
                  onChange={(e) =>
                    updateLeadSource(source.id, {
                      followUp: { ...source.followUp, voiceDelayMinutes: Math.max(0, Number(e.target.value) || 0) },
                    })
                  }
                  className="h-[38px] px-3 rounded-xl border border-line bg-surface text-xs text-fg"
                />
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-line-subtle">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-fg cursor-pointer">
              <span>WhatsApp template if call is missed</span>
              <input
                type="checkbox"
                checked={source.followUp.whatsappEnabled}
                onChange={(e) =>
                  updateLeadSource(source.id, { followUp: { ...source.followUp, whatsappEnabled: e.target.checked } })
                }
              />
            </label>
            {source.followUp.whatsappEnabled && (
              <BookingSelect
                label="Template"
                value={source.followUp.whatsappTemplateId}
                options={templateOptions}
                onChange={(v) =>
                  updateLeadSource(source.id, { followUp: { ...source.followUp, whatsappTemplateId: v } })
                }
              />
            )}
          </div>

          <label className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle text-xs font-semibold text-fg cursor-pointer">
            <span>Send SMS follow-up</span>
            <input
              type="checkbox"
              checked={source.followUp.smsEnabled}
              onChange={(e) =>
                updateLeadSource(source.id, { followUp: { ...source.followUp, smsEnabled: e.target.checked } })
              }
            />
          </label>

          <label className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle text-xs font-semibold text-fg cursor-pointer">
            <span>Create task if not reached after 3 tries</span>
            <input
              type="checkbox"
              checked={source.followUp.taskOnNoReachAfter3Tries}
              onChange={(e) =>
                updateLeadSource(source.id, {
                  followUp: { ...source.followUp, taskOnNoReachAfter3Tries: e.target.checked },
                })
              }
            />
          </label>

          <div className="space-y-2 pt-2 border-t border-line-subtle">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-fg cursor-pointer">
              <span>Calling hours (lead&apos;s time zone)</span>
              <input
                type="checkbox"
                checked={source.followUp.callingHoursEnabled}
                onChange={(e) =>
                  updateLeadSource(source.id, {
                    followUp: { ...source.followUp, callingHoursEnabled: e.target.checked },
                  })
                }
              />
            </label>
            {source.followUp.callingHoursEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="time"
                  value={source.followUp.callingHoursStart}
                  onChange={(e) =>
                    updateLeadSource(source.id, {
                      followUp: { ...source.followUp, callingHoursStart: e.target.value },
                    })
                  }
                  className="h-[38px] px-3 rounded-xl border border-line bg-surface text-xs text-fg"
                />
                <input
                  type="time"
                  value={source.followUp.callingHoursEnd}
                  onChange={(e) =>
                    updateLeadSource(source.id, {
                      followUp: { ...source.followUp, callingHoursEnd: e.target.value },
                    })
                  }
                  className="h-[38px] px-3 rounded-xl border border-line bg-surface text-xs text-fg"
                />
                <BookingSelect
                  label="Outside hours"
                  value={source.followUp.outsideHoursAction}
                  options={[
                    { value: "queue_next_window", label: "Queue for next window" },
                    { value: "send_whatsapp_only", label: "Send WhatsApp only" },
                    { value: "skip_call", label: "Skip call" },
                  ]}
                  onChange={(v) =>
                    updateLeadSource(source.id, {
                      followUp: { ...source.followUp, outsideHoursAction: v as OutsideHoursAction },
                    })
                  }
                />
              </div>
            )}
          </div>

          <label className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle text-xs font-semibold text-fg cursor-pointer">
            <span>Contact only consented leads</span>
            <input
              type="checkbox"
              checked={source.followUp.contactOnlyConsented}
              onChange={(e) =>
                updateLeadSource(source.id, {
                  followUp: { ...source.followUp, contactOnlyConsented: e.target.checked },
                })
              }
            />
          </label>
        </div>
      )}
    </DrawerShell>
  );
}
