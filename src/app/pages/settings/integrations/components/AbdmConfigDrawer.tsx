import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Activity,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  Link2,
  Lock,
  MapPin,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import MetricCapsuleRow from "../../../../components/ui/MetricCapsuleRow";
import { TableComponent, type TableColumn } from "../../../../components/ui/TableComponent";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import { useOrganization } from "../../../../context/OrganizationContext";
import { useAuth } from "../../../../context/AuthContext";
import { useContactCategories } from "../../../../../lib/contactCategoriesStore";
import { useProcessStore } from "../../../../../lib/useProcessStore";
import { useAbdm } from "../../../../../lib/abdm/useAbdm";
import {
  abdm,
  getAbdmTargetCategories,
  isIndia,
  setAbdmTargetCategories,
  type AbdmAuditEvent,
  type AbdmCounter,
  type AbdmFacility,
  type AbdmFacilityStatus,
  type AbhaLink,
} from "../../../../../lib/abdm";
import AbdmNotice, { toProblem, type AbdmProblem } from "../../../../components/abdm/AbdmNotice";

interface AbdmConfigDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type AbdmDrawerTab = "setup" | "audit";

export default function AbdmConfigDrawer({ isOpen, onClose }: AbdmConfigDrawerProps) {
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();
  const contactCategories = useContactCategories();
  const { processes } = useProcessStore();
  const { orgId, on } = useAbdm();

  const indiaLocations = useMemo(() => {
    try {
      const raw = localStorage.getItem(`mantra_org_locations_${activeOrganization.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((loc: any) => isIndia(loc?.country || activeOrganization.country))
            .map((loc: any) => String(loc?.name || "").trim())
            .filter(Boolean);
        }
      }
    } catch {
      // fall back to activeOrganization.locations
    }
    if (!isIndia(activeOrganization.country)) return [];
    const base = activeOrganization.locations?.length
      ? activeOrganization.locations
      : activeOrganization.location
      ? [activeOrganization.location]
      : [];
    return base.filter(Boolean);
  }, [activeOrganization.id, activeOrganization.country, activeOrganization.locations, activeOrganization.location]);

  const [activeTab, setActiveTab] = useState<AbdmDrawerTab>("setup");
  const [targetCategories, setTargetCategories] = useState<string[]>(() =>
    getAbdmTargetCategories(orgId)
  );
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const catDropdownRef = useRef<HTMLDivElement>(null);

  const [facilities, setFacilities] = useState<AbdmFacility[]>([]);
  const [counters, setCounters] = useState<AbdmCounter[]>([]);
  const [links, setLinks] = useState<AbhaLink[]>([]);
  const [auditEvents, setAuditEvents] = useState<AbdmAuditEvent[]>([]);
  const [hipDrafts, setHipDrafts] = useState<Record<string, string>>({});
  const [displayNameDrafts, setDisplayNameDrafts] = useState<Record<string, string>>({});
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});
  const [workflowDrafts, setWorkflowDrafts] = useState<Record<string, string>>({});
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<AbdmProblem | null>(null);
  const [checkingConn, setCheckingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    const [facs, ctrs, lnks, audits] = await Promise.all([
      abdm.listFacilities(orgId),
      abdm.listCounters(orgId),
      abdm.listLinks(orgId),
      abdm.listAudit(orgId),
    ]);
    setFacilities(facs);
    setCounters(ctrs);
    setLinks(lnks);
    setAuditEvents(audits);
    setTargetCategories(getAbdmTargetCategories(orgId));
  }, [orgId]);

  useEffect(() => {
    if (!isOpen) return;
    load();
    setHipDrafts({});
    setDisplayNameDrafts({});
    setProblem(null);
    setConnResult(null);
    setCatDropdownOpen(false);
    return abdm.subscribe(load);
  }, [isOpen, load]);

  useEffect(() => {
    if (!catDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(e.target as Node)) {
        setCatDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [catDropdownOpen]);

  const ensureAbdmEnabled = async () => {
    if (!on) {
      await abdm.setEnabled(orgId, true, user?.name ?? "Staff");
    }
  };

  const run = async (action: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(toProblem(error));
    }
  };

  const facilityFor = (location: string) =>
    facilities.find((f) => f.location === location);

  const hipFor = (location: string) => facilityFor(location)?.hipId ?? "";
  const displayNameFor = (location: string) => facilityFor(location)?.displayName ?? "";
  const statusFor = (location: string): AbdmFacilityStatus => {
    const f = facilityFor(location);
    if (f?.status) return f.status;
    return f?.hipId ? "id_saved" : "not_set";
  };

  const counterFor = (location: string) =>
    counters.find((c) => c.location === location)?.code ?? "";

  const workflowFor = (location: string) =>
    counters.find((c) => c.location === location)?.workflowId ?? "";

  const linkedCentersCount = indiaLocations.filter((loc) => statusFor(loc) === "linked").length;
  const isReady = linkedCentersCount > 0;

  const toggleCategory = async (cat: string) => {
    const exists = targetCategories.some((c) => c.toLowerCase() === cat.toLowerCase());
    const next = exists
      ? targetCategories.filter((c) => c.toLowerCase() !== cat.toLowerCase())
      : [...targetCategories, cat];
    const safeNext = next.length > 0 ? next : [cat];
    setTargetCategories(safeNext);
    setAbdmTargetCategories(orgId, safeNext);
    await ensureAbdmEnabled();
    toast.success(`ABDM applies to: ${safeNext.join(", ")}`);
  };

  const handleTestConnection = async () => {
    setCheckingConn(true);
    setProblem(null);
    try {
      await ensureAbdmEnabled();
      const res = await abdm.checkConnection(orgId);
      setConnResult(res);
      toast.success(res.message);
    } catch (error) {
      setProblem(toProblem(error));
    } finally {
      setCheckingConn(false);
    }
  };

  const handleSaveFacility = (location: string, statusOverride?: AbdmFacilityStatus) =>
    run(async () => {
      await ensureAbdmEnabled();
      const hipId = (hipDrafts[location] ?? hipFor(location)).trim();
      const displayName = (displayNameDrafts[location] ?? displayNameFor(location)).trim();
      await abdm.saveFacility(orgId, location, hipId, displayName, statusOverride);
      toast.success(
        statusOverride === "linked"
          ? `${location} linked to MantraAssist (mock)`
          : `Saved facility for ${location}`
      );
    });

  const handleGenerateQr = (location: string) =>
    run(async () => {
      if (statusFor(location) !== "linked") {
        toast.error("Link this center to MantraAssist before generating a QR.");
        return;
      }
      await ensureAbdmEnabled();
      const code =
        (counterDrafts[location] ?? counterFor(location) ?? "REG1")
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(0, 20) || "REG1";
      const hipId = (hipDrafts[location] ?? hipFor(location)).trim();
      const workflowId = workflowDrafts[location] ?? workflowFor(location);
      await abdm.addCounter(orgId, {
        code,
        name: location,
        location,
        ...(workflowId ? { workflowId } : {}),
      });
      const text = `MOCK ABDM QR - facility ${hipId || "unregistered"} center ${location} counter ${code}${workflowId ? ` workflow ${workflowId}` : ""}`;
      const dataUrl = await QRCode.toDataURL(text, { width: 220 });
      setQrMap((prev) => ({ ...prev, [location]: dataUrl }));
      toast.success(`Generated QR for ${location}`);
    });

  const handlePrintQr = (location: string) => {
    const url = qrMap[location];
    if (!url) return;
    const win = window.open("", "_blank", "width=420,height=520");
    if (!win) return;
    const title = win.document.createElement("h2");
    title.textContent = `${location} — ABDM Scan & Share QR`;
    const image = win.document.createElement("img");
    image.onload = () => win.print();
    image.src = url;
    win.document.body.append(title, image);
  };

  const handleDownloadQr = (location: string) => {
    const url = qrMap[location];
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `abdm-scan-share-${location.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    link.click();
  };

  const kpiCapsules = useMemo(
    () => [
      {
        id: "status",
        label: "Status",
        value: isReady ? "Ready" : "Setup needed",
        dotColor: isReady ? "#16A34A" : "#D97706",
      },
      {
        id: "centers",
        label: "India Centers",
        value: `${linkedCentersCount} / ${indiaLocations.length}`,
        icon: <Building2 className="w-3.5 h-3.5" />,
      },
      {
        id: "counters",
        label: "Counters",
        value: counters.length,
        icon: <QrCode className="w-3.5 h-3.5" />,
      },
      {
        id: "links",
        label: "Linked ABHAs",
        value: links.length,
        icon: <Users className="w-3.5 h-3.5" />,
      },
    ],
    [isReady, linkedCentersCount, indiaLocations.length, counters.length, links.length]
  );

  const auditColumns = useMemo<TableColumn<AbdmAuditEvent>[]>(
    () => [
      {
        id: "action",
        header: "Event",
        render: (row) => (
          <span className="font-semibold text-xs text-fg">{row.action}</span>
        ),
      },
      {
        id: "actor",
        header: "Actor",
        render: (row) => <span className="text-xs text-fg-secondary">{row.actor}</span>,
      },
      {
        id: "patientId",
        header: "Contact",
        render: (row) => (
          <span className="text-xs font-mono text-fg-muted">
            {row.patientId || "—"}
          </span>
        ),
      },
      {
        id: "at",
        header: "Timestamp",
        render: (row) => (
          <span className="text-xs text-fg-muted whitespace-nowrap">
            {new Date(row.at).toLocaleString()}
          </span>
        ),
      },
      {
        id: "result",
        header: "Result",
        align: "right",
        render: (row) => (
          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
              row.result === "ok"
                ? "bg-success-50 text-success-fg-700-alt"
                : row.result === "declined"
                ? "bg-warning-50 text-warning-fg-900"
                : "bg-danger-50 text-danger-fg-700"
            }`}
          >
            {row.result}
          </span>
        ),
      },
    ],
    []
  );

  const tabs: { id: AbdmDrawerTab; label: string }[] = [
    { id: "setup", label: `Configuration & Centers (${indiaLocations.length})` },
    { id: "audit", label: `Audit & Compliance (${auditEvents.length})` },
  ];

  const statusBadge = (status: AbdmFacilityStatus) => {
    if (status === "linked") {
      return (
        <span className="text-[11px] font-semibold text-success-fg-700-alt bg-success-50 px-2.5 py-0.5 rounded-full">
          Linked to MantraAssist
        </span>
      );
    }
    if (status === "id_saved") {
      return (
        <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full">
          ID saved
        </span>
      );
    }
    return (
      <span className="text-[11px] text-fg-muted bg-surface-muted px-2.5 py-0.5 rounded-full">
        Not set
      </span>
    );
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="ABDM (Ayushman Bharat Digital Mission)"
      subtitle="NHA M1 integration — contact category routing, Indian HFR centers, Scan & Share QRs, and audit logs"
      icon={<ShieldCheck className="w-5 h-5 text-fg-secondary" />}
      width="max-w-[780px]"
      zIndex={650}
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-surface-subtle/50"
      footer={
        <div className="flex items-center justify-between w-full gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={checkingConn}
              onClick={handleTestConnection}
              className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingConn ? "animate-spin" : ""}`} />
              <span>{checkingConn ? "Checking..." : "Test Connection"}</span>
            </button>
            {connResult && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-success-fg-700-alt">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {connResult.message}
              </span>
            )}
          </div>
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
      <div className="space-y-4" style={{ fontFamily: "Outfit, sans-serif" }}>
        <AbdmNotice problem={problem} />

        {/* KPI Capsule Strip */}
        <MetricCapsuleRow items={kpiCapsules} />

        {/* Sub-navigation tabs */}
        <div className="flex items-center gap-1 border-b border-line pb-0">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-fg-muted hover:text-fg"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === "setup" && (
          <div className="space-y-4">
            {/* Section 1: MantraAssist Settings */}
            <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                  MantraAssist Settings
                </span>
                <InfoTooltip text="Choose which contact category opens the ABHA verification/creation popup before the patient form and displays the ABDM / ABHA Details section." />
              </div>

              <div className="space-y-1.5" ref={catDropdownRef}>
                <label className="block text-[13px] font-medium text-fg-secondary">
                  Applies to Contact Category
                </label>
                <div className="relative max-w-sm">
                  <button
                    type="button"
                    onClick={() => setCatDropdownOpen((v) => !v)}
                    className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">
                      {targetCategories.length > 0
                        ? targetCategories.join(", ")
                        : "Select contact category"}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                  </button>
                  {catDropdownOpen && (
                    <div className="absolute left-0 right-0 mt-1 z-30 rounded-lg border border-line bg-surface shadow-lg py-1 max-h-56 overflow-y-auto">
                      {contactCategories.map((cat) => {
                        const checked = targetCategories.some(
                          (c) => c.toLowerCase() === cat.toLowerCase()
                        );
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => toggleCategory(cat)}
                            className="w-full px-3 py-2 text-left text-xs text-fg hover:bg-surface-subtle flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span>{cat}</span>
                            {checked && <Check className="w-3.5 h-3.5 text-primary" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-fg-muted leading-relaxed">
                  When adding a contact in a selected category, MantraAssist opens the ABHA verification/creation popup before the patient form and displays{" "}
                  <span className="font-semibold text-fg-secondary">ABDM / ABHA Details</span> as their top draggable overview section.
                </p>
              </div>
            </div>

            {/* Section 2: Centers & Scan and Share QRs (India locations only) */}
            <div className="border border-line rounded-xl bg-surface p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                    Centers &amp; Scan and Share QRs
                  </span>
                  <InfoTooltip text="Only locations in India are listed. Configure each center's HFR Facility ID, Name shown to patients, link status, and Scan & Share QRs." />
                </div>
                <span className="text-[11px] text-fg-muted">
                  India locations only
                </span>
              </div>

              {indiaLocations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-surface-subtle/40 p-6 text-center space-y-1.5">
                  <MapPin className="w-6 h-6 text-fg-muted mx-auto" />
                  <div className="text-xs font-semibold text-fg">
                    No locations in India found
                  </div>
                  <p className="text-[11px] text-fg-muted max-w-md mx-auto leading-relaxed">
                    ABDM facility registration and Scan &amp; Share QRs are available only for clinic locations in India. Add an Indian location in Settings → Organization Locations.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {indiaLocations.map((location) => {
                    const savedHip = hipFor(location);
                    const savedDisplayName = displayNameFor(location);
                    const centerStatus = statusFor(location);
                    const savedCounter = counterFor(location);
                    const savedWorkflowId = workflowFor(location);
                    const selectedWorkflowId = workflowDrafts[location] ?? savedWorkflowId;
                    const selectedWorkflow = processes.find((p) => p.id === selectedWorkflowId);
                    const qrUrl = qrMap[location];
                    const displayDraft = displayNameDrafts[location] ?? savedDisplayName;
                    const isLinked = centerStatus === "linked";

                    return (
                      <div
                        key={location}
                        className="border border-line rounded-xl bg-surface-subtle/40 p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-bold text-fg">{location}</span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {selectedWorkflow && (
                              <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                                Workflow: {selectedWorkflow.name}
                              </span>
                            )}
                            {statusBadge(centerStatus)}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-fg-muted mb-1">
                              HFR Facility ID
                            </label>
                            <input
                              type="text"
                              value={hipDrafts[location] ?? savedHip}
                              onChange={(e) =>
                                setHipDrafts((d) => ({ ...d, [location]: e.target.value }))
                              }
                              placeholder="e.g. IN0110000123"
                              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
                            />
                          </div>
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-[11px] font-medium text-fg-muted">
                                Name shown to patients
                              </label>
                              <span className="text-[10px] text-fg-subtle tabular-nums">
                                {displayDraft.length}/15
                              </span>
                            </div>
                            <input
                              type="text"
                              maxLength={15}
                              value={displayDraft}
                              onChange={(e) => {
                                const sanitized = e.target.value
                                  .replace(/[^A-Za-z0-9 ]/g, "")
                                  .slice(0, 15);
                                setDisplayNameDrafts((d) => ({
                                  ...d,
                                  [location]: sanitized,
                                }));
                              }}
                              placeholder="Max 15 chars, no symbols"
                              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-fg-muted mb-1">
                              Counter Code
                            </label>
                            <input
                              type="text"
                              value={counterDrafts[location] ?? savedCounter}
                              onChange={(e) =>
                                setCounterDrafts((d) => ({ ...d, [location]: e.target.value }))
                              }
                              placeholder="e.g. REG1"
                              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-fg-muted mb-1">
                              Queue Workflow
                            </label>
                            <select
                              value={selectedWorkflowId}
                              onChange={(e) =>
                                setWorkflowDrafts((d) => ({ ...d, [location]: e.target.value }))
                              }
                              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary cursor-pointer"
                            >
                              <option value="">Select workflow for queue...</option>
                              {processes.map((proc) => (
                                <option key={proc.id} value={proc.id}>
                                  {proc.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleSaveFacility(location)}
                            className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
                          >
                            Save Facility
                          </button>
                          {!isLinked && (
                            <button
                              type="button"
                              disabled={!(hipDrafts[location] ?? savedHip).trim()}
                              onClick={() => handleSaveFacility(location, "linked")}
                              className="h-8 px-3 rounded-lg border border-primary/40 bg-primary/10 hover:bg-primary/15 text-xs font-semibold text-primary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                              title="Mock linking this HFR facility to MantraAssist"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>Link to MantraAssist (Mock)</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!isLinked}
                            onClick={() => handleGenerateQr(location)}
                            title={
                              isLinked
                                ? "Generate Scan & Share QR"
                                : "Link center to MantraAssist first to enable Generate QR"
                            }
                            className="h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>Generate QR</span>
                          </button>
                          {qrUrl && (
                            <>
                              <button
                                type="button"
                                onClick={() => handlePrintQr(location)}
                                className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Print QR</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadQr(location)}
                                className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download PNG</span>
                              </button>
                            </>
                          )}
                        </div>

                        {qrUrl && (
                          <div className="flex items-center gap-3 pt-1">
                            <img
                              src={qrUrl}
                              alt={`${location} Scan and Share QR`}
                              className="w-28 h-28 rounded-lg border border-line bg-white p-1"
                            />
                            <div className="text-[11px] text-fg-muted space-y-0.5">
                              <div className="font-semibold text-fg">
                                Scan &amp; Share Counter QR
                              </div>
                              <div>
                                Center: {displayDraft || location}
                              </div>
                              <div>
                                Counter: {counterDrafts[location] ?? (savedCounter || "REG1")}
                              </div>
                              {selectedWorkflow && (
                                <div>Queue Workflow: {selectedWorkflow.name}</div>
                              )}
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
        )}

        {activeTab === "audit" && (
          <div className="space-y-4">
            {/* Privacy Safeguards */}
            <div className="border border-line rounded-xl bg-surface p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                <Lock className="w-3.5 h-3.5" />
                <span>Data Privacy &amp; NHA M1 Safeguards</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-fg-muted">
                <div className="flex items-start gap-2 rounded-lg bg-surface-subtle/50 p-2.5 border border-line-subtle">
                  <FileCheck2 className="w-3.5 h-3.5 text-success-fg-700-alt shrink-0 mt-0.5" />
                  <span>Consent version 1.4 is recorded before every Aadhaar OTP enrollment request.</span>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-surface-subtle/50 p-2.5 border border-line-subtle">
                  <ShieldCheck className="w-3.5 h-3.5 text-success-fg-700-alt shrink-0 mt-0.5" />
                  <span>Aadhaar numbers and OTPs are never persisted in storage or audit logs.</span>
                </div>
              </div>
            </div>

            {/* Audit Log Table */}
            <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Recent ABDM Audit Events</span>
                </div>
                <span className="text-[11px] text-fg-muted tabular-nums">
                  {auditEvents.length} total
                </span>
              </div>

              <TableComponent
                data={auditEvents}
                columns={auditColumns}
                getRowId={(row) => row.id}
                emptyMessage="No ABDM audit events recorded yet for this organization."
              />
            </div>
          </div>
        )}
      </div>
    </DrawerShell>
  );
}
