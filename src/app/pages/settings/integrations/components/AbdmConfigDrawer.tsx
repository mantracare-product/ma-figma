import React, { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Activity,
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit2,
  FileCheck2,
  FlaskConical,
  Link2,
  Lock,
  MapPin,
  MoreVertical,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import MetricCapsuleRow from "../../../../components/ui/MetricCapsuleRow";
import { TableComponent, type TableColumn } from "../../../../components/ui/TableComponent";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import { CounterScanSimulatorModal } from "../../../../components/abdm/ScanSimulator";
import { Button } from "../../../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../../components/ui/dropdown-menu";
import { useOrganization } from "../../../../context/OrganizationContext";
import { useAuth } from "../../../../context/AuthContext";
import { useContactCategories } from "../../../../../lib/contactCategoriesStore";
import { isProcessMatchingOrg, useProcessStore } from "../../../../../lib/useProcessStore";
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
  type AbdmWorkflowRule,
  type AbhaLink,
} from "../../../../../lib/abdm";
import AbdmNotice, { toProblem, type AbdmProblem } from "../../../../components/abdm/AbdmNotice";
import AbdmRecordsSharedSection from "./AbdmRecordsSharedSection";
import AbdmWhoCanRequestSection from "./AbdmWhoCanRequestSection";
import {
  getAbdmAppointmentWorkflows,
  saveAbdmAppointmentWorkflows,
} from "../../../../../lib/abdm/recordTypesMapping";

interface AbdmConfigDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type AbdmDrawerTab = "setup" | "audit";

const isValidHfrId = (v: string) => /^IN[A-Za-z0-9]{10}$/.test(v.trim());
const isValidPatientName = (v: string) => /^[A-Za-z0-9 ]{0,15}$/.test(v.trim());
const isValidCounterCode = (v: string) => /^[A-Za-z0-9]{1,8}$/.test(v.trim());

const SLIM_INPUT_CLS =
  "w-full h-8 px-2.5 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary transition-colors";
const SLIM_INPUT_ERR_CLS =
  "w-full h-8 px-2.5 rounded-lg border border-danger-500 bg-surface text-xs text-fg outline-none focus:border-danger-600 transition-colors";

