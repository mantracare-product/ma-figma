import React, { useState } from "react";
import { X, Search, User, ArrowRight, CheckCircle2, ShieldCheck, Sparkles, Building2 } from "lucide-react";
import { getStoredClients, Client } from "../../../../lib/clientsStore";

interface DevPatientSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPatient: (patientId: string) => void;
  activePatientId?: string;
}

export default function DevPatientSwitcherModal({
  isOpen,
  onClose,
  onSelectPatient,
  activePatientId,
}: DevPatientSwitcherModalProps) {
  const [search, setSearch] = useState("");
  const clients = getStoredClients();

  if (!isOpen) return null;

  const filtered = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.name || "").toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.id || "").toLowerCase().includes(q) ||
      (c.responsible || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl bg-surface rounded-2xl shadow-2xl border border-line overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-line-subtle flex items-center justify-between bg-surface-subtle/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning-50 border border-warning-200 text-warning-fg-600 flex items-center justify-center font-bold text-sm shadow-xs">
              🧪
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  Dev: Switch Patient
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-warning-100 text-warning-fg-800 border border-warning-200">
                  Database Fast-Login
                </span>
              </div>
              <p className="text-xs text-fg-muted font-medium" style={{ fontFamily: "Outfit, sans-serif" }}>
                Select any patient from Mantra Assist database or create a new one
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-tertiary hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar & Action Header */}
        <div className="p-4 border-b border-line-subtle bg-surface space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-fg-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, phone, email, doctor, ID..."
                className="w-full pl-10 pr-4 py-2 bg-surface-subtle border border-line rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                style={{ fontFamily: "Outfit, sans-serif" }}
                autoFocus
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-fg-muted px-1 font-medium">
            <span>Showing {filtered.length} of {clients.length} patients in Mantra Assist</span>
            <span>Click any patient to login instantly</span>
          </div>
        </div>

        {/* Patient List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 divide-y divide-line-subtle">
          {filtered.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <User className="w-8 h-8 text-fg-faint mx-auto" />
              <p className="text-sm font-semibold text-fg-tertiary">No patients found</p>
              <p className="text-xs text-fg-subtle">Try a different search term.</p>
            </div>
          ) : (
            filtered.map((c) => {
              const isCurrent = c.id === activePatientId;
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    onSelectPatient(c.id);
                    onClose();
                  }}
                  className={`pt-2 first:pt-0 group p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isCurrent
                      ? "bg-primary-50/70 border-primary-300 shadow-xs"
                      : "bg-surface border-line/80 hover:bg-surface-subtle hover:border-line-strong shadow-2xs"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center shrink-0 border ${
                        isCurrent
                          ? "bg-primary-600 text-fg-on-emphasis border-primary-600 shadow-xs"
                          : "bg-surface-muted text-fg-secondary border-line group-hover:bg-primary-50 group-hover:text-primary-fg-600 group-hover:border-primary-200"
                      }`}
                    >
                      {(c.name || "P").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-fg group-hover:text-primary-fg-600 transition-colors truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          {c.name}
                        </span>
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-surface-muted text-fg-tertiary border border-line shrink-0">
                          {c.id}
                        </span>
                        {c.source && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-accent-indigo-50 text-accent-indigo-fg-700 border border-accent-indigo-200 shrink-0">
                            {c.source}
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-success-100 text-success-fg-800 border border-success-200 shrink-0 flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5 text-success-fg-600" />
                            Active Now
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-fg-muted font-medium" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <span>{c.phone || "No phone"}</span>
                        {c.email && <span>• {c.email}</span>}
                        {c.responsible && <span className="text-fg-tertiary">• Dr: {c.responsible}</span>}
                        {c.stage && <span className="text-fg-subtle">• Stage: {c.stage}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                        isCurrent
                          ? "bg-primary-600 text-fg-on-emphasis shadow-xs"
                          : "bg-surface-muted text-fg-secondary group-hover:bg-primary-600 group-hover:text-fg-on-emphasis"
                      }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>{isCurrent ? "Active" : "Login"}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-surface-subtle border-t border-line-subtle flex items-center justify-between text-xs text-fg-muted">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-success-fg-600" />
            <span className="font-medium">Direct synchronization with Mantra Assist local database</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-secondary font-semibold text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
