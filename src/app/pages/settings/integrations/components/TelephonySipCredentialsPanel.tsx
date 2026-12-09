import React, { useEffect, useState } from "react";
import { ChevronDown, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  getStoredTelephonySips,
  saveStoredTelephonySips,
  type TelephonySipCredential,
} from "./AddOrBuyNumberDrawer";

interface TelephonySipCredentialsPanelProps {
  providerId: string;
  providerName: string;
}

export default function TelephonySipCredentialsPanel({
  providerId,
  providerName,
}: TelephonySipCredentialsPanelProps) {
  const [sips, setSips] = useState<TelephonySipCredential[]>(() =>
    getStoredTelephonySips(providerId)
  );
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    setSips(getStoredTelephonySips(providerId));
    setIsAddOpen(false);
    setName("");
    setApiKey("");
    setApiSecret("");
    setShowSecret(false);
  }, [providerId]);

  const handleAddSip = () => {
    if (!apiKey.trim() || !apiSecret.trim()) {
      toast.error("API Key and API Secret are required");
      return;
    }
    const nextSip: TelephonySipCredential = {
      id: `sip-${Date.now()}`,
      name: name.trim() || `${providerName} SIP ${sips.length + 1}`,
      apiKey: apiKey.trim(),
      apiSecret: apiSecret.trim(),
    };
    const updated = [...sips, nextSip];
    setSips(updated);
    saveStoredTelephonySips(providerId, updated);
    setName("");
    setApiKey("");
    setApiSecret("");
    setIsAddOpen(false);
    toast.success(`Added SIP credential "${nextSip.name}"`);
  };

  const handleDeleteSip = (sipId: string) => {
    const updated = sips.filter((s) => s.id !== sipId);
    setSips(updated);
    saveStoredTelephonySips(providerId, updated);
    toast.success("SIP credential removed");
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-slate-900">SIP Credentials</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Add one or more SIP API &amp; Secret credentials for {providerName}.
        </p>
      </div>

      {/* Add SIP Dropdown (always at top) */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setIsAddOpen((prev) => !prev)}
          aria-expanded={isAddOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Plus className="w-3.5 h-3.5 text-[#1456f0]" />
            Add SIP
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform duration-150 ${
              isAddOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {isAddOpen && (
          <div className="p-4 border-t border-slate-200 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                SIP Label (optional)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`e.g. ${providerName} Primary SIP`}
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 outline-none focus:border-[#1456f0]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                API Key / SID *
              </label>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter API Key or Account SID"
                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 outline-none focus:border-[#1456f0]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                API Secret / Token *
              </label>
              <div className="relative">
                <input
                  type={showSecret ? "text" : "password"}
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="Enter API Secret or Auth Token"
                  className="w-full h-9 pl-3 pr-9 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 outline-none focus:border-[#1456f0]"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleAddSip}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#1E293B] hover:bg-[#0f172a] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Save SIP
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Connected SIPs (below Add SIP) */}
      {sips.length > 0 && (
        <div className="space-y-2">
          {sips.map((sip) => (
            <div
              key={sip.id}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-white"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {sip.name}
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                  API: {sip.apiKey.slice(0, 8)}••••
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteSip(sip.id)}
                aria-label={`Remove ${sip.name}`}
                className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