export default function AbdmConfigDrawer({ isOpen, onClose }: AbdmConfigDrawerProps) {
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();
  const [whoCanRequestDirty, setWhoCanRequestDirty] = useState(false);
  const handleSafeClose = () => {
    if (
      whoCanRequestDirty &&
      typeof window !== "undefined" &&
      !window.confirm('You have unsaved changes in "Who can request records". Discard changes?')
    ) {
      return;
    }
    onClose();
  };
  const contactCategories = useContactCategories();
  const { processes: allProcesses } = useProcessStore();
  const processes = useMemo(
    () =>
      allProcesses.filter(
        (p) =>
          (!p.entityType || p.entityType === "client") &&
          p.permissions?.canHide !== false &&
          isProcessMatchingOrg(p, activeOrganization)
      ),
    [allProcesses, activeOrganization]
  );
  const { orgId, on } = useAbdm();

  const [locTick, setLocTick] = useState(0);
  useEffect(() => {
    const bump = () => setLocTick((n) => n + 1);
    window.addEventListener("mantra_locations_changed", bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener("mantra_locations_changed", bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  const indiaLocations = useMemo(() => {
    const indianStateHint = (s?: string) =>
      /^(delhi|new delhi|maharashtra|karnataka|tamil nadu|telangana|uttar pradesh|haryana|gujarat|west bengal|rajasthan|kerala|punjab|goa|bihar|odisha|assam|madhya pradesh|andhra pradesh)$/i.test(
        (s || "").trim()
      );
    try {
      const raw = localStorage.getItem(`mantra_org_locations_${activeOrganization.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((loc: any) => {
              const name = String(loc?.name || "").trim();
              if (!name || loc?.type === "online" || name.toLowerCase() === "online") return false;
              return isIndia(loc?.country) || indianStateHint(loc?.state) || isIndia(activeOrganization.country);
            })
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
    return base.filter((l) => l && l.toLowerCase() !== "online");
  }, [activeOrganization.id, activeOrganization.country, activeOrganization.locations, activeOrganization.location, locTick]);

  const [activeTab, setActiveTab] = useState<AbdmDrawerTab>("setup");
  const [expandedLocation, setExpandedLocation] = useState<string | null>(null);
  const [targetCategories, setTargetCategories] = useState<string[]>(() =>
    getAbdmTargetCategories(orgId)
  );
  const [selectedApptWorkflows, setSelectedApptWorkflows] = useState<string[]>(() =>
    getAbdmAppointmentWorkflows(orgId)
  );

  const appointmentWorkflows = useMemo(
    () =>
      allProcesses.filter(
        (p) =>
          p.entityType === "appointment" &&
          p.permissions?.canHide !== false &&
          isProcessMatchingOrg(p, activeOrganization)
      ),
    [allProcesses, activeOrganization]
  );

  useEffect(() => {
    setSelectedApptWorkflows(getAbdmAppointmentWorkflows(orgId));
  }, [orgId]);

  const toggleApptWorkflow = (procId: string) => {
    setSelectedApptWorkflows((prev) => {
      const next = prev.includes(procId) ? prev.filter((id) => id !== procId) : [...prev, procId];
      return saveAbdmAppointmentWorkflows(orgId, next);
    });
  };

  const [facilities, setFacilities] = useState<AbdmFacility[]>([]);
  const [counters, setCounters] = useState<AbdmCounter[]>([]);
  const [links, setLinks] = useState<AbhaLink[]>([]);
  const [auditEvents, setAuditEvents] = useState<AbdmAuditEvent[]>([]);

  // Per-center Part 1 drafts
  const [hipDrafts, setHipDrafts] = useState<Record<string, string>>({});
  const [displayNameDrafts, setDisplayNameDrafts] = useState<Record<string, string>>({});

  // Part 2: Counters & automatic QR map (`location::code` -> dataUrl)
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [simCounter, setSimCounter] = useState<AbdmCounter | null>(null);

  const { processNamesById, stageNamesById } = useMemo(() => {
    const pMap: Record<string, string> = {};
    const sMap: Record<string, string> = {};
    for (const p of processes) {
      pMap[p.id] = p.name;
      for (const st of p.stages) sMap[st.id] = st.name;
    }
    return { processNamesById: pMap, stageNamesById: sMap };
  }, [processes]);
  const [addingCounterLoc, setAddingCounterLoc] = useState<string | null>(null);
  const [newCounterCode, setNewCounterCode] = useState("");
  const [newCounterName, setNewCounterName] = useState("");
  const [newCounterRules, setNewCounterRules] = useState<AbdmWorkflowRule[]>([
    { processId: "", stageId: "" },
  ]);
  const [editingCounter, setEditingCounter] = useState<{
    location: string;
    previousCode: string;
    code: string;
    name: string;
    workflowRules: AbdmWorkflowRule[];
  } | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [problem, setProblem] = useState<AbdmProblem | null>(null);
  const [checkingConn, setCheckingConn] = useState(false);

  const isIndiaOrg =
    indiaLocations.length > 0 || isIndia(activeOrganization.country);
  const [connResult, setConnResult] = useState<{ ok: boolean; message: string } | null>(null);

  const notifySuccess = (msg: string) =>
    toast.success(msg, { position: "bottom-center" });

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
    setAddingCounterLoc(null);
    setEditingCounter(null);
    setConfirmDeleteKey(null);
    setProblem(null);
    setConnResult(null);
    setExpandedLocation((prev) =>
      prev && indiaLocations.includes(prev) ? prev : indiaLocations[0] ?? null
    );
    return abdm.subscribe(load);
  }, [isOpen, load, indiaLocations]);

  const facilityFor = (location: string) =>
    facilities.find((f) => f.location === location);

  const hipFor = (location: string) => facilityFor(location)?.hipId ?? "";
  const displayNameFor = (location: string) => facilityFor(location)?.displayName ?? "";

  const effectiveStatusFor = (location: string): AbdmFacilityStatus => {
    const f = facilityFor(location);
    const hip = (f?.hipId ?? "").trim();
    const disp = (f?.displayName ?? "").trim();
    if (!hip) return "not_set";
    if (!isValidHfrId(hip) || !isValidPatientName(disp)) {
      return "id_saved";
    }
    if (f?.status === "linked") return "linked";
    return "id_saved";
  };

  const rulesForCounter = (c: AbdmCounter): AbdmWorkflowRule[] => {
    if (c.workflowRules && c.workflowRules.length > 0) return c.workflowRules;
    if (c.workflowId) return [{ processId: c.workflowId, stageId: "" }];
    return [];
  };

  // Automatically generate QRs for every counter of Linked centers
  useEffect(() => {
    if (!isOpen) return;
    let live = true;
    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const loc of indiaLocations) {
        if (effectiveStatusFor(loc) !== "linked") continue;
        const hipId = hipFor(loc);
        const locCounters = counters.filter((c) => c.location === loc);
        for (const c of locCounters) {
          const rules = rulesForCounter(c);
          const wfSummary = rules
            .map((r) => (r.stageId ? `${r.processId}:${r.stageId}` : r.processId))
            .join(",");
          const key = `${loc}::${c.code}`;
          const text = `MOCK ABDM QR - facility ${hipId} center ${loc} counter ${c.code}${
            wfSummary ? ` workflows ${wfSummary}` : ""
          }`;
          try {
            next[key] = await QRCode.toDataURL(text, { width: 180 });
          } catch {
            // ignore QR generation error
          }
        }
      }
      if (live) setQrMap(next);
    };
    generateAll();
    return () => {
      live = false;
    };
  }, [isOpen, indiaLocations, facilities, counters]);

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

  const linkedCentersCount = indiaLocations.filter((loc) => effectiveStatusFor(loc) === "linked").length;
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
    notifySuccess(`ABDM applies to: ${safeNext.join(", ")}`);
  };

  const handleTestConnection = async () => {
    setCheckingConn(true);
    setProblem(null);
    try {
      await ensureAbdmEnabled();
      const res = await abdm.checkConnection(orgId);
      setConnResult(res);
      notifySuccess(res.message);
    } catch (error) {
      setProblem(toProblem(error));
    } finally {
      setCheckingConn(false);
    }
  };

  const handleSaveFacility = (location: string, statusOverride?: AbdmFacilityStatus) =>
    run(async () => {
      await ensureAbdmEnabled();
      const hipId = (hipDrafts[location] ?? hipFor(location)).trim().toUpperCase();
      const displayName = (displayNameDrafts[location] ?? displayNameFor(location)).trim();
      if (hipId && !isValidHfrId(hipId)) return;
      if (!isValidPatientName(displayName)) return;
      await abdm.saveFacility(orgId, location, hipId, displayName, statusOverride);
      setHipDrafts((d) => {
        const copy = { ...d };
        delete copy[location];
        return copy;
      });
      setDisplayNameDrafts((d) => {
        const copy = { ...d };
        delete copy[location];
        return copy;
      });
      notifySuccess(
        statusOverride === "linked"
          ? `${location} linked to MantraAssist`
          : `Saved changes for ${location}`
      );
    });

  const handleAddCounter = (location: string) =>
    run(async () => {
      const code = newCounterCode.trim().toUpperCase();
      const name = newCounterName.trim() || code;
      if (!isValidCounterCode(code)) return;
      if (counters.some((c) => c.location === location && c.code.toLowerCase() === code.toLowerCase())) {
        return;
      }
      const cleanRules = newCounterRules.filter((r) => Boolean(r.processId));
      await abdm.addCounter(orgId, {
        code,
        name,
        location,
        workflowId: cleanRules[0]?.processId || undefined,
        workflowRules: cleanRules,
      });
      setNewCounterCode("");
      setNewCounterName("");
      setNewCounterRules([{ processId: "", stageId: "" }]);
      setAddingCounterLoc(null);
      notifySuccess(`Added counter ${code}`);
    });

  const handleUpdateCounter = () =>
    run(async () => {
      if (!editingCounter) return;
      const code = editingCounter.code.trim().toUpperCase();
      const name = editingCounter.name.trim() || code;
      if (!isValidCounterCode(code)) return;
      const cleanRules = editingCounter.workflowRules.filter((r) => Boolean(r.processId));
      await abdm.updateCounter(orgId, editingCounter.location, editingCounter.previousCode, {
        code,
        name,
        location: editingCounter.location,
        workflowId: cleanRules[0]?.processId || undefined,
        workflowRules: cleanRules,
      });
      setEditingCounter(null);
      notifySuccess(`Updated counter ${code}`);
    });

  const handleDeleteCounter = (location: string, code: string) =>
    run(async () => {
      await abdm.deleteCounter(orgId, location, code);
      setConfirmDeleteKey(null);
      notifySuccess(`Deleted counter ${code}`);
    });

  const handlePrintQr = (location: string, counter: AbdmCounter) => {
    const url = qrMap[`${location}::${counter.code}`];
    if (!url) return;
    const win = window.open("", "_blank", "width=420,height=520");
    if (!win) return;
    const title = win.document.createElement("h2");
    title.textContent = `${displayNameFor(location) || location} — ${counter.name} (${counter.code})`;
    const image = win.document.createElement("img");
    image.onload = () => win.print();
    image.src = url;
    win.document.body.append(title, image);
  };

  const handleDownloadQr = (location: string, counter: AbdmCounter) => {
    const url = qrMap[`${location}::${counter.code}`];
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `abdm-qr-${location.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${counter.code.toLowerCase()}.png`;
    link.click();
  };

  const renderWorkflowRulesEditor = (
    rules: AbdmWorkflowRule[],
    onChange: (next: AbdmWorkflowRule[]) => void
  ) => (
    <div className="space-y-2">
      <label className="block text-[11px] font-semibold text-fg-secondary">
        Queue workflows &amp; stages
      </label>
      <div className="space-y-2">
        {rules.map((rule, rIdx) => {
          const proc = processes.find((p) => p.id === rule.processId);
          const stages = proc?.stages ?? [];
          const stage = stages.find((s) => s.id === rule.stageId);
          return (
            <div key={rIdx} className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex-1 min-w-0">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className={proc ? "truncate" : "text-fg-muted truncate"}>
                        {proc ? proc.name : "Select workflow..."}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56 max-h-60 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[700]">
                    {processes.map((p) => (
                      <DropdownMenuItem
                        key={p.id}
                        onClick={() =>
                          onChange(
                            rules.map((r, i) =>
                              i === rIdx
                                ? { processId: p.id, stageId: p.stages[0]?.id ?? "" }
                                : r
                            )
                          )
                        }
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                          rule.processId === p.id
                            ? "bg-primary-50 text-primary-fg-700 font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        {rule.processId === p.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex-1 min-w-0">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      disabled={!proc}
                      className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <span className={stage ? "truncate" : "text-fg-muted truncate"}>
                        {stage ? stage.name : proc ? "Select stage..." : "Select workflow first"}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56 max-h-60 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[700]">
                    {stages.map((st) => (
                      <DropdownMenuItem
                        key={st.id}
                        onClick={() =>
                          onChange(
                            rules.map((r, i) =>
                              i === rIdx ? { ...r, stageId: st.id } : r
                            )
                          )
                        }
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                          rule.stageId === st.id
                            ? "bg-primary-50 text-primary-fg-700 font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate">{st.name}</span>
                        {rule.stageId === st.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {rules.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onChange(rules.filter((_, i) => i !== rIdx))}
                    aria-label="Remove workflow"
                    className="w-8 h-8 rounded-lg border border-line bg-surface hover:bg-danger-50 text-fg-muted hover:text-danger-fg-700 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                {rIdx === rules.length - 1 && (
                  <button
                    type="button"
                    onClick={() => onChange([...rules, { processId: "", stageId: "" }])}
                    aria-label="Add workflow"
                    title="Add workflow"
                    className="w-8 h-8 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-muted hover:text-fg flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const kpiCapsules = useMemo(
    () => [
      {
        id: "status",
        label: "Status",
        value: isReady ? "Ready" : "Setup needed",
        dotColor: isReady ? "var(--success-600, #16A34A)" : "var(--warning-600, #D97706)",
        className: "!min-h-[30px] !py-1 !px-2.5 !rounded-lg [&>span:nth-child(2)]:!text-xs",
      },
      {
        id: "centers",
        label: "India Centers",
        value: `${linkedCentersCount} / ${indiaLocations.length}`,
        icon: <Building2 className="w-3 h-3" />,
        className: "!min-h-[30px] !py-1 !px-2.5 !rounded-lg [&>span:nth-child(2)]:!text-xs",
      },
      {
        id: "counters",
        label: "Counters",
        value: counters.length,
        icon: <QrCode className="w-3 h-3" />,
        className: "!min-h-[30px] !py-1 !px-2.5 !rounded-lg [&>span:nth-child(2)]:!text-xs",
      },
      {
        id: "links",
        label: "Linked ABHAs",
        value: links.length,
        icon: <Users className="w-3 h-3" />,
        className: "!min-h-[30px] !py-1 !px-2.5 !rounded-lg [&>span:nth-child(2)]:!text-xs",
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

  const statusChip = (status: AbdmFacilityStatus) => {
    if (status === "linked") {
      return (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-success-fg-700-alt bg-success-50 border border-success-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            HIP linked
          </span>
          <span className="text-[11px] font-semibold text-success-fg-700-alt bg-success-50 border border-success-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            HIU linked
          </span>
        </div>
      );
    }
    if (status === "id_saved") {
      return (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-warning-fg-800 bg-warning-50 border border-warning-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            ID saved
          </span>
          <span className="text-[11px] font-medium text-fg-muted bg-surface-muted border border-line px-2.5 py-0.5 rounded-full whitespace-nowrap">
            HIU not set up
          </span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-fg-muted bg-surface-muted border border-line px-2.5 py-0.5 rounded-full whitespace-nowrap">
          Not set up
        </span>
        <span className="text-[11px] font-medium text-fg-muted bg-surface-muted border border-line px-2.5 py-0.5 rounded-full whitespace-nowrap">
          HIU not set up
        </span>
      </div>
    );
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={handleSafeClose}
      title="ABDM (Ayushman Bharat Digital Mission)"
      subtitle="NHA M1 integration — contact category routing, Indian HFR centers, Scan & Share QRs, and audit logs"
      icon={<ShieldCheck className="w-5 h-5 text-fg-secondary" />}
      width="max-w-[780px]"
      zIndex={650}
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-surface-subtle/50"
      footer={
        <div className="flex items-center justify-between w-full gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              disabled={checkingConn}
              onClick={handleTestConnection}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingConn ? "animate-spin" : ""}`} />
              <span>{checkingConn ? "Checking..." : "Test Connection"}</span>
            </Button>
            {connResult && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-success-fg-700-alt">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {connResult.message}
              </span>
            )}
          </div>
          <Button variant="primary" size="sm" onClick={onClose}>
            <Check className="w-4 h-4" />
            <span>Done</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4" style={{ fontFamily: "Outfit, sans-serif" }}>
        <AbdmNotice problem={problem} />

        {/* Slim KPI Capsule Strip */}
        <MetricCapsuleRow items={kpiCapsules} gridClassName="grid-cols-1 sm:grid-cols-[1.35fr_1fr_1fr_1fr]" />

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
            <div className="border border-line rounded-xl bg-surface p-4 space-y-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                  MantraAssist Settings
                </span>
                <InfoTooltip text="Choose which contact category opens the ABHA verification/creation popup before the patient form and displays the ABDM / ABHA Details section." />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-fg-secondary">
                    Applies to Contact Category
                  </label>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">
                          {targetCategories.length > 0
                            ? targetCategories.join(", ")
                            : "Select contact category"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64 p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[700]">
                      {contactCategories.map((cat) => {
                        const checked = targetCategories.some(
                          (c) => c.toLowerCase() === cat.toLowerCase()
                        );
                        return (
                          <DropdownMenuItem
                            key={cat}
                            onClick={() => toggleCategory(cat)}
                            className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                              checked
                                ? "bg-primary-50 text-primary-fg-700 font-semibold"
                                : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                          >
                            <span>{cat}</span>
                            {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-fg-secondary">
                    Appointment workflows
                  </label>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className={selectedApptWorkflows.length > 0 ? "truncate" : "text-fg-muted truncate"}>
                          {selectedApptWorkflows.length > 0
                            ? selectedApptWorkflows
                                .map((id) => appointmentWorkflows.find((p) => p.id === id)?.name ?? id)
                                .join(", ")
                            : "None selected"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64 max-h-60 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[700]">
                      {appointmentWorkflows.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-fg-muted">
                          No appointment workflows found
                        </div>
                      ) : (
                        appointmentWorkflows.map((wf) => {
                          const checked = selectedApptWorkflows.includes(wf.id);
                          return (
                            <DropdownMenuItem
                              key={wf.id}
                              onClick={(e) => {
                                e.preventDefault();
                                toggleApptWorkflow(wf.id);
                              }}
                              className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                                checked
                                  ? "bg-primary-50 text-primary-fg-700 font-semibold"
                                  : "text-fg-secondary hover:bg-surface-subtle"
                              }`}
                            >
                              <span className="truncate">{wf.name}</span>
                              {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </DropdownMenuItem>
                          );
                        })
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              <p className="text-[11px] text-fg-muted leading-relaxed">
                When adding a contact in a selected category, MantraAssist opens the ABHA verification/creation popup before the patient form and displays{" "}
                <span className="font-semibold text-fg-secondary">ABDM / ABHA Details</span> as their top draggable overview section.
              </p>
            </div>

            {/* Section 2: Centers & Scan and Share QRs (Accordion, India locations only) */}
            <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                    Centers &amp; Scan and Share QRs
                  </span>
                  <InfoTooltip text="Only locations in India are listed. Configure each center's 12-character HFR Facility ID, patient display name, and counters with workflows." />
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
                <div className="space-y-2.5">
                  {indiaLocations.map((location) => {
                    const isExpanded = expandedLocation === location;
                    const savedHip = hipFor(location);
                    const savedDisplay = displayNameFor(location);
                    const centerStatus = effectiveStatusFor(location);
                    const locCounters = counters.filter((c) => c.location === location);

                    const draftHip = hipDrafts[location] ?? savedHip;
                    const draftDisplay = displayNameDrafts[location] ?? savedDisplay;

                    const hipError =
                      draftHip.trim() && !isValidHfrId(draftHip)
                        ? "Facility ID must be 12 characters starting with IN (e.g. IN0110000123)."
                        : null;
                    const displayError = !isValidPatientName(draftDisplay)
                      ? "Max 15 characters, letters, numbers and spaces only."
                      : null;

                    const isDirty =
                      draftHip.trim() !== savedHip.trim() ||
                      draftDisplay.trim() !== savedDisplay.trim();
                    const canSave = isDirty && !hipError && !displayError;
                    const isLinked = centerStatus === "linked";

                    const missingReasons: string[] = [];
                    if (!savedHip || !isValidHfrId(savedHip)) {
                      missingReasons.push("Save a valid 12-character HFR Facility ID starting with IN");
                    }
                    if (!isValidPatientName(savedDisplay)) {
                      missingReasons.push("Ensure 'Name shown to patients' is valid (max 15 chars, no symbols)");
                    }
                    if (!isLinked) {
                      missingReasons.push("Link this center to MantraAssist to auto-generate Scan & Share QRs");
                    }

                    return (
                      <div
                        key={location}
                        className="border border-line rounded-xl bg-surface overflow-hidden"
                      >
                        {/* Accordion Header */}
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedLocation((prev) => (prev === location ? null : location))
                          }
                          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 bg-surface-subtle/50 hover:bg-surface-subtle transition-colors text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1 flex-wrap">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-fg-muted shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-fg-muted shrink-0" />
                            )}
                            <span className="text-xs font-bold text-fg truncate">
                              {location}
                            </span>
                            {savedHip && (
                              <span className="text-[11px] font-mono text-fg-muted bg-surface border border-line px-2 py-0.5 rounded-md">
                                {savedHip}
                              </span>
                            )}
                            <span className="text-[11px] text-fg-muted">
                              {locCounters.length} {locCounters.length === 1 ? "counter" : "counters"}
                            </span>
                          </div>
                          {statusChip(centerStatus)}
                        </button>

                        {/* Accordion Body */}
                        {isExpanded && (
                          <div className="p-4 border-t border-line-subtle space-y-5">
                            {/* Part 1: Facility Setup (Same Row) */}
                            <div className="space-y-3">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
                                Facility Configuration
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                    HFR Facility ID
                                  </label>
                                  <input
                                    type="text"
                                    value={draftHip}
                                    onChange={(e) =>
                                      setHipDrafts((d) => ({
                                        ...d,
                                        [location]: e.target.value.toUpperCase().slice(0, 12),
                                      }))
                                    }
                                    placeholder="IN0110000123"
                                    maxLength={12}
                                    className={hipError ? SLIM_INPUT_ERR_CLS : SLIM_INPUT_CLS}
                                  />
                                  {hipError && (
                                    <p className="text-[11px] text-danger-fg-600 mt-1">{hipError}</p>
                                  )}
                                </div>

                                <div>
                                  <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-semibold text-fg-secondary">
                                      Name shown to patients
                                    </label>
                                    <span className="text-[10px] text-fg-subtle tabular-nums">
                                      {draftDisplay.length}/15
                                    </span>
                                  </div>
                                  <input
                                    type="text"
                                    value={draftDisplay}
                                    onChange={(e) =>
                                      setDisplayNameDrafts((d) => ({
                                        ...d,
                                        [location]: e.target.value.slice(0, 15),
                                      }))
                                    }
                                    placeholder="Max 15 chars, no symbols"
                                    maxLength={15}
                                    className={displayError ? SLIM_INPUT_ERR_CLS : SLIM_INPUT_CLS}
                                  />
                                  {displayError && (
                                    <p className="text-[11px] text-danger-fg-600 mt-1">{displayError}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2 flex-wrap pt-1">
                                {!isLinked && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={
                                      Boolean(hipError) ||
                                      Boolean(displayError) ||
                                      !isValidHfrId(draftHip)
                                    }
                                    onClick={() => handleSaveFacility(location, "linked")}
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                    <span>Link to MantraAssist (Mock)</span>
                                  </Button>
                                )}

                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={!canSave}
                                  onClick={() => handleSaveFacility(location)}
                                >
                                  Save changes
                                </Button>
                              </div>
                            </div>

                            {/* Part 2: Counters & Auto-Generated QRs */}
                            <div className="border-t border-line-subtle pt-4 space-y-3">
                              <span className="block text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
                                Counters &amp; Scan and Share QRs
                              </span>

                              {!isLinked ? (
                                <div className="rounded-xl border border-warning-200 bg-warning-50 p-3.5 text-xs text-warning-fg-900 space-y-1.5">
                                  <div className="font-semibold flex items-center gap-1.5">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>Complete setup to enable Scan &amp; Share counters</span>
                                  </div>
                                  <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                                    {missingReasons.map((r) => (
                                      <li key={r}>{r}</li>
                                    ))}
                                  </ul>
                                </div>
                              ) : (
                                <div className="space-y-2.5">
                                  {locCounters.length === 0 && addingCounterLoc !== location && (
                                    <div className="rounded-xl border border-dashed border-line bg-surface-subtle/40 p-4 text-center text-xs text-fg-muted">
                                      No counters yet. Click <b>+ Add counter</b> to generate a Scan &amp; Share QR.
                                    </div>
                                  )}

                                  {locCounters.map((counter) => {
                                    const key = `${location}::${counter.code}`;
                                    const qrUrl = qrMap[key];
                                    const cRules = rulesForCounter(counter);
                                    const isEditing =
                                      editingCounter?.location === location &&
                                      editingCounter?.previousCode === counter.code;
                                    const isConfirmDelete = confirmDeleteKey === key;

                                    if (isEditing && editingCounter) {
                                      const editCode = editingCounter.code.trim().toUpperCase();
                                      const editCodeErr = !isValidCounterCode(editCode)
                                        ? "1-8 letters/numbers only."
                                        : locCounters.some(
                                            (c) =>
                                              c.code.toLowerCase() === editCode.toLowerCase() &&
                                              c.code !== editingCounter.previousCode
                                          )
                                        ? "Code already exists in this center."
                                        : null;
                                      return (
                                        <div
                                          key={key}
                                          className="border border-line rounded-xl p-3 bg-surface-subtle/40 space-y-3"
                                        >
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div>
                                              <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                                Counter code
                                              </label>
                                              <input
                                                type="text"
                                                value={editingCounter.code}
                                                onChange={(e) =>
                                                  setEditingCounter({
                                                    ...editingCounter,
                                                    code: e.target.value.toUpperCase().slice(0, 8),
                                                  })
                                                }
                                                maxLength={8}
                                                className={editCodeErr ? SLIM_INPUT_ERR_CLS : SLIM_INPUT_CLS}
                                              />
                                              {editCodeErr && (
                                                <p className="text-[11px] text-danger-fg-600 mt-1">{editCodeErr}</p>
                                              )}
                                            </div>
                                            <div>
                                              <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                                Desk name
                                              </label>
                                              <input
                                                type="text"
                                                value={editingCounter.name}
                                                onChange={(e) =>
                                                  setEditingCounter({
                                                    ...editingCounter,
                                                    name: e.target.value,
                                                  })
                                                }
                                                placeholder="e.g. Reception Desk 1"
                                                className={SLIM_INPUT_CLS}
                                              />
                                            </div>
                                          </div>

                                          {renderWorkflowRulesEditor(
                                            editingCounter.workflowRules,
                                            (next) =>
                                              setEditingCounter({
                                                ...editingCounter,
                                                workflowRules: next,
                                              })
                                          )}

                                          <div className="flex items-center justify-end gap-2">
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              onClick={() => setEditingCounter(null)}
                                            >
                                              Cancel
                                            </Button>
                                            <Button
                                              variant="primary"
                                              size="sm"
                                              disabled={Boolean(editCodeErr)}
                                              onClick={handleUpdateCounter}
                                            >
                                              Save counter
                                            </Button>
                                          </div>
                                        </div>
                                      );
                                    }

                                    return (
                                      <div
                                        key={key}
                                        className="border border-line rounded-xl p-3 bg-surface-subtle/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                      >
                                        <div className="flex items-center gap-3 min-w-0">
                                          {qrUrl ? (
                                            <img
                                              src={qrUrl}
                                              alt={`QR for ${counter.code}`}
                                              className="w-14 h-14 rounded-lg border border-line bg-white p-0.5 shrink-0"
                                            />
                                          ) : (
                                            <div className="w-14 h-14 rounded-lg border border-line bg-surface flex items-center justify-center shrink-0">
                                              <QrCode className="w-5 h-5 text-fg-muted" />
                                            </div>
                                          )}
                                          <div className="min-w-0 space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="text-xs font-bold font-mono text-fg bg-surface border border-line px-2 py-0.5 rounded-md">
                                                {counter.code}
                                              </span>
                                              <span className="text-xs font-semibold text-fg truncate">
                                                {counter.name}
                                              </span>
                                            </div>
                                            {cRules.length > 0 && (
                                              <div className="flex flex-wrap gap-1">
                                                {cRules.map((r, idx) => {
                                                  const p = processes.find((pr) => pr.id === r.processId);
                                                  const st = p?.stages.find((s) => s.id === r.stageId);
                                                  if (!p) return null;
                                                  return (
                                                    <span
                                                      key={idx}
                                                      className="text-[10px] text-fg-muted bg-surface border border-line px-1.5 py-0.5 rounded"
                                                    >
                                                      {p.name}
                                                      {st ? ` · ${st.name}` : ""}
                                                    </span>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>
                                        </div>

                                        {isConfirmDelete ? (
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs text-danger-fg-700 font-medium">
                                              Delete {counter.code}?
                                            </span>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              onClick={() => setConfirmDeleteKey(null)}
                                            >
                                              Cancel
                                            </Button>
                                            <Button
                                              variant="destructive"
                                              size="sm"
                                              onClick={() => handleDeleteCounter(location, counter.code)}
                                            >
                                              Confirm
                                            </Button>
                                          </div>
                                        ) : (
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              disabled={!qrUrl}
                                              onClick={() => handlePrintQr(location, counter)}
                                            >
                                              <Printer className="w-3.5 h-3.5" />
                                              <span>Print</span>
                                            </Button>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              disabled={!qrUrl}
                                              onClick={() => handleDownloadQr(location, counter)}
                                            >
                                              <Download className="w-3.5 h-3.5" />
                                              <span>Download</span>
                                            </Button>
                                            <DropdownMenu>
                                              <DropdownMenuTrigger asChild>
                                                <button
                                                  type="button"
                                                  aria-label={`More actions for counter ${counter.code}`}
                                                  className="w-8 h-8 rounded-lg border border-line bg-surface hover:bg-surface-muted text-fg-secondary flex items-center justify-center cursor-pointer"
                                                >
                                                  <MoreVertical className="w-3.5 h-3.5" />
                                                </button>
                                              </DropdownMenuTrigger>
                                              <DropdownMenuContent align="end" className="w-44 p-1 bg-surface border border-line rounded-xl shadow-lg z-[700]">
                                                {import.meta.env.DEV && (
                                                  <DropdownMenuItem
                                                    onClick={() => setSimCounter(counter)}
                                                    className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-fg rounded-lg cursor-pointer hover:bg-surface-subtle"
                                                  >
                                                    <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                                                    <span>Simulate</span>
                                                    <span className="ml-auto text-[10px] font-mono text-fg-muted px-1 py-0.5 rounded bg-surface-subtle border border-line">
                                                      &lt;/dev&gt;
                                                    </span>
                                                  </DropdownMenuItem>
                                                )}
                                                <DropdownMenuItem
                                                  onClick={() =>
                                                    setEditingCounter({
                                                      location,
                                                      previousCode: counter.code,
                                                      code: counter.code,
                                                      name: counter.name,
                                                      workflowRules:
                                                        cRules.length > 0
                                                          ? cRules
                                                          : [{ processId: "", stageId: "" }],
                                                    })
                                                  }
                                                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-fg rounded-lg cursor-pointer hover:bg-surface-subtle"
                                                >
                                                  <Edit2 className="w-3.5 h-3.5" />
                                                  <span>Edit</span>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                  onClick={() => setConfirmDeleteKey(key)}
                                                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-danger-fg-700 rounded-lg cursor-pointer hover:bg-danger-50"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                  <span>Delete</span>
                                                </DropdownMenuItem>
                                              </DropdownMenuContent>
                                            </DropdownMenu>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}

                                  {/* Add counter inline form */}
                                  {addingCounterLoc === location && (() => {
                                    const cleanCode = newCounterCode.trim().toUpperCase();
                                    const addCodeErr =
                                      cleanCode.length > 0 && !isValidCounterCode(cleanCode)
                                        ? "1-8 letters/numbers only."
                                        : locCounters.some(
                                            (c) => c.code.toLowerCase() === cleanCode.toLowerCase()
                                          )
                                        ? "Counter code already exists in this center."
                                        : null;
                                    return (
                                      <div className="border border-line rounded-xl p-3 bg-surface-subtle/40 space-y-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                          <div>
                                            <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                              Counter code
                                            </label>
                                            <input
                                              type="text"
                                              value={newCounterCode}
                                              onChange={(e) =>
                                                setNewCounterCode(e.target.value.toUpperCase().slice(0, 8))
                                              }
                                              placeholder="e.g. REG1"
                                              maxLength={8}
                                              className={addCodeErr ? SLIM_INPUT_ERR_CLS : SLIM_INPUT_CLS}
                                            />
                                            {addCodeErr && (
                                              <p className="text-[11px] text-danger-fg-600 mt-1">{addCodeErr}</p>
                                            )}
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                              Desk name
                                            </label>
                                            <input
                                              type="text"
                                              value={newCounterName}
                                              onChange={(e) => setNewCounterName(e.target.value)}
                                              placeholder="e.g. Front Desk"
                                              className={SLIM_INPUT_CLS}
                                            />
                                          </div>
                                        </div>

                                        {renderWorkflowRulesEditor(newCounterRules, setNewCounterRules)}

                                        <div className="flex items-center justify-end gap-2">
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setAddingCounterLoc(null)}
                                          >
                                            Cancel
                                          </Button>
                                          <Button
                                            variant="primary"
                                            size="sm"
                                            disabled={!cleanCode || Boolean(addCodeErr)}
                                            onClick={() => handleAddCounter(location)}
                                          >
                                            Add counter
                                          </Button>
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {addingCounterLoc !== location && (
                                    <div className="flex justify-end pt-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAddingCounterLoc(location);
                                          setNewCounterCode("");
                                          setNewCounterName("");
                                          setNewCounterRules([{ processId: "", stageId: "" }]);
                                        }}
                                        className="text-xs font-semibold text-fg-muted hover:text-fg inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add counter</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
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

            {on && isIndiaOrg && (
              <>
                <AbdmRecordsSharedSection orgId={orgId} />
                <AbdmWhoCanRequestSection orgId={orgId} onDirtyChange={setWhoCanRequestDirty} />
              </>
            )}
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
      {simCounter && (
        <CounterScanSimulatorModal
          isOpen={Boolean(simCounter)}
          onClose={() => setSimCounter(null)}
          orgId={orgId}
          counter={simCounter}
          processNamesById={processNamesById}
          stageNamesById={stageNamesById}
        />
      )}
    </DrawerShell>
  );
}
