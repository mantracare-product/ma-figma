import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Pencil, Plug, Plus, RefreshCw, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import IntegrationLogo from "../../pages/settings/integrations/components/IntegrationLogo";
import { useAuth } from "../../context/AuthContext";
import { fmtDateTime } from "../../../lib/dateFmt";
import {
  connectAccount,
  getVideoProvider,
  isVideoAdmin,
  reconnectAccount,
  removeAccount,
  renameAccount,
  setDefaultAccount,
  testConnection,
  useVideoMeetings,
  type VideoAccount,
} from "../../../lib/videoMeetingsStore";

interface Props {
  isOpen: boolean;
  providerId: string | null;
  onClose: () => void;
  /** Fired after a new account is connected (appointment drawer selects it). */
  onAccountAdded?: (account: VideoAccount) => void;
  /** Open straight into the add-account form (used by the stacked "Add account" CTA). */
  startAdding?: boolean;
  zIndex?: number;
}

const STATUS_STYLE: Record<VideoAccount["status"], string> = {
  connected: "bg-success-50 text-success-fg-700-alt",
  expired: "bg-warning-50 text-warning-fg-700",
  error: "bg-danger-50 text-danger-fg-700",
};
const STATUS_LABEL: Record<VideoAccount["status"], string> = {
  connected: "Connected",
  expired: "Expired",
  error: "Error",
};

