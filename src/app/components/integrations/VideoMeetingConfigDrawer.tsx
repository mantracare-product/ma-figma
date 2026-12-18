import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Loader2, MoreHorizontal, Pencil, Plus, RefreshCw, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Drawer } from "../ui/drawer";
import { HowItWorksButton } from "../help/HowItWorksModal";
import { useAuth } from "../../context/AuthContext";
import { fmtDateTime } from "../../../lib/dateFmt";
import {
  connectAccount,
  getVideoProvider,
  isVideoAdmin,
  reconnectAccount,
  removeAccount,
  removeAllAccounts,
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
  /** Opens the shared integration details drawer ("How Zoom Works"). Hidden when not provided. */
  onHowItWorks?: (providerId: string) => void;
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
  zIndex = 9999,
  onHowItWorks,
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
  const [menuId, setMenuId] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setAdding(startAdding && canManage);
    setPhase("idle");
    setFormError("");
    setForm({ displayName: "", email: "", fields: {} });
    setRenamingId(null);
    setConfirmRemoveId(null);
    setMenuId(null);
    setConfirmDisconnect(false);
  }, [isOpen, providerId, startAdding, canManage]);

  // Stacked on top of other drawers: Esc must close only this one.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isOpen, onClose]);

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

  const inputCls = "w-full h-9 px-3 bg-surface border border-line rounded-xl text-xs text-fg outline-none focus:border-brand";
  const menuItem = "w-full text-left px-3 py-2 text-xs font-medium text-fg-soft-alt hover:bg-surface-subtle cursor-pointer flex items-center gap-2";

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      zIndex={zIndex}
      title={`Configure ${provider.name}`}
      headerRight={onHowItWorks ? <HowItWorksButton label={`How ${provider.name} Works`} onClick={() => onHowItWorks(provider.id)} /> : undefined}
    >
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-fg">Accounts</h3>
          <p className="text-xs text-fg-muted mt-0.5">Add one or more {provider.name} accounts</p>
        </div>

        {!canManage && (
          <div className="rounded-xl border border-line bg-surface-subtle px-4 py-3 text-xs text-fg-muted" role="status">
            You can view connected accounts. Ask an admin to add, change or remove them.
          </div>
        )}

        {/* + Add account (same collapsible row as "+ Add SIP") */}
        {canManage && (
          <div className="border border-line rounded-xl bg-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              aria-expanded={adding}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-surface-subtle/70 hover:bg-surface-muted/70 transition-colors cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-fg">
                <Plus className="w-3.5 h-3.5 text-brand-fg" />
                Add account
              </span>
              <ChevronDown className={`w-4 h-4 text-fg-muted transition-transform duration-150 ${adding ? "rotate-180" : ""}`} />
            </button>

            {adding && (
              <form
                className="p-4 border-t border-line space-y-3"
                aria-label={`Add ${provider.name} account`}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (phase === "idle") void submitAdd();
                }}
              >
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">Display name (optional)</label>
                  <input value={form.displayName} onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))} placeholder={`e.g. ${provider.name} (Dr. Rao)`} className={inputCls} />
                </div>
                {!isLink && (
                  <div>
                    <label className="block text-xs font-medium text-fg-secondary mb-1">Account email *</label>
                    <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="you@yourcompany.com" className={inputCls} aria-required="true" />
                  </div>
                )}
                {provider.accountFields.map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-medium text-fg-secondary mb-1">{field.label}{field.required ? " *" : ""}</label>
                    <input value={form.fields[field.key] ?? ""} onChange={(e) => setForm((f) => ({ ...f, fields: { ...f.fields, [field.key]: e.target.value } }))} placeholder={field.placeholder} className={inputCls} />
                    {field.help && <span className="block mt-1 text-[11px] text-fg-muted">{field.help}</span>}
                  </div>
                ))}
                {formError && <div className="text-xs text-danger-fg-700 bg-danger-50 rounded-lg px-3 py-2" role="alert">{formError}</div>}
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={phase !== "idle" || (!isLink && !form.email.trim()) || !requiredFieldsFilled}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {phase === "authorizing" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : phase === "success" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {phase === "authorizing" ? `Authorizing with ${provider.name}...` : phase === "success" ? "Connected" : isLink ? "Save link" : `Authorize with ${provider.name}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Connected accounts */}
        {accounts.length === 0 ? (
          <p className="m-0 text-xs text-fg-muted text-center py-6 border border-dashed border-line rounded-xl">No {provider.name} accounts connected yet.</p>
        ) : (
          <div className="space-y-2">
            {accounts.map((acc) => (
              <div key={acc.id} className="rounded-xl border border-line bg-surface">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    {renamingId === acc.id ? (
                      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); renameAccount(acc.id, renameValue); setRenamingId(null); }}>
                        <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} aria-label="Account name" className="h-8 flex-1 min-w-0 px-2.5 rounded-lg border border-line text-xs outline-none focus:border-brand" />
                        <button type="submit" className="h-8 px-3 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer">Save</button>
                        <button type="button" onClick={() => setRenamingId(null)} aria-label="Cancel rename" className="h-8 w-8 rounded-lg border border-line flex items-center justify-center cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-fg truncate">{acc.displayName}</span>
                          {acc.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary-50 text-primary-fg-700-alt"><Star className="w-2.5 h-2.5" aria-hidden="true" /> Default</span>
                          )}
                        </div>
                        <div className="text-[11px] text-fg-muted mt-0.5 truncate">{acc.email || "No email"}{acc.workspace ? ` · ${acc.workspace}` : ""}</div>
                      </>
                    )}
                  </div>
                  <span className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${STATUS_STYLE[acc.status]}`}>{STATUS_LABEL[acc.status]}</span>
                  <div className="relative shrink-0">
                    <button type="button" onClick={() => setMenuId(menuId === acc.id ? null : acc.id)} aria-haspopup="menu" aria-expanded={menuId === acc.id} aria-label={`Actions for ${acc.displayName}`} className="w-8 h-8 rounded-lg hover:bg-surface-muted flex items-center justify-center text-fg-muted cursor-pointer">
                      {busyId === acc.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreHorizontal className="w-4 h-4" />}
                    </button>
                    {menuId === acc.id && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setMenuId(null)} />
                        <div role="menu" className="absolute right-0 top-full mt-1 z-50 w-44 rounded-xl border border-line bg-surface shadow-xl py-1">
                          <button role="menuitem" type="button" className={menuItem} onClick={() => { setMenuId(null); void runTest(acc); }}><CheckCircle2 className="w-3.5 h-3.5" />Test connection</button>
                          {canManage && !acc.isDefault && acc.status === "connected" && (
                            <button role="menuitem" type="button" className={menuItem} onClick={() => { setMenuId(null); setDefaultAccount(acc.id); toast.success(`${acc.displayName} is now the default`); }}><Star className="w-3.5 h-3.5" />Set as default</button>
                          )}
                          {canManage && <button role="menuitem" type="button" className={menuItem} onClick={() => { setMenuId(null); setRenamingId(acc.id); setRenameValue(acc.displayName); }}><Pencil className="w-3.5 h-3.5" />Rename</button>}
                          {canManage && acc.status !== "connected" && <button role="menuitem" type="button" className={menuItem} onClick={() => { setMenuId(null); void runReconnect(acc); }}><RefreshCw className="w-3.5 h-3.5" />Reconnect</button>}
                          {canManage && <button role="menuitem" type="button" className={`${menuItem} text-danger-fg-700`} onClick={() => { setMenuId(null); setConfirmRemoveId(acc.id); }}><Trash2 className="w-3.5 h-3.5" />Remove</button>}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {acc.status === "expired" && (
                  <div className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-warning-50 text-warning-fg-900 text-xs px-3 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Authorization expired. Reconnect to keep creating links.
                  </div>
                )}
                {confirmRemoveId === acc.id && (
                  <div className="mx-4 mb-3 rounded-lg border border-danger-200 bg-danger-50 p-3 space-y-2" role="alertdialog" aria-label="Confirm remove account">
                    <p className="m-0 text-xs text-danger-fg-700">Remove <strong>{acc.displayName}</strong>? Existing meeting links keep working, but new bookings can no longer use it.</p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { removeAccount(acc.id); setConfirmRemoveId(null); toast.success("Account removed"); }} className="h-8 px-3 rounded-lg bg-danger-600 text-fg-on-emphasis text-xs font-semibold cursor-pointer">Remove account</button>
                      <button type="button" onClick={() => setConfirmRemoveId(null)} className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer">Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {canManage && accounts.length > 0 && (
          confirmDisconnect ? (
            <div className="rounded-lg border border-danger-200 bg-danger-50 p-3 space-y-2" role="alertdialog" aria-label="Confirm disconnect">
              <p className="m-0 text-xs text-danger-fg-700">Disconnect {provider.name}? This removes all {accounts.length} account{accounts.length === 1 ? "" : "s"}.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => { removeAllAccounts(provider.id); setConfirmDisconnect(false); toast.success(`${provider.name} disconnected`); }} className="h-8 px-3 rounded-lg bg-danger-600 text-fg-on-emphasis text-xs font-semibold cursor-pointer">Disconnect</button>
                <button type="button" onClick={() => setConfirmDisconnect(false)} className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer">Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDisconnect(true)} className="text-xs font-semibold text-danger-fg-700 hover:underline cursor-pointer">Disconnect {provider.name}</button>
          )
        )}
      </div>
    </Drawer>
  );
}
