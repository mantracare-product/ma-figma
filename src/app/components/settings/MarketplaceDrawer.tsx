import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Star,
} from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import type {
  InstalledIntegrationRecord,
  MarketplaceIntegration,
} from "../../../lib/marketplaceCatalog";

export type MarketplaceDrawerMode = "detail" | "install" | "reconfigure";

interface MarketplaceDrawerProps {
  isOpen: boolean;
  mode: MarketplaceDrawerMode;
  integration: MarketplaceIntegration | null;
  installedRecord?: InstalledIntegrationRecord | null;
  onClose: () => void;
  onStartInstall: (integration: MarketplaceIntegration) => void;
  onFinishInstall: (
    integration: MarketplaceIntegration,
    credentials: Record<string, string>,
    useFor: "all" | "selected"
  ) => void;
  onSaveConfig: (
    integrationId: string,
    credentials: Record<string, string>,
    useFor: "all" | "selected"
  ) => void;
  onGoToMyIntegrations: (highlightIntegrationId?: string) => void;
  onAddAnother: () => void;
}

export default function MarketplaceDrawer({
  isOpen,
  mode,
  integration,
  installedRecord,
  onClose,
  onStartInstall,
  onFinishInstall,
  onSaveConfig,
  onGoToMyIntegrations,
  onAddAnother,
}: MarketplaceDrawerProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [installSuccess, setInstallSuccess] = useState(false);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [useFor, setUseFor] = useState<"all" | "selected">("all");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !integration) return;
    setInstallSuccess(false);
    setTestResult(null);
    setTesting(false);

    const defaults: Record<string, string> = {};
    integration.fields.forEach((f) => {
      defaults[f.name] = f.defaultValue || "";
    });

    if (mode === "reconfigure" && installedRecord) {
      setCredentials({ ...defaults, ...(installedRecord.credentials || {}) });
      setUseFor(installedRecord.useFor || "all");
      setStep(2);
    } else if (mode === "install") {
      setCredentials(defaults);
      setUseFor("all");
      setStep(1);
    } else {
      setCredentials(defaults);
      setUseFor("all");
      setStep(1);
    }
  }, [isOpen, mode, integration?.id, installedRecord]);

  if (!integration) return null;

  const isInstalled = Boolean(installedRecord);

  const requiredFieldsFilled = integration.fields
    .filter((f) => f.required !== false)
    .every((f) => (credentials[f.name] || "").trim().length > 0);

  const handleTestConnection = () => {
    setTesting(true);
    setTestResult(null);
    setTimeout(() => {
      setTesting(false);
      if (!requiredFieldsFilled) {
        setTestResult({
          ok: false,
          message: "Please fill in all required configuration fields before testing.",
        });
      } else {
        setTestResult({
          ok: true,
          message: "Connection OK",
        });
      }
    }, 350);
  };

  const handleCompleteInstall = () => {
    onFinishInstall(integration, credentials, useFor);
    setInstallSuccess(true);
  };

  const handleSaveReconfigure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requiredFieldsFilled) return;
    onSaveConfig(integration.id, credentials, useFor);
    onClose();
  };

  const drawerTitle =
    mode === "detail"
      ? integration.name
      : mode === "reconfigure"
        ? `Configure ${integration.name}`
        : installSuccess
          ? `${integration.name} Installed`
          : `Install ${integration.name}`;

  const drawerSubtitle =
    mode === "detail"
      ? `${integration.categoryLabel} · By ${integration.developer}`
      : mode === "reconfigure"
        ? `Update saved credentials and agent scope for ${integration.name}`
        : installSuccess
          ? "Ready in My Integrations"
          : `Step ${step} of 3`;

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={drawerTitle}
      subtitle={drawerSubtitle}
      icon={
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold border border-slate-200/80 shrink-0"
          style={{ backgroundColor: integration.accentBg, color: integration.brandColor }}
        >
          {integration.logoText}
        </div>
      }
      width="max-w-2xl"
    >
      {/* ── DETAIL MODE (CHANGE 3) ── */}
      {mode === "detail" && (
        <div className="space-y-5">
          {/* Header summary card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-sm font-bold border border-slate-200/70 shrink-0"
                style={{ backgroundColor: integration.accentBg, color: integration.brandColor }}
              >
                {integration.logoText}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">{integration.name}</h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {integration.shortDescription}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isInstalled ? (
                <>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-semibold">
                    <Check className="w-3 h-3" />
                    Installed
                  </span>
                  <button
                    type="button"
                    onClick={() => onGoToMyIntegrations(integration.id)}
                    className="px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Open in My Integrations</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartInstall(integration)}
                  className="px-5 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  Install
                </button>
              )}
            </div>
          </div>

          {/* Stats row: Rating, Installations, Developer, Category */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Rating
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-1 tabular-nums">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {integration.rating.toFixed(1)}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Installations
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                {integration.installations}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Developer
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                {integration.developer}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Category
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                {integration.categoryLabel}
              </p>
            </div>
          </div>

          {/* Screenshots (2 images/previews) */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Screenshots
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {integration.screenshots.map((shot, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/70"
                >
                  <div
                    className="px-3.5 py-2.5 border-b border-slate-200/80 flex items-center justify-between"
                    style={{ backgroundColor: integration.accentBg }}
                  >
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {shot.title}
                    </span>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: shot.accentColor }} />
                  </div>
                  <div className="p-3.5 space-y-2">
                    <p className="text-[11px] text-slate-500">{shot.caption}</p>
                    <div className="space-y-1.5">
                      {shot.highlights.map((h) => (
                        <div
                          key={h}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-[11px] font-medium text-slate-700 flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="truncate">{h}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* About this integration */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
              About this integration
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">{integration.longDescription}</p>
          </div>

          {/* What you can do + Requirements */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                What you can do
              </h4>
              <ul className="space-y-2">
                {integration.whatYouCanDo.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                Requirements
              </h4>
              <ul className="space-y-2">
                {integration.requirements.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-slate-700">
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ── INSTALL WIZARD MODE (CHANGE 4) ── */}
      {mode === "install" && (
        <div className="space-y-5">
          {!installSuccess ? (
            <>
              {/* 3-Step Stepper */}
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-2">
                {(
                  [
                    { num: 1, label: "1. Install" },
                    { num: 2, label: "2. Configure" },
                    { num: 3, label: "3. Finish" },
                  ] as const
                ).map((s, idx) => {
                  const active = step === s.num;
                  const completed = step > s.num;
                  return (
                    <React.Fragment key={s.num}>
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                            active
                              ? "bg-[#1456f0] text-white"
                              : completed
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {completed ? <Check className="w-3.5 h-3.5" /> : s.num}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            active
                              ? "text-slate-900"
                              : completed
                                ? "text-emerald-700"
                                : "text-slate-400"
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                      {idx < 2 && <div className="flex-1 h-px bg-slate-200 mx-1" />}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* STEP 1: INSTALL (PERMISSIONS) */}
              {step === 1 && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1456f0] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        Allow MantraAssist to access {integration.name}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Review the permissions needed to connect {integration.name} with your
                        organization.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    {integration.permissions.map((perm) => (
                      <div
                        key={perm}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5 text-xs font-medium text-slate-800"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{perm}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Allow and continue
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: CONFIGURE */}
              {step === 2 && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Configure {integration.name}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Enter the required credentials and choose where this integration is used.
                    </p>
                  </div>

                  <div className="space-y-3.5">
                    {integration.fields.map((field) => (
                      <div key={field.name} className="space-y-1">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {field.label} {field.required !== false && "*"}
                        </label>
                        {field.type === "select" ? (
                          <select
                            value={credentials[field.name] || field.defaultValue || ""}
                            onChange={(e) =>
                              setCredentials((prev) => ({ ...prev, [field.name]: e.target.value }))
                            }
                            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
                          >
                            {(field.options || []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type === "password" ? "password" : "text"}
                            value={credentials[field.name] || ""}
                            onChange={(e) =>
                              setCredentials((prev) => ({ ...prev, [field.name]: e.target.value }))
                            }
                            placeholder={field.placeholder}
                            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
                          />
                        )}
                      </div>
                    ))}

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Use for
                      </label>
                      <select
                        value={useFor}
                        onChange={(e) => setUseFor(e.target.value as "all" | "selected")}
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
                      >
                        <option value="all">All workflows and AI agents</option>
                        <option value="selected">Only selected agents</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={handleTestConnection}
                      disabled={testing}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Test connection</span>
                    </button>

                    {testResult && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          testResult.ok
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                            : "bg-rose-50 text-rose-700 border border-rose-200/80"
                        }`}
                      >
                        {testResult.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5" />
                        )}
                        {testResult.message}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={!requiredFieldsFilled}
                      onClick={() => setStep(3)}
                      className="px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      Continue
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: FINISH */}
              {step === 3 && (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Review &amp; Finish</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Confirm your {integration.name} configuration before finishing installation.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Integration</span>
                      <span className="font-bold text-slate-900">{integration.name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Category</span>
                      <span className="font-semibold text-slate-800">
                        {integration.categoryLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Use for</span>
                      <span className="font-semibold text-slate-800">
                        {useFor === "all"
                          ? "All workflows and AI agents"
                          : "Only selected agents"}
                      </span>
                    </div>
                    {integration.fields.map((f) => {
                      const val = credentials[f.name] || "";
                      const displayVal =
                        f.type === "password" && val
                          ? `${"•".repeat(Math.min(8, val.length))}${val.slice(-4)}`
                          : val || "—";
                      return (
                        <div key={f.name} className="flex items-center justify-between gap-4">
                          <span className="text-slate-500 font-medium">{f.label}</span>
                          <span className="font-mono text-slate-800 truncate max-w-[240px]">
                            {displayVal}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteInstall}
                      className="px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Finish installation
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* SUCCESS STATE */
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-900">
                  {integration.name} is installed
                </h4>
                <p className="text-xs text-slate-600">
                  {integration.name} is installed. It is now available in My Integrations.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onGoToMyIntegrations(integration.id)}
                  className="px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Go to My Integrations
                </button>
                <button
                  type="button"
                  onClick={onAddAnother}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Add another
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── RECONFIGURE MODE (FROM MY INTEGRATIONS) ── */}
      {mode === "reconfigure" && (
        <form
          onSubmit={handleSaveReconfigure}
          className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4"
        >
          <div className="space-y-3.5">
            {integration.fields.map((field) => (
              <div key={field.name} className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {field.label} {field.required !== false && "*"}
                </label>
                {field.type === "select" ? (
                  <select
                    value={credentials[field.name] || field.defaultValue || ""}
                    onChange={(e) =>
                      setCredentials((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
                  >
                    {(field.options || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type === "password" ? "password" : "text"}
                    value={credentials[field.name] || ""}
                    onChange={(e) =>
                      setCredentials((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
                  />
                )}
              </div>
            ))}

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Use for
              </label>
              <select
                value={useFor}
                onChange={(e) => setUseFor(e.target.value as "all" | "selected")}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
              >
                <option value="all">All workflows and AI agents</option>
                <option value="selected">Only selected agents</option>
              </select>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Test connection</span>
            </button>

            {testResult && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  testResult.ok
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                    : "bg-rose-50 text-rose-700 border border-rose-200/80"
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                {testResult.message}
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!requiredFieldsFilled}
              className="px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              Save changes
            </button>
          </div>
        </form>
      )}
    </DrawerShell>
  );
}
