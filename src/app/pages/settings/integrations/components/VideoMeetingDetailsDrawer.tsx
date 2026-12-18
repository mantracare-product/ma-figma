import React, { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, ExternalLink, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import { useAuth } from "../../../../context/AuthContext";
import {
  getDefaultAccount,
  getMonthlyUsage,
  getProviderSettings,
  getVideoProvider,
  isVideoAdmin,
  removeAllAccounts,
  saveProviderSettings,
  setDefaultAccount,
  useVideoMeetings,
  type VideoProviderSettings,
} from "../../../../../lib/videoMeetingsStore";
import IntegrationLogo from "./IntegrationLogo";

interface Props {
  isOpen: boolean;
  providerId: string | null;
  onClose: () => void;
  onBackToCategory?: () => void;
  onOpenConfig: (providerId: string) => void;
}

type Tab = "overview" | "admin" | "billing";
const ROLE_OPTIONS = ["SystemAdmin", "Admin", "Manager", "Agent", "Reception", "Specialist"];
const EXPIRY_OPTIONS = [7, 14, 30, 90, 365];

function Toggle({ label, checked, disabled, onChange, hint }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className={`flex items-start justify-between gap-4 py-2.5 ${disabled ? "opacity-70" : "cursor-pointer"}`}>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-fg-soft-alt">{label}</span>
        {hint && <span className="block text-[11px] text-fg-muted-alt2 mt-0.5">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 accent-[var(--color-brand,#1456f0)] shrink-0"
        aria-label={label}
      />
    </label>
  );
}

export default function VideoMeetingDetailsDrawer({ isOpen, providerId, onClose, onBackToCategory, onOpenConfig }: Props) {
  const { role } = useAuth();
  const canEdit = isVideoAdmin(role);
  const provider = providerId ? getVideoProvider(providerId) : undefined;
  const { accountsFor } = useVideoMeetings();
  const accounts = providerId ? accountsFor(providerId) : [];
  const connectedAccounts = accounts.filter((a) => a.status === "connected");
  const connected = connectedAccounts.length > 0;

  const [tab, setTab] = useState<Tab>("overview");
  const [settings, setSettings] = useState<VideoProviderSettings | null>(null);
  const [dirty, setDirty] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  useEffect(() => {
    if (!isOpen || !providerId) return;
    setTab("overview");
    setSettings(getProviderSettings(providerId));
    setDirty(false);
    setConfirmDisconnect(false);
  }, [isOpen, providerId]);

  if (!provider || !settings) return null;

  const patch = (p: Partial<VideoProviderSettings>) => {
    setSettings((s) => (s ? { ...s, ...p } : s));
    setDirty(true);
  };
  const toggleRole = (r: string) =>
    patch({
      usableByRoles: settings.usableByRoles.includes(r)
        ? settings.usableByRoles.filter((x) => x !== r)
        : [...settings.usableByRoles, r],
    });

  const usage = getMonthlyUsage(provider.id);
  const limit = provider.billing.monthlyLimit;
  const pct = limit > 0 ? Math.min(100, Math.round((usage / limit) * 100)) : 0;
  const defaultAcc = getDefaultAccount(provider.id);

  const header = (
    <div className="shrink-0">
      <div className="bg-surface border-b border-line px-6 py-4 pr-14 flex items-start gap-3.5">
        <IntegrationLogo id={provider.id} name={provider.name} size="md" className="mt-0.5" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-semibold text-fg-soft-alt truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
              {provider.name}
            </h2>
            {provider.rating && <span className="text-xs font-semibold text-fg-soft-alt tabular-nums">★ {provider.rating}</span>}
          </div>
          <p className="m-0 text-xs text-fg-tertiary-alt2 leading-[1.45]">{provider.description}</p>
          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${connected ? "bg-success-50 text-success-fg-700-alt" : "bg-surface-muted text-fg-muted-alt2"}`}>
              {connected ? "Connected" : "Not connected"}
            </span>
            {accounts.length > 0 && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-muted text-fg-tertiary-alt2">
                {accounts.length} account{accounts.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const tabs = (
    <div role="tablist" aria-label="Integration details" className="flex gap-1">
      {(["overview", "admin", "billing"] as Tab[]).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          id={`vm-tab-${t}`}
          aria-selected={tab === t}
          aria-controls={`vm-panel-${t}`}
          onClick={() => setTab(t)}
          className={`h-8 px-3.5 rounded-lg text-xs font-semibold capitalize cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            tab === t ? "bg-emphasis-soft-alt3 text-fg-on-emphasis" : "text-fg-tertiary-alt2 hover:bg-surface-muted"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );

  const footer = (
    <div className="w-full flex items-center justify-between gap-2 flex-wrap">
      <div>
        {connected && canEdit && !confirmDisconnect && (
          <button
            type="button"
            onClick={() => setConfirmDisconnect(true)}
            className="h-9 px-4 rounded-xl border border-danger-200 bg-surface text-danger-fg-700 hover:bg-danger-50 text-xs font-semibold cursor-pointer"
          >
            Disconnect
          </button>
        )}
        {confirmDisconnect && (
          <div className="flex items-center gap-2" role="alertdialog" aria-label="Confirm disconnect">
            <span className="text-xs text-danger-fg-700">Remove all {accounts.length} accounts?</span>
            <button
              type="button"
              onClick={() => {
                removeAllAccounts(provider.id);
                setConfirmDisconnect(false);
                toast.success(`${provider.name} disconnected`);
              }}
              className="h-8 px-3 rounded-lg bg-danger-600 text-fg-on-emphasis text-xs font-semibold cursor-pointer"
            >
              Disconnect
            </button>
            <button type="button" onClick={() => setConfirmDisconnect(false)} className="h-8 px-3 rounded-lg border border-line text-xs font-semibold cursor-pointer">
              Cancel
            </button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        {dirty && canEdit && (
          <button
            type="button"
            onClick={() => {
              saveProviderSettings(provider.id, settings);
              setDirty(false);
              toast.success("Settings saved");
            }}
            className="h-9 px-4 rounded-xl border border-brand text-brand-fg bg-surface text-xs font-semibold cursor-pointer hover:bg-primary-50"
          >
            Save settings
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenConfig(provider.id)}
          className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {connected ? "Manage accounts" : "Connect"}
        </button>
      </div>
    </div>
  );

  const card = "bg-surface rounded-2xl border border-line p-5 shadow-xs space-y-3";
  const h3 = "m-0 text-xs font-bold uppercase tracking-wider text-fg-soft-alt";

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={provider.name}
      width="max-w-[540px]"
      zIndex={10050}
      customHeader={header}
      tabs={tabs}
      outsideLeftActions={
        onBackToCategory ? (
          <button
            type="button"
            onClick={onBackToCategory}
            title="Back to category"
            aria-label="Back to category"
            className="w-10 h-10 rounded-l-full bg-surface hover:bg-surface-subtle text-brand-fg border border-r-0 border-line shadow-lg flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : undefined
      }
      bodyClassName="p-5 space-y-5 bg-surface-subtle/50"
      footer={footer}
    >
      {tab === "overview" && (
        <div role="tabpanel" id="vm-panel-overview" aria-labelledby="vm-tab-overview" className="space-y-5">
          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>What it does in Mantra Assist</h3>
            <p className="m-0 text-xs text-fg-muted-alt2 leading-relaxed">
              Online appointments get a {provider.name} meeting link created automatically. The link is shown to your team, included in reminders, and available to
              clients in the portal. Connect more than one account if different team members host from different accounts.
            </p>
          </section>
          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Supported features</h3>
            <ul className="m-0 p-0 list-none space-y-2.5">
              {provider.features.map((f) => (
                <li key={f.title} className="flex items-start gap-2.5 text-xs text-fg-soft-alt">
                  <CheckCircle2 className="w-4 h-4 text-success-fg-700-alt shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-medium leading-snug">{f.title}</div>
                    <div className="text-[11px] text-fg-muted-alt2 leading-relaxed">{f.description}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {tab === "admin" && (
        <div role="tabpanel" id="vm-panel-admin" aria-labelledby="vm-tab-admin" className="space-y-5">
          {!canEdit && (
            <div className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-fg-tertiary-alt2 flex items-center gap-2" role="status">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Read-only. Only admins can change these settings.
            </div>
          )}
          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Who can connect accounts</h3>
            <p className="m-0 text-xs text-fg-muted-alt2">{settings.adminRoles.join(", ")} can connect, disconnect and change these settings.</p>
          </section>

          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Roles that can book with this channel</h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Roles that can use this channel">
              {ROLE_OPTIONS.map((r) => {
                const on = settings.usableByRoles.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={on}
                    disabled={!canEdit}
                    onClick={() => toggleRole(r)}
                    className={`h-7 px-3 rounded-full text-[11px] font-semibold border cursor-pointer disabled:cursor-not-allowed ${
                      on ? "bg-primary-50 border-brand text-primary-fg-700-alt" : "bg-surface border-line text-fg-tertiary-alt2"
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </section>

          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Default account</h3>
            {connectedAccounts.length === 0 ? (
              <p className="m-0 text-xs text-fg-muted-alt2">Connect an account to choose a default.</p>
            ) : (
              <select
                aria-label="Default account"
                value={defaultAcc?.id ?? ""}
                disabled={!canEdit}
                onChange={(e) => {
                  setDefaultAccount(e.target.value);
                  toast.success("Default account updated");
                }}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs outline-none focus:border-brand disabled:opacity-70"
              >
                {connectedAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName} ({a.email})
                  </option>
                ))}
              </select>
            )}
          </section>

          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Default meeting settings</h3>
            <div className="divide-y divide-line">
              <Toggle label="Waiting room" hint="Clients wait until the host admits them" checked={settings.waitingRoom} disabled={!canEdit} onChange={(v) => patch({ waitingRoom: v })} />
              <Toggle label="Auto-record" hint="Start recording when the session begins" checked={settings.autoRecord} disabled={!canEdit} onChange={(v) => patch({ autoRecord: v })} />
              <Toggle label="Join before host" checked={settings.joinBeforeHost} disabled={!canEdit} onChange={(v) => patch({ joinBeforeHost: v })} />
              <label className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-xs font-semibold text-fg-soft-alt">Link expiry</span>
                <select
                  aria-label="Link expiry"
                  value={settings.linkExpiryDays}
                  disabled={!canEdit}
                  onChange={(e) => patch({ linkExpiryDays: Number(e.target.value) })}
                  className="h-8 px-2.5 rounded-lg border border-line bg-surface text-xs outline-none focus:border-brand disabled:opacity-70"
                >
                  {EXPIRY_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} days after the session
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className={card}>
            <h3 className={`${h3} flex items-center gap-1.5`} style={{ fontFamily: "Outfit, sans-serif" }}>
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Data and permission scopes
            </h3>
            <ul className="m-0 p-0 list-none space-y-2">
              {provider.scopes.map((s) => (
                <li key={s.scope} className="text-xs">
                  <code className="text-[11px] bg-surface-muted px-1.5 py-0.5 rounded">{s.scope}</code>
                  <span className="text-fg-muted-alt2"> {s.reason}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {tab === "billing" && (
        <div role="tabpanel" id="vm-panel-billing" aria-labelledby="vm-tab-billing" className="space-y-5">
          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Provider plan required</h3>
            <div className="text-sm font-semibold text-fg-soft-alt">{provider.billing.plan}</div>
            <p className="m-0 text-xs text-fg-muted-alt2 leading-relaxed">{provider.billing.requirement}</p>
            {provider.billing.pricingUrl && (
              <a
                href={provider.billing.pricingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-fg hover:underline"
              >
                View {provider.name} pricing <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </section>
          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Billing in Mantra Assist</h3>
            <p className="m-0 text-xs text-fg-muted-alt2 leading-relaxed">
              {provider.billing.billedByMantra
                ? "Usage is billed on your Mantra Assist invoice."
                : "This integration is included with your Mantra Assist plan. Usage is not billed by Mantra Assist."}{" "}
              {provider.billing.notes}
            </p>
          </section>
          <section className={card}>
            <h3 className={h3} style={{ fontFamily: "Outfit, sans-serif" }}>Usage this month</h3>
            {limit > 0 ? (
              <>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-semibold text-fg-soft-alt tabular-nums">{usage} meetings created</span>
                  <span className="text-fg-muted-alt2 tabular-nums">of {limit} suggested limit</span>
                </div>
                <div className="h-2 rounded-full bg-surface-muted overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Monthly meeting usage">
                  <div className={`h-full ${pct > 85 ? "bg-warning-500" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                </div>
              </>
            ) : (
              <p className="m-0 text-xs text-fg-muted-alt2">Links are not created through an API, so usage is not tracked.</p>
            )}
          </section>
        </div>
      )}
    </DrawerShell>
  );
}
