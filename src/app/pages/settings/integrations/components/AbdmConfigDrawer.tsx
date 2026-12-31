import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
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
import PageTopBar from "../../../../components/layout/PageTopBar";
import MetricCapsuleRow from "../../../../components/ui/MetricCapsuleRow";
import { TableComponent, type TableColumn, type TableRowAction } from "../../../../components/ui/TableComponent";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import { CounterScanSimulatorModal } from "../../../../components/abdm/ScanSimulator";
import { FacilityLinkDrawer } from "../../../../components/abdm/FacilityLinkDrawer";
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
  getAllFacilityRegistrations,
  getCenterStatuses,
  getFacilityRegistration,
  isAbdmOn,
  isIndia,
  M4_STORE_EVENT,
  setAbdmTargetCategories,
  type CenterM4Status,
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
import AbdmHprSection from "./AbdmHprSection";
import {
  getAbdmAppointmentWorkflows,
  saveAbdmAppointmentWorkflows,
} from "../../../../../lib/abdm/recordTypesMapping";

interface AbdmConfigDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type AbdmDrawerTab = "general" | "facilities" | "hprs" | "records_shared" | "who_can_request" | "audit";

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

  const [activeTab, setActiveTab] = useState<AbdmDrawerTab>("general");
  const [facilitySearch, setFacilitySearch] = useState("");
  const [detailFacilityLocation, setDetailFacilityLocation] = useState<string | null>(null);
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

  const indiaLocationOptions = useMemo(() => {
    const indianStateHint = (s?: string) =>
      /^(delhi|new delhi|maharashtra|karnataka|tamil nadu|telangana|uttar pradesh|haryana|gujarat|west bengal|rajasthan|kerala|punjab|goa|bihar|odisha|assam|madhya pradesh|andhra pradesh)$/i.test(
        (s || "").trim()
      );
    const dayMap: Record<string, string> = {
      mon: "Mon", monday: "Mon",
      tue: "Tue", tuesday: "Tue",
      wed: "Wed", wednesday: "Wed",
      thu: "Thu", thursday: "Thu",
      fri: "Fri", friday: "Fri",
      sat: "Sat", saturday: "Sat",
      sun: "Sun", sunday: "Sun",
    };
    const extractSchedule = (loc: any): { workingDays?: string[]; openingHours?: string } => {
      if (Array.isArray(loc?.workingDays) && loc.workingDays.length > 0) {
        return { workingDays: loc.workingDays, openingHours: loc.openingHours };
      }
      const wh = loc?.workingHours;
      if (wh && typeof wh === "object" && !Array.isArray(wh)) {
        const days: string[] = [];
        let hours: string | undefined;
        for (const [k, v] of Object.entries<any>(wh)) {
          const short = dayMap[k.toLowerCase()];
          if (!short) continue;
          const isOpen = v?.enabled ?? v?.isOpen ?? v?.open ?? true;
          if (isOpen) {
            days.push(short);
            if (!hours) {
              const s = v?.start ?? v?.from ?? (typeof v?.open === "string" ? v.open : undefined);
              const e = v?.end ?? v?.to ?? v?.close;
              if (s && e) hours = `${s} - ${e}`;
            }
          }
        }
        if (days.length > 0) return { workingDays: days, openingHours: hours };
      }
      if (Array.isArray(loc?.daysOff)) {
        const off = new Set(loc.daysOff.map((d: string) => dayMap[String(d).toLowerCase()] || d));
        return {
          workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].filter((d) => !off.has(d)),
        };
      }
      return {};
    };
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
            .map((loc: any, idx: number) => {
              const sched = extractSchedule(loc);
              return {
                id: String(loc?.id || `loc-${idx + 1}`),
                name: String(loc?.name || "").trim(),
                address: String(loc?.addressLine1 || loc?.address || "").trim() || undefined,
                city: String(loc?.district || loc?.city || "").trim() || undefined,
                state: String(loc?.state || "").trim() || undefined,
                zip: String(loc?.pincode || loc?.zip || "").trim() || undefined,
                phone: String(loc?.phone || "").trim() || undefined,
                email: String(loc?.email || "").trim() || undefined,
                workingDays: sched.workingDays,
                openingHours: sched.openingHours,
              };
            })
            .filter((x: { id: string; name: string }) => Boolean(x.name));
        }
      }
    } catch {
      // fall back
    }
    return indiaLocations.map((name, idx) => ({ id: `loc-${idx + 1}`, name }));
  }, [activeOrganization.id, activeOrganization.country, indiaLocations, locTick]);

  // Part 2: Counters & automatic QR map (`location::code` -> dataUrl)
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [simCounter, setSimCounter] = useState<AbdmCounter | null>(null);
  const [linkDrawerState, setLinkDrawerState] = useState<{
    locationName?: string;
    initialView: "search" | "register" | "status";
  } | null>(null);
  const [, setM4Tick] = useState(0);
  const navigate = useNavigate();
  const abdmM4Enabled = on;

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
    const unsubAbdm = abdm.subscribe(load);
    const onM4 = () => setM4Tick((t) => t + 1);
    window.addEventListener(M4_STORE_EVENT, onM4);
    return () => {
      unsubAbdm();
      window.removeEventListener(M4_STORE_EVENT, onM4);
    };
  }, [isOpen, load, indiaLocations]);

  // Sync renamed locations using stable locationId when mantra_org_locations_<orgId> changes
  useEffect(() => {
    if (!isOpen || facilities.length === 0 || indiaLocationOptions.length === 0) return;
    let renamed = false;
    (async () => {
      for (const fac of facilities) {
        if (!fac.locationId) continue;
        const match = indiaLocationOptions.find((l) => l.id === fac.locationId);
        if (match && match.name !== fac.location) {
          await abdm.renameLocation(orgId, fac.location, match.name);
          renamed = true;
        }
      }
      if (renamed) await load();
    })();
  }, [isOpen, facilities, indiaLocationOptions, orgId, load]);

  const savedFacilityLocations = useMemo(() => {
    return facilities
      .filter((f) => Boolean(f.hipId) || counters.some((c) => c.location === f.location))
      .map((f) => f.location);
  }, [facilities, counters]);

  const pendingRegistrations = useMemo(() => {
    const all = getAllFacilityRegistrations(orgId);
    const savedSet = new Set(savedFacilityLocations.map((l) => l.toLowerCase()));
    return Object.values(all).filter(
      (r) =>
        (r.status === "draft" || r.status === "submitted" || r.status === "rejected") &&
        !savedSet.has(r.location.toLowerCase())
    );
  }, [orgId, savedFacilityLocations]);

  const usedFacilityLocations = useMemo(() => {
    const all = getAllFacilityRegistrations(orgId);
    return Array.from(
      new Set([
        ...savedFacilityLocations,
        ...Object.values(all).map((r) => r.location),
      ])
    );
  }, [orgId, savedFacilityLocations]);

  const handleLinkCardRole = async (location: string, role: "HIP" | "HIU", displayName: string) => {
    setProblem(null);
    const cleanDisp = displayName.trim();
    if (!isValidPatientName(cleanDisp)) {
      setProblem({
        message: "Name shown to patients must be 1–15 characters, letters, numbers and spaces only.",
      });
      return;
    }
    const m4Reg = getFacilityRegistration(orgId, location);
    if (m4Reg && m4Reg.status === "approved" && m4Reg.facilityId) {
      const res = await abdm.linkFacilityRole(orgId, location, role, cleanDisp);
      if (!res.ok) {
        const msg = (res as { ok: false; message: string }).message;
        setProblem({ message: msg });
        toast.error(msg);
        return;
      }
      if (role === "HIP") {
        await abdm.saveFacility(orgId, location, m4Reg.facilityId, cleanDisp, "linked");
      }
      await load();
      toast.success(`Facility linked as ${role}.`);
      return;
    }
    // Legacy facility without M4 registration record
    const fac = facilityFor(location);
    if (!fac?.hipId) return;
    await ensureAbdmEnabled();
    await abdm.saveFacility(orgId, location, fac.hipId, cleanDisp, role === "HIP" ? "linked" : fac.status);
    await load();
    toast.success(`Facility linked as ${role}.`);
  };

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
      for (const loc of savedFacilityLocations) {
        const m4Reg = getFacilityRegistration(orgId, loc);
        if (effectiveStatusFor(loc) !== "linked" && !m4Reg?.hipLinked) continue;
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
  }, [isOpen, savedFacilityLocations, facilities, counters]);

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

  interface FacilityTableRow {
    id: string;
    location: string;
    facilityName: string;
    hipId: string;
    displayName: string;
    countersCount: number;
    kind: "saved" | "draft" | "submitted" | "rejected";
    trackingId?: string;
    isHipLinked: boolean;
    isHiuLinked: boolean;
    hipLinkError?: string;
    hiuLinkError?: string;
    statuses: CenterM4Status[];
  }

  const facilityRows = useMemo<FacilityTableRow[]>(() => {
    const savedRows: FacilityTableRow[] = savedFacilityLocations.map((loc) => {
      const fac = facilities.find((f) => f.location === loc);
      const m4Reg = getFacilityRegistration(orgId, loc);
      const hipId = fac?.hipId ?? "";
      const disp = fac?.displayName ?? "";
      const isHipLinked = Boolean(m4Reg?.hipLinked) || fac?.status === "linked";
      const isHiuLinked = Boolean(m4Reg?.hiuLinked);
      const statuses: CenterM4Status[] =
        isHipLinked || isHiuLinked
          ? [
              ...(isHipLinked ? (["HIP linked"] as const) : []),
              ...(isHiuLinked ? (["HIU linked"] as const) : []),
            ]
          : getCenterStatuses(m4Reg);
      return {
        id: `saved-${loc}`,
        location: loc,
        facilityName: m4Reg?.name || loc,
        hipId,
        displayName: disp,
        countersCount: counters.filter((c) => c.location === loc).length,
        kind: "saved",
        trackingId: m4Reg?.trackingId,
        isHipLinked,
        isHiuLinked,
        hipLinkError: m4Reg?.hipLinkError,
        hiuLinkError: m4Reg?.hiuLinkError,
        statuses,
      };
    });

    const regRows: FacilityTableRow[] = pendingRegistrations.map((reg) => ({
      id: `reg-${reg.location}`,
      location: reg.location,
      facilityName: reg.name || reg.location,
      hipId: reg.facilityId || "",
      displayName: reg.patientDisplayName || "",
      countersCount: 0,
      kind: reg.status as "draft" | "submitted" | "rejected",
      trackingId: reg.trackingId,
      isHipLinked: false,
      isHiuLinked: false,
      statuses: getCenterStatuses(reg),
    }));

    const q = facilitySearch.trim().toLowerCase();
    const combined = [...regRows, ...savedRows];
    if (!q) return combined;
    return combined.filter(
      (r) =>
        r.location.toLowerCase().includes(q) ||
        r.facilityName.toLowerCase().includes(q) ||
        r.hipId.toLowerCase().includes(q) ||
        r.statuses.some((s) => s.toLowerCase().includes(q))
    );
  }, [savedFacilityLocations, pendingRegistrations, facilities, counters, orgId, facilitySearch]);

  const facilityColumns = useMemo<TableColumn<FacilityTableRow>[]>(
    () => [
      {
        id: "location",
        header: "Facility / Location",
        render: (row) => (
          <div className="min-w-0">
            <div className="text-xs font-bold text-fg truncate">{row.location}</div>
            {row.facilityName && row.facilityName !== row.location && (
              <div className="text-[11px] text-fg-muted truncate">{row.facilityName}</div>
            )}
          </div>
        ),
      },
      {
        id: "hipId",
        header: "HFR Facility ID",
        render: (row) => (
          <span className="text-xs font-mono text-fg-secondary">
            {row.hipId || (row.trackingId ? row.trackingId : "—")}
          </span>
        ),
      },
      {
        id: "displayName",
        header: "Patient Display Name",
        render: (row) => (
          <span className="text-xs text-fg-secondary">{row.displayName || "—"}</span>
        ),
      },
      {
        id: "statuses",
        header: "Status",
        render: (row) => (
          <div className="flex items-center gap-1 flex-wrap">
            {row.statuses.map((st) => (
              <span
                key={st}
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                  st === "HIP linked" || st === "HIU linked"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : st === "Rejected"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : st === "Submitted" || st === "Registration draft"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-surface text-fg-muted border-line"
                }`}
              >
                {st}
              </span>
            ))}
            {row.hipLinkError && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap bg-red-50 text-red-700 border-red-200">
                HIP failed
              </span>
            )}
            {row.hiuLinkError && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap bg-red-50 text-red-700 border-red-200">
                HIU failed
              </span>
            )}
          </div>
        ),
      },
      {
        id: "counters",
        header: "Counters",
        align: "right",
        render: (row) => (
          <span className="text-xs text-fg-muted tabular-nums">{row.countersCount}</span>
        ),
      },
    ],
    []
  );

  const facilityRowActions = useMemo<(row: FacilityTableRow) => TableRowAction<FacilityTableRow>[]>(
    () => (row) => {
      if (row.kind === "draft") {
        return [
          {
            label: "Continue",
            onClick: (r) => setLinkDrawerState({ locationName: r.location, initialView: "register" }),
          },
        ];
      }
      if (row.kind === "submitted") {
        return [
          {
            label: "Check status",
            onClick: (r) => setLinkDrawerState({ locationName: r.location, initialView: "status" }),
          },
        ];
      }
      if (row.kind === "rejected") {
        return [
          {
            label: "Edit",
            onClick: (r) => setLinkDrawerState({ locationName: r.location, initialView: "register" }),
          },
        ];
      }
      return [
        {
          label: "View details",
          onClick: (r) => setDetailFacilityLocation(r.location),
        },
        {
          label: "Retry HIP",
          hidden: (r) => !r.hipLinkError || r.isHipLinked,
          onClick: (r) =>
            handleLinkCardRole(
              r.location,
              "HIP",
              displayNameDrafts[r.location] ?? r.displayName ?? r.location.slice(0, 15)
            ),
        },
        {
          label: "Retry HIU",
          hidden: (r) => !r.hiuLinkError || r.isHiuLinked,
          onClick: (r) =>
            handleLinkCardRole(
              r.location,
              "HIU",
              displayNameDrafts[r.location] ?? r.displayName ?? r.location.slice(0, 15)
            ),
        },
      ];
    },
    [displayNameDrafts]
  );

  const tabs: { id: AbdmDrawerTab; label: string }[] = [
    { id: "general", label: "General" },
    { id: "facilities", label: `Facilities (${facilityRows.length})` },
    ...(on && isIndiaOrg
      ? [
          { id: "hprs" as const, label: "HPRs" },
          { id: "records_shared" as const, label: "Records Shared" },
          { id: "who_can_request" as const, label: "Who Can Request" },
        ]
      : []),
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
        <div className="flex items-center gap-1 border-b border-line pb-0 flex-wrap">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-px whitespace-nowrap shrink-0 ${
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

        {activeTab === "general" && (
          <div className="space-y-4">
            <p className="text-xs text-fg-muted">
              Choose which contact category and appointment workflow trigger ABHA verification and display the ABDM / ABHA Details section.
            </p>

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
                          <span className="truncate">{cat}</span>
                          {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-fg-secondary">
                  Appointment Workflow
                </label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">
                        {selectedApptWorkflows.length > 0
                          ? `${selectedApptWorkflows.length} workflow${selectedApptWorkflows.length > 1 ? "s" : ""} selected`
                          : "Select appointment workflow"}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64 p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[700]">
                    {appointmentWorkflows.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-fg-muted">
                        No appointment workflows found.
                      </div>
                    ) : (
                      appointmentWorkflows.map((wf) => {
                        const checked = selectedApptWorkflows.includes(wf.id);
                        return (
                          <DropdownMenuItem
                            key={wf.id}
                            onClick={() => toggleApptWorkflow(wf.id)}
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
        )}

        {activeTab === "facilities" && (
          <div className="space-y-3">
            <p className="text-xs text-fg-muted">
              Add your ABDM Health Facility Registry (HFR) facilities, manage HIP/HIU linking, and configure Scan &amp; Share counter QRs.
            </p>
            <PageTopBar
              searchQuery={facilitySearch}
              onSearchChange={setFacilitySearch}
              searchPlaceholder="Search facilities by location, HFR ID, or status..."
              primaryAction={{
                label: "Add facility",
                icon: <Plus className="w-4 h-4" />,
                onClick: () => setLinkDrawerState({ initialView: "search" }),
              }}
            />

            <TableComponent
              data={facilityRows}
              columns={facilityColumns}
              getRowId={(row) => row.id}
              enableSelection={false}
              actionIcon="menu"
              rowActions={facilityRowActions}
              onRowClick={(row) => {
                if (row.kind === "draft") {
                  setLinkDrawerState({ locationName: row.location, initialView: "register" });
                } else if (row.kind === "submitted") {
                  setLinkDrawerState({ locationName: row.location, initialView: "status" });
                } else if (row.kind === "rejected") {
                  setLinkDrawerState({ locationName: row.location, initialView: "register" });
                } else {
                  setDetailFacilityLocation(row.location);
                }
              }}
              emptyMessage="No facility added yet"
            />
          </div>
        )}

        {activeTab === "hprs" && on && isIndiaOrg && (
          <div>
            <AbdmHprSection orgId={orgId} />
          </div>
        )}

        {activeTab === "records_shared" && on && isIndiaOrg && (
          <div>
            <AbdmRecordsSharedSection orgId={orgId} />
          </div>
        )}

        {activeTab === "who_can_request" && on && isIndiaOrg && (
          <div>
            <AbdmWhoCanRequestSection orgId={orgId} onDirtyChange={setWhoCanRequestDirty} />
          </div>
        )}

        {activeTab === "audit" && (
          <div className="space-y-3">
            <p className="text-xs text-fg-muted">
              Review ABDM consent, linking, and verification audit events for this organization.
            </p>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                <Lock className="w-3.5 h-3.5" />
                <span>Data Privacy &amp; NHA M1 Safeguards</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-fg-muted">
                <div className="flex items-start gap-2 rounded-lg bg-surface p-2.5 border border-line-subtle">
                  <FileCheck2 className="w-3.5 h-3.5 text-success-fg-700-alt shrink-0 mt-0.5" />
                  <span>Consent version 1.4 is recorded before every Aadhaar OTP enrollment request.</span>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-surface p-2.5 border border-line-subtle">
                  <ShieldCheck className="w-3.5 h-3.5 text-success-fg-700-alt shrink-0 mt-0.5" />
                  <span>Aadhaar numbers and OTPs are never persisted in storage or audit logs.</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                <Lock className="w-3.5 h-3.5" />
                <span>Data Privacy &amp; NHA M1 Safeguards</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-fg-muted">
                <div className="flex items-start gap-2 rounded-lg bg-surface p-2.5 border border-line-subtle">
                  <FileCheck2 className="w-3.5 h-3.5 text-success-fg-700-alt shrink-0 mt-0.5" />
                  <span>Consent version 1.4 is recorded before every Aadhaar OTP enrollment request.</span>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-surface p-2.5 border border-line-subtle">
                  <ShieldCheck className="w-3.5 h-3.5 text-success-fg-700-alt shrink-0 mt-0.5" />
                  <span>Aadhaar numbers and OTPs are never persisted in storage or audit logs.</span>
                </div>
              </div>
            </div>

            <TableComponent
              data={auditEvents}
              columns={auditColumns}
              getRowId={(row) => row.id}
              emptyMessage="No ABDM audit events recorded yet for this organization."
            />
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
      {detailFacilityLocation && (() => {
        const location = detailFacilityLocation;
        const savedHip = hipFor(location);
        const savedDisplay = displayNameFor(location);
        const centerStatus = effectiveStatusFor(location);
        const m4Reg = getFacilityRegistration(orgId, location);
        const isHipLinked = Boolean(m4Reg?.hipLinked) || centerStatus === "linked";
        const isHiuLinked = Boolean(m4Reg?.hiuLinked);
        const locCounters = counters.filter((c) => c.location === location);
        const draftDisplay = displayNameDrafts[location] ?? savedDisplay;
        const displayError = !isValidPatientName(draftDisplay)
          ? "Max 15 characters, letters, numbers and spaces only."
          : null;
        const isDirty = draftDisplay.trim() !== savedDisplay.trim();

        return (
          <DrawerShell
            isOpen={Boolean(detailFacilityLocation)}
            onClose={() => setDetailFacilityLocation(null)}
            zIndex={700}
            title={location}
            subtitle={savedHip ? `HFR Facility ID: ${savedHip}` : "ABDM Facility Details"}
            icon={<Building2 className="w-4 h-4" />}
            width="max-w-2xl"
            footer={
              <div className="flex justify-end w-full">
                <Button variant="outline" size="sm" onClick={() => setDetailFacilityLocation(null)}>
                  Close
                </Button>
              </div>
            }
          >
            <div className="space-y-5">
              {/* Facility Configuration */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                      HFR Facility ID
                    </label>
                    <div className="h-8 px-2.5 rounded-lg border border-line bg-surface-subtle/50 flex items-center text-xs font-mono text-fg">
                      {savedHip || "Not linked to HFR"}
                    </div>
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

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                        isHipLinked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : m4Reg?.hipLinkError
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-surface-subtle text-fg-muted border-line"
                      }`}
                    >
                      {isHipLinked ? "HIP linked" : m4Reg?.hipLinkError ? "HIP failed" : "HIP not linked"}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                        isHiuLinked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : m4Reg?.hiuLinkError
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-surface-subtle text-fg-muted border-line"
                      }`}
                    >
                      {isHiuLinked ? "HIU linked" : m4Reg?.hiuLinkError ? "HIU failed" : "HIU not linked"}
                    </span>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!isDirty || Boolean(displayError)}
                    onClick={() => handleSaveFacility(location)}
                  >
                    Save changes
                  </Button>
                </div>

                {(m4Reg?.hipLinkError || m4Reg?.hiuLinkError) && (
                  <div className="space-y-2 pt-1">
                    {m4Reg?.hipLinkError && !isHipLinked && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-xs text-red-800">{m4Reg.hipLinkError}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleLinkCardRole(location, "HIP", draftDisplay)}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry HIP</span>
                        </Button>
                      </div>
                    )}
                    {m4Reg?.hiuLinkError && !isHiuLinked && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-xs text-red-800">{m4Reg.hiuLinkError}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleLinkCardRole(location, "HIU", draftDisplay)}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry HIU</span>
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Counters & Scan and Share QRs */}
              <div className="border-t border-line-subtle pt-4 space-y-3">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
                  Counters &amp; Scan and Share QRs
                </span>

                {!isHipLinked ? (
                  <div className="rounded-xl border border-warning-200 bg-warning-50 p-3.5 text-xs text-warning-fg-900">
                    Link this facility as <b>HIP</b> above to add Scan &amp; Share counters and generate QRs.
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
                                    setEditingCounter((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            code: e.target.value.toUpperCase().slice(0, 8),
                                          }
                                        : prev
                                    )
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
                                    setEditingCounter((prev) =>
                                      prev ? { ...prev, name: e.target.value } : prev
                                    )
                                  }
                                  placeholder="Front Desk"
                                  className={SLIM_INPUT_CLS}
                                />
                              </div>
                            </div>

                            {renderWorkflowRulesEditor(
                              editingCounter.workflowRules,
                              (next) =>
                                setEditingCounter((prev) =>
                                  prev ? { ...prev, workflowRules: next } : prev
                                )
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
                                disabled={Boolean(editCodeErr) || !editCode}
                                onClick={handleSaveEditCounter}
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
                          className="flex flex-wrap items-center justify-between gap-3 border border-line rounded-xl p-3 bg-surface"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {qrUrl ? (
                              <img
                                src={qrUrl}
                                alt={`QR ${counter.code}`}
                                className="w-12 h-12 rounded-lg border border-line shrink-0 bg-white"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg border border-line bg-surface-subtle flex items-center justify-center shrink-0">
                                <QrCode className="w-4 h-4 text-fg-muted" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono font-bold bg-surface-subtle border border-line px-1.5 py-0.5 rounded">
                                  {counter.code}
                                </span>
                                <span className="text-xs font-bold text-fg truncate">
                                  {counter.name}
                                </span>
                              </div>
                            </div>
                          </div>

                          {isConfirmDelete ? (
                            <div className="flex items-center gap-1.5">
                              <Button variant="outline" size="sm" onClick={() => setConfirmDeleteKey(null)}>
                                Cancel
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                className="!bg-danger-600 hover:!bg-danger-700 !text-white"
                                onClick={() => handleDeleteCounter(location, counter.code)}
                              >
                                Delete
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <Button variant="outline" size="sm" disabled={!qrUrl} onClick={() => handlePrintQr(location, counter)}>
                                <Printer className="w-3.5 h-3.5" />
                                <span>Print</span>
                              </Button>
                              <Button variant="outline" size="sm" disabled={!qrUrl} onClick={() => handleDownloadQr(location, counter)}>
                                <Download className="w-3.5 h-3.5" />
                                <span>Download</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label="Edit counter"
                                onClick={() =>
                                  setEditingCounter({
                                    location,
                                    previousCode: counter.code,
                                    code: counter.code,
                                    name: counter.name,
                                    workflowRules:
                                      cRules.length > 0 ? cRules : [{ processId: "", stageId: "" }],
                                  })
                                }
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => setConfirmDeleteKey(key)}>
                                <Trash2 className="w-3.5 h-3.5 text-danger-fg-700" />
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {addingCounterLoc === location ? (() => {
                      const cleanCode = newCounterCode.trim().toUpperCase();
                      const addCodeErr =
                        cleanCode.length > 0 && !isValidCounterCode(cleanCode)
                          ? "1-8 letters/numbers only."
                          : locCounters.some((c) => c.code.toLowerCase() === cleanCode.toLowerCase())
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
                                onChange={(e) => setNewCounterCode(e.target.value.toUpperCase().slice(0, 8))}
                                placeholder="e.g. REG1"
                                maxLength={8}
                                className={addCodeErr ? SLIM_INPUT_ERR_CLS : SLIM_INPUT_CLS}
                              />
                              {addCodeErr && <p className="text-[11px] text-danger-fg-600 mt-1">{addCodeErr}</p>}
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
                            <Button variant="outline" size="sm" onClick={() => setAddingCounterLoc(null)}>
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
                    })() : (
                      <div className="flex justify-end pt-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAddingCounterLoc(location);
                            setNewCounterCode("");
                            setNewCounterName("");
                            setNewCounterRules([{ processId: "", stageId: "" }]);
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add counter</span>
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </DrawerShell>
        );
      })()}
      {linkDrawerState && (
        <FacilityLinkDrawer
          isOpen={Boolean(linkDrawerState)}
          onClose={() => setLinkDrawerState(null)}
          orgId={orgId}
          locationName={linkDrawerState.locationName}
          initialView={linkDrawerState.initialView}
          availableLocations={indiaLocationOptions}
          usedLocations={usedFacilityLocations}
          onOpenTeam={() => {
            setLinkDrawerState(null);
            onClose();
            navigate("/settings/team");
          }}
          onChanged={async (updated) => {
            if (updated.facilityId && updated.location) {
              const disp = (
                updated.patientDisplayName ||
                displayNameDrafts[updated.location] ||
                displayNameFor(updated.location) ||
                updated.location.slice(0, 15)
              ).slice(0, 15);
              await ensureAbdmEnabled();
              await abdm.saveFacility(
                orgId,
                updated.location,
                updated.facilityId,
                disp,
                updated.hipLinked ? "linked" : "id_saved",
                undefined,
                undefined,
                updated.locationId
              );
              if (updated.hipError || updated.hiuError) {
                setProblem({
                  message: [updated.hipError, updated.hiuError].filter(Boolean).join(" "),
                });
              }
              setExpandedLocation(updated.location);
              await load();
            } else {
              setM4Tick((t) => t + 1);
            }
          }}
        />
      )}
    </DrawerShell>
  );
}