export default function VideoMeetingConfigDrawer({
  isOpen,
  providerId,
  onClose,
  onAccountAdded,
  startAdding = false,
  zIndex = 10060,
}: Props) {
  const { role } = useAuth();
  const canManage = isVideoAdmin(role);
  const provider = providerId ? getVideoProvider(providerId) : undefined;
  const { accountsFor } = useVideoMeetings();
  const accounts = providerId ? accountsFor(providerId) : [];

  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<{ displayName: string; email: string; fields: Record<string, string> }>({
    displayName: "",
    email: "",
    fields: {},
  });
  const [phase, setPhase] = useState<"idle" | "authorizing" | "success">("idle");
  const [formError, setFormError] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAdding(startAdding && canManage);
    setPhase("idle");
    setFormError("");
    setForm({ displayName: "", email: "", fields: {} });
    setRenamingId(null);
    setConfirmRemoveId(null);
  }, [isOpen, providerId, startAdding, canManage]);

  const isLink = provider?.auth === "link";
  const requiredFieldsFilled = useMemo(
    () => !provider || provider.accountFields.every((f) => !f.required || form.fields[f.key]?.trim()),
    [provider, form.fields]
  );

  if (!provider) return null;

  const submitAdd = async () => {
    setFormError("");
    setPhase("authorizing");
    try {
      const acc = await connectAccount(provider.id, {
        displayName: form.displayName,
        email: form.email.trim(),
        fields: form.fields,
      });
      setPhase("success");
      toast.success(`${provider.name} account connected`);
      setTimeout(() => {
        onAccountAdded?.(acc);
        setAdding(false);
        setPhase("idle");
        setForm({ displayName: "", email: "", fields: {} });
      }, 700);
    } catch (e: any) {
      setPhase("idle");
      setFormError(e?.message || "Could not connect this account. Try again.");
    }
  };

  const runTest = async (acc: VideoAccount) => {
    setBusyId(acc.id);
    const res = await testConnection(acc.id);
    setBusyId(null);
    if (res.ok) toast.success(`${acc.displayName}: ${res.message}`);
    else toast.error(`${acc.displayName}: ${res.message}`);
  };

  const runReconnect = async (acc: VideoAccount) => {
    setBusyId(acc.id);
    await reconnectAccount(acc.id);
    setBusyId(null);
    toast.success(`${acc.displayName} reconnected`);
  };

  const header = (
    <div className="shrink-0 bg-surface border-b border-line px-6 py-4 pr-14 flex items-center gap-3.5">
      <IntegrationLogo id={provider.id} name={provider.name} size="md" />
      <div className="min-w-0 flex-1">
        <h2 className="m-0 text-lg font-semibold text-fg-soft-alt truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
          {provider.name} accounts
        </h2>
        <p className="m-0 mt-0.5 text-xs text-fg-tertiary-alt2">
          {accounts.length === 0
            ? "No accounts connected yet"
            : `${accounts.length} account${accounts.length === 1 ? "" : "s"} · ${accounts.filter((a) => a.status === "connected").length} connected`}
        </p>
      </div>
    </div>
  );

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={`${provider.name} accounts`}
      width="max-w-[540px]"
      zIndex={zIndex}
      customHeader={header}
      bodyClassName="p-5 space-y-4 bg-surface-subtle/50"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <span className="text-[11px] text-fg-muted-alt2">
            {canManage ? "Changes apply immediately to new bookings." : "Only admins can change accounts."}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl border border-line-strong bg-surface text-fg-soft-alt text-xs font-semibold cursor-pointer hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Done
          </button>
        </div>
      }
    >
      {!canManage && (
        <div className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-fg-tertiary-alt2" role="status">
          You can view connected accounts. Ask an admin to add, change or remove them.
        </div>
      )}

      {/* Accounts list */}
      {accounts.length === 0 && !adding ? (
        <div className="border-[1.5px] border-dashed border-line-strong rounded-xl p-8 text-center bg-surface flex flex-col items-center gap-2">
          <Plug className="w-6 h-6 text-fg-muted-alt2" aria-hidden="true" />
          <span className="text-sm font-semibold text-fg-soft-alt">No {provider.name} accounts yet</span>
          <span className="text-xs text-fg-muted-alt2 max-w-xs">
            Connect an account so online appointments can create {provider.name} links automatically.
          </span>
          {canManage && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-1 h-9 px-4 rounded-xl bg-emphasis-soft-alt3 hover:brightness-110 text-fg-on-emphasis text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Add account
            </button>
          )}
        </div>
      ) : (
        <ul className="m-0 p-0 list-none space-y-3" aria-label={`${provider.name} accounts`}>
          {accounts.map((acc) => (
            <li key={acc.id} className="bg-surface border border-line rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {renamingId === acc.id ? (
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameAccount(acc.id, renameValue);
                        setRenamingId(null);
                      }}
                    >
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        aria-label="Account name"
                        className="h-8 flex-1 min-w-0 px-2.5 rounded-lg border border-line text-xs outline-none focus:border-brand"
                      />
                      <button type="submit" className="h-8 px-3 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        aria-label="Cancel rename"
                        className="h-8 w-8 rounded-lg border border-line flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-fg-soft-alt truncate">{acc.displayName}</span>
                      {acc.isDefault && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary-50 text-primary-fg-700-alt">
                          <Star className="w-2.5 h-2.5" aria-hidden="true" /> Default
                        </span>
                      )}
                    </div>
                  )}
                  <div className="text-xs text-fg-tertiary-alt2 truncate mt-0.5">
                    {acc.email || "No email"}
                    {acc.workspace ? ` · ${acc.workspace}` : ""}
                  </div>
                </div>
                <span className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${STATUS_STYLE[acc.status]}`}>
                  {STATUS_LABEL[acc.status]}
                </span>
              </div>

              <div className="text-[11px] text-fg-muted-alt2">Last synced {fmtDateTime(acc.lastSyncedAt)}</div>

              {acc.status === "expired" && (
                <div className="flex items-center gap-2 rounded-lg bg-warning-50 text-warning-fg-900 text-xs px-3 py-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Authorization expired. Reconnect to keep creating links with this account.
                </div>
              )}

              {confirmRemoveId === acc.id ? (
                <div className="rounded-lg border border-danger-200 bg-danger-50 p-3 space-y-2" role="alertdialog" aria-label="Confirm remove account">
                  <p className="m-0 text-xs text-danger-fg-700">
                    Remove <strong>{acc.displayName}</strong>? Existing meeting links keep working, but new bookings can no longer use this account.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        removeAccount(acc.id);
                        setConfirmRemoveId(null);
                        toast.success("Account removed");
                      }}
                      className="h-8 px-3 rounded-lg bg-danger-600 text-fg-on-emphasis text-xs font-semibold cursor-pointer"
                    >
                      Remove account
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(null)}
                      className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => runTest(acc)}
                    disabled={busyId === acc.id}
                    className="h-8 px-3 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-fg-soft-alt hover:bg-surface-subtle cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                  >
                    {busyId === acc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    Test connection
                  </button>
                  {canManage && acc.status !== "connected" && (
                    <button
                      type="button"
                      onClick={() => runReconnect(acc)}
                      disabled={busyId === acc.id}
                      className="h-8 px-3 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Reconnect
                    </button>
                  )}
                  {canManage && !acc.isDefault && acc.status === "connected" && (
                    <button
                      type="button"
                      onClick={() => {
                        setDefaultAccount(acc.id);
                        toast.success(`${acc.displayName} is now the default`);
                      }}
                      className="h-8 px-3 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-fg-soft-alt hover:bg-surface-subtle cursor-pointer"
                    >
                      Set default
                    </button>
                  )}
                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(acc.id);
                          setRenameValue(acc.displayName);
                        }}
                        className="h-8 px-3 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-fg-soft-alt hover:bg-surface-subtle cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(acc.id)}
                        className="h-8 px-3 rounded-lg border border-danger-200 bg-surface text-xs font-semibold text-danger-fg-700 hover:bg-danger-50 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Add account */}
      {adding && canManage && (
        <form
          className="bg-surface border border-brand/40 rounded-xl p-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (phase === "idle") void submitAdd();
          }}
          aria-label={`Add ${provider.name} account`}
        >
          <h3 className="m-0 text-xs font-bold uppercase tracking-wider text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
            Add {provider.name} account
          </h3>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-fg-soft-alt">Display name (optional)</span>
            <input
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
              placeholder={`e.g. ${provider.name} (Dr. Rao)`}
              className="w-full h-9 px-3 rounded-lg border border-line text-xs outline-none focus:border-brand"
            />
          </label>

          {!isLink && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-fg-soft-alt">Account email *</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="you@yourcompany.com"
                className="w-full h-9 px-3 rounded-lg border border-line text-xs outline-none focus:border-brand"
                aria-required="true"
              />
            </label>
          )}

          {provider.accountFields.map((field) => (
            <label key={field.key} className="block space-y-1">
              <span className="text-xs font-semibold text-fg-soft-alt">
                {field.label}
                {field.required ? " *" : ""}
              </span>
              <input
                value={form.fields[field.key] ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, fields: { ...f.fields, [field.key]: e.target.value } }))}
                placeholder={field.placeholder}
                className="w-full h-9 px-3 rounded-lg border border-line text-xs outline-none focus:border-brand"
              />
              {field.help && <span className="block text-[11px] text-fg-muted-alt2">{field.help}</span>}
            </label>
          ))}

          {formError && (
            <div className="text-xs text-danger-fg-700 bg-danger-50 rounded-lg px-3 py-2" role="alert">
              {formError}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={phase !== "idle" || (!isLink && !form.email.trim()) || !requiredFieldsFilled}
              className="h-9 px-4 rounded-xl bg-emphasis-soft-alt3 hover:brightness-110 text-fg-on-emphasis text-xs font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {phase === "authorizing" && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              {phase === "success" && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              {phase === "authorizing"
                ? `Authorizing with ${provider.name}...`
                : phase === "success"
                  ? "Connected"
                  : isLink
                    ? "Save link"
                    : `Authorize with ${provider.name}`}
            </button>
            <button
              type="button"
              disabled={phase === "authorizing"}
              onClick={() => {
                setAdding(false);
                setFormError("");
              }}
              className="h-9 px-4 rounded-xl border border-line bg-surface text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {canManage && !adding && accounts.length > 0 && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="w-full h-10 rounded-xl border-[1.5px] border-dashed border-line-strong bg-surface text-xs font-semibold text-fg-soft-alt hover:bg-surface-subtle cursor-pointer inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> Add account
        </button>
      )}
    </DrawerShell>
  );
}
