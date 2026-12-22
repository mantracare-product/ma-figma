import React, { useState } from "react";
import { AlertTriangle, Check, ChevronDown, Copy, FileText, Link2, Mail, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import {
  connectMockGoogleAccount,
  connectMockMetaAccount,
  disconnectGoogleAccount,
  disconnectMetaAccount,
  getActiveOrgId,
  reconnectMetaAccount,
  useAdLeadSources,
  type AdPlatform,
} from "../../../../../lib/adLeadSourcesStore";

interface ConnectAdAccountDrawerProps {
  isOpen: boolean;
  platform: AdPlatform | null;
  onClose: () => void;
}

export default function ConnectAdAccountDrawer({
  isOpen,
  platform,
  onClose,
}: ConnectAdAccountDrawerProps) {
  const orgId = getActiveOrgId();
  const { accounts: metaAccounts, googleAccounts } = useAdLeadSources(orgId);
  const [googleName, setGoogleName] = useState("");
  const [googleCustomerId, setGoogleCustomerId] = useState("");
  const [expandedAccountIds, setExpandedAccountIds] = useState<Record<string, boolean>>({});

  if (!platform) return null;

  const isMeta = platform === "facebook" || platform === "instagram";
  const title =
    platform === "facebook"
      ? "Facebook Lead Ads"
      : platform === "instagram"
      ? "Instagram Lead Ads"
      : "Google Ads";

  const toggleExpanded = (id: string) => {
    setExpandedAccountIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    toast.success(`${label} copied`);
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle="Connect and manage your ad accounts"
      icon={<Link2 className="w-5 h-5 text-fg-secondary" />}
      width="max-w-[680px]"
      zIndex={650}
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-surface-subtle/50"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-muted rounded-xl transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-primary hover:bg-primary/90 rounded-xl shadow-xs transition-all cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Check className="w-4 h-4" />
            <span>Done</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 animate-in fade-in duration-150" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* Section 1: Connect new account */}
        <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
          <div className="text-[13px] font-semibold text-fg">Connect new account</div>

          {isMeta ? (
            <div className="space-y-3">
              {platform === "instagram" && (
                <div className="rounded-lg border border-primary-200/70 bg-primary-50/50 px-3.5 py-2.5 text-xs text-primary-fg-800">
                  Requires an Instagram Business account linked to your Facebook Page.
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-fg-muted">
                <ShieldCheck className="w-4 h-4 text-brand-fg shrink-0" />
                <span>Facebook &amp; Instagram Lead Ads share one Meta Business connection.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const acc = connectMockMetaAccount(orgId);
                  toast.success(`Connected ${acc.accountName}`);
                }}
                className="w-full h-10 px-4 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{metaAccounts.length > 0 ? "Connect another Facebook account" : "Continue with Facebook"}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                    Account name
                  </label>
                  <input
                    type="text"
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    placeholder="e.g. Mantra Search Ads"
                    className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                    Customer ID (optional)
                  </label>
                  <input
                    type="text"
                    value={googleCustomerId}
                    onChange={(e) => setGoogleCustomerId(e.target.value)}
                    placeholder="e.g. 483-910-3201"
                    className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const acc = connectMockGoogleAccount(
                    { accountName: googleName, customerId: googleCustomerId },
                    orgId
                  );
                  setGoogleName("");
                  setGoogleCustomerId("");
                  toast.success(`Connected ${acc.accountName}`);
                }}
                className="w-full h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-fg-on-emphasis text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Connect Google Ads account</span>
              </button>
            </div>
          )}
        </div>

        {/* Section 2: All connected accounts */}
        <div className="border border-line rounded-lg bg-surface p-4 space-y-3">
          <div className="text-[13px] font-semibold text-fg">
            All connected accounts ({isMeta ? metaAccounts.length : googleAccounts.length})
          </div>

          {isMeta ? (
            metaAccounts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line-strong bg-surface-subtle/50 p-4 text-xs text-fg-muted text-center">
                No Meta accounts connected yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {metaAccounts.map((acc) => {
                  const lost = acc.status === "permission_lost";
                  const isOpenAcc = Boolean(expandedAccountIds[acc.id]);
                  return (
                    <div
                      key={acc.id}
                      className={`rounded-lg border overflow-hidden transition-colors ${
                        lost ? "border-amber-300 bg-amber-50/40" : "border-line bg-surface"
                      }`}
                    >
                      <div
                        onClick={() => toggleExpanded(acc.id)}
                        className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-surface-subtle/60"
                      >
                        <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                          <ChevronDown
                            className={`w-4 h-4 text-fg-muted transition-transform shrink-0 ${
                              isOpenAcc ? "rotate-180" : ""
                            }`}
                          />
                          <span className="text-sm font-semibold text-fg truncate">{acc.accountName}</span>
                          {lost && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                              <AlertTriangle className="w-3 h-3" /> Permission lost
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          {lost && (
                            <button
                              type="button"
                              onClick={() => {
                                reconnectMetaAccount(acc.id);
                                toast.success(`Reconnected ${acc.accountName}`);
                              }}
                              className="h-7 px-2.5 rounded-lg bg-primary text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" /> Reconnect
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              disconnectMetaAccount(acc.id);
                              toast.success(`Disconnected ${acc.accountName}`);
                            }}
                            className="p-1.5 rounded-lg text-fg-muted hover:text-danger-fg-600 hover:bg-surface-subtle cursor-pointer"
                            title="Disconnect account"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isOpenAcc && (
                        <div className="p-4 border-t border-line bg-surface-subtle/40 space-y-3.5">
                          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-line bg-surface text-xs text-fg-secondary">
                            <Mail className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                            <span className="font-medium truncate">{acc.email}</span>
                          </div>

                          <div className="space-y-2">
                            <div className="text-xs font-semibold text-fg-secondary">
                              Available Pages ({acc.pages.length})
                            </div>
                            {acc.pages.map((pg) => (
                              <div
                                key={pg.id}
                                className="rounded-lg border border-line bg-surface p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-fg truncate">{pg.name}</span>
                                  {pg.instagramAccount && (
                                    <span className="text-[11px] text-fg-muted shrink-0">
                                      IG: {pg.instagramAccount}
                                    </span>
                                  )}
                                </div>
                                <div className="space-y-1.5 pl-1 border-l-2 border-line-subtle">
                                  {pg.forms.map((frm) => (
                                    <div
                                      key={frm.id}
                                      className="flex items-center justify-between gap-2 pl-2.5 py-1 text-xs"
                                    >
                                      <span className="inline-flex items-center gap-1.5 text-fg-secondary truncate">
                                        <FileText className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                                        <span className="truncate">{frm.name}</span>
                                      </span>
                                      <span className="text-[11px] text-fg-muted shrink-0">
                                        {frm.questions.length} questions
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : googleAccounts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line-strong bg-surface-subtle/50 p-4 text-xs text-fg-muted text-center">
              No Google Ads accounts connected yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {googleAccounts.map((acc) => {
                const isOpenAcc = Boolean(expandedAccountIds[acc.id]);
                return (
                  <div key={acc.id} className="rounded-lg border border-line bg-surface overflow-hidden">
                    <div
                      onClick={() => toggleExpanded(acc.id)}
                      className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-surface-subtle/60"
                    >
                      <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                        <ChevronDown
                          className={`w-4 h-4 text-fg-muted transition-transform shrink-0 ${
                            isOpenAcc ? "rotate-180" : ""
                          }`}
                        />
                        <span className="text-sm font-semibold text-fg truncate">{acc.accountName}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            disconnectGoogleAccount(acc.id);
                            toast.success(`Disconnected ${acc.accountName}`);
                          }}
                          className="p-1.5 rounded-lg text-fg-muted hover:text-danger-fg-600 hover:bg-surface-subtle cursor-pointer"
                          title="Disconnect account"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isOpenAcc && (
                      <div className="p-4 border-t border-line bg-surface-subtle/40 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-line bg-surface text-xs text-fg-secondary">
                          <span className="inline-flex items-center gap-2 truncate">
                            <Mail className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                            <span className="font-medium truncate">{acc.email}</span>
                          </span>
                          <span className="text-fg-muted shrink-0">ID: {acc.customerId}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-line bg-surface text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-medium text-fg-muted">Webhook URL</div>
                            <div className="text-xs text-fg font-mono truncate">{acc.webhookUrl}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(acc.webhookUrl, "Webhook URL")}
                            className="p-1.5 rounded-lg text-fg-soft hover:text-fg hover:bg-surface-subtle shrink-0 cursor-pointer"
                            title="Copy Webhook URL"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-line bg-surface text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-medium text-fg-muted">Secret Key</div>
                            <div className="text-xs text-fg font-mono truncate">{acc.googleKey}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(acc.googleKey, "Secret key")}
                            className="p-1.5 rounded-lg text-fg-soft hover:text-fg hover:bg-surface-subtle shrink-0 cursor-pointer"
                            title="Copy Secret key"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
