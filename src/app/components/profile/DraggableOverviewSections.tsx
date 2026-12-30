import React, { useState, useMemo, useEffect } from "react";
import {
  GripVertical,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  User,
  Briefcase,
  Workflow,
  Layers,
  FileText,
  Settings as SettingsIcon,
  Globe,
  MapPin,
  Mail,
  Phone,
  PhoneOutgoing,
  Calendar,
  Copy,
  ChevronDown,
  Sparkles,
  Shield,
  Tag,
  FolderPlus,
  Star,
  Link as LinkIcon,
  ExternalLink,
  Paperclip,
  Clock,
  DollarSign,
  Table as TableIcon,
  PanelRight,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  PenTool,
  Eraser,
  Eye,
  EyeOff,
  Sliders,
  SlidersHorizontal,
  RotateCcw,
  Grid2X2,
  Grid3X3,
  Building2,
  Users,
  Download,
} from "lucide-react";
import { Modal } from "../ui/Modal";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { useFieldRegistry, FieldDefinition, SectionDefinition, FieldModule, isFieldMatchingOrg, isSectionMatchingOrg, isProcessMatchingAssignment, SectionPermissions, ScopingRule, CURRENCY_SYMBOLS, FIELD_REGISTRY_EVENT, SECTION_REGISTRY_EVENT } from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredProcesses, Process, PROCESS_STORE_EVENT, DEFAULT_ENTITY_PROCESSES } from "../../../lib/useProcessStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { SelectFieldsModal, CreateFieldModal } from "../help/FieldManager";
import { AdminSectionDrawer } from "../../pages/admin/components/AdminSectionDrawer";
import { AdminFieldDrawer } from "../../pages/admin/components/AdminFieldDrawer";
import { InfoTooltip } from "../help/InfoTooltip";
import ChooseLayoutControl from "../common/ChooseLayoutControl";
import {
  LayoutEntity,
  isOrgAdminRole,
  resolveEffectiveLayout,
} from "../../../lib/layoutTemplatesStore";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import { RichTextEditor } from "../fields/RichTextEditor";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export interface OverviewSection {
  id: string;
  title: string;
  description?: string;
  iconName?: "user" | "briefcase" | "workflow" | "layers" | "file-text" | "settings" | "sparkles" | "shield" | "tag" | "table" | "list" | "calendar" | "phone";
  isCustom?: boolean;
  /** "Field settings" visibility rule for the whole section (lib/fieldVisibility). */
  visibleWhen?: import("../../../lib/fieldVisibility").VisibleWhen;
  fieldKeys: string[];
  hiddenFieldKeys?: string[];
  fieldWidths?: Record<string, "full" | "half">;
  requiredFieldKeys?: string[];
  gridColumns?: number;
  showAsDropdown?: boolean;
  lockedCollapsed?: boolean;
  permissions?: SectionPermissions;
  processIds?: string[];
  scopingRules?: ScopingRule[];
  module?: FieldModule;
  source?: "system" | "custom" | "template";
  industryCategory?: string;
  industry?: string;
  locations?: string[];
  required?: boolean;
  requiredStages?: string[];
  showAlways?: boolean;
  userVisibility?: boolean;
  visibleToUserIds?: string[];
  isReusable?: boolean;
  reusableModules?: FieldModule[];
}

export interface DraggableOverviewSectionsProps {
  /** Extra content at the top of a section, above its fields. Return null for none. */
  renderSectionTop?: (section: OverviewSection) => React.ReactNode;
  /** Extra content under the fields of a section (an action button, help text). Return null for none. */
  renderSectionFooter?: (section: OverviewSection) => React.ReactNode;
  /** Values the "Field settings" visibility rule can test besides field values (keys start with "@", e.g. "@region"). */
  visibilityContext?: Record<string, any>;
  mode: "client" | "process" | "scribe" | "service" | "appointment" | "invoice" | "claim" | "payment";
  client?: any;
  log?: any;
  sections: OverviewSection[];
  onSectionsChange: (sections: OverviewSection[]) => void;
  fieldValues: Record<string, any>;
  onFieldValueChange: (key: string, value: any) => void;
  teamMembers?: string[];
  selectedProcesses?: string[];
  onSelectedProcessesChange?: (processes: string[]) => void;
  availableProcesses?: string[];
  onSaveChanges?: () => void;
  onDiscard?: () => void;
  onNavigateToClient?: (clientId: string) => void;
  customFieldsModule?: FieldModule;
  highlightRequiredKeys?: string[];
  renderCustomSection?: (section: OverviewSection) => React.ReactNode;
  contactCategory?: string;
  pipelineStages?: Array<{ id?: string; name?: string } | string>;
  columns?: 1 | 2;
  /** Fields shown but not editable here (e.g. facts of a recorded payment). */
  readOnlyKeys?: string[];
  fieldOptionsOverride?: Record<string, Array<{ id: string | number; label: string; value: string }>>;
}


const SignatureDrawingPad: React.FC<{
  value?: string;
  onChange: (val: string) => void;
  label: string;
}> = ({ value, onChange, label }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [isEditing, setIsEditing] = useState(!value);

  React.useEffect(() => {
    setIsEditing(!value);
  }, [value]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    onChange("");
  };

  if (!isEditing && value) {
    return (
      <div className="border border-line rounded-xl p-3 bg-surface space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-fg-secondary flex items-center gap-1.5">
            <PenTool className="w-3.5 h-3.5 text-primary-fg-600" />
            {label}
          </span>
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-xs font-medium text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer"
          >
            Redraw
          </button>
        </div>
        <div className="border border-line-subtle rounded-lg p-2 bg-surface-subtle/50 flex items-center justify-center min-h-[70px]">
          <img src={value} alt="Signature" className="max-h-16 object-contain" />
        </div>
      </div>
    );
  }

  return (
    <div className="border border-line rounded-xl overflow-hidden bg-surface shadow-2xs">
      <div className="flex items-center justify-between px-3 py-2 bg-surface-subtle border-b border-line">
        <div className="flex items-center gap-1.5 text-xs text-fg-secondary font-semibold">
          <PenTool className="w-3.5 h-3.5 text-primary-fg-600" />
          <span>{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearCanvas}
            className="text-xs text-fg-subtle hover:text-fg-secondary flex items-center gap-1 font-medium transition-colors cursor-pointer"
          >
            <Eraser className="w-3 h-3" /> Clear
          </button>
          {value && (
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-xs text-fg-tertiary hover:text-fg font-medium cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>
      <div className="relative p-2 bg-surface">
        <canvas
          ref={canvasRef}
          width={360}
          height={90}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-[90px] bg-surface-subtle/60 rounded-lg border border-dashed border-line cursor-crosshair touch-none"
        />
        {!hasDrawn && !value && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs text-fg-subtle italic">
            Draw signature / sketch here...
          </div>
        )}
      </div>
    </div>
  );
};

import { isVisibleWhen } from "../../../lib/fieldVisibility";

function isFieldVisibleToCurrentUser(
  field: FieldDefinition,
  user: any,
  isAdmin: boolean
): boolean {
  if (isAdmin) return true;
  if (!user) return true;

  const mode =
    field.visibilityType ||
    (field.visibleToDepartmentIds && field.visibleToDepartmentIds.length > 0
      ? "department"
      : field.visibleToUserIds && field.visibleToUserIds.length > 0
        ? "user"
        : "all");

  if (mode === "all") return true;

  if (mode === "department") {
    const deptIds = field.visibleToDepartmentIds;
    if (!deptIds || deptIds.length === 0) return true;

    const userDept = user.department?.toLowerCase();
    const members = getStoredTeamMembers();
    const currentMember = members.find(
      (m) =>
        (user.id && String(m.id) === String(user.id)) ||
        (user.email && m.email?.toLowerCase() === user.email.toLowerCase())
    );

    const memberDepts = [
      userDept,
      currentMember?.department?.toLowerCase(),
      ...(currentMember?.departments || []).map((d) => d.toLowerCase()),
      ...(currentMember?.assignedDepartments || []).map((ad) => ad.department?.toLowerCase()),
    ].filter(Boolean) as string[];

    const allDepartments = getStoredDepartments();

    return deptIds.some((allowedDeptIdOrName) => {
      const allowedLower = allowedDeptIdOrName.toLowerCase();
      const matchedDept = allDepartments.find(
        (d) => d.id.toLowerCase() === allowedLower || d.name.toLowerCase() === allowedLower
      );
      const targetId = matchedDept ? matchedDept.id.toLowerCase() : allowedLower;
      const targetName = matchedDept ? matchedDept.name.toLowerCase() : allowedLower;

      return memberDepts.some((ud) => ud === targetId || ud === targetName);
    });
  }

  if (mode === "user") {
    const userIds = field.visibleToUserIds;
    if (!userIds || userIds.length === 0) return true;

    const currentUserId = user.id ? String(user.id) : "";
    const currentUserEmail = user.email ? user.email.toLowerCase() : "";

    const members = getStoredTeamMembers();
    const currentMember = members.find(
      (m) =>
        (currentUserId && String(m.id) === currentUserId) ||
        (currentUserEmail && m.email?.toLowerCase() === currentUserEmail)
    );
    const memberId = currentMember ? String(currentMember.id) : currentUserId;
    const memberEmail = currentMember?.email?.toLowerCase() || currentUserEmail;

    return userIds.some((idOrEmail) => {
      const target = String(idOrEmail).toLowerCase();
      return (
        (memberId && target === memberId.toLowerCase()) ||
        (memberEmail && target === memberEmail)
      );
    });
  }

  return true;
}

export default function DraggableOverviewSections({
  renderSectionTop,
  renderSectionFooter,
  visibilityContext,
  mode,
  client,
  log,
  sections,
  onSectionsChange,
  fieldValues,
  onFieldValueChange,
  teamMembers = [
    "Unassigned",
    "John Smith",
    "Emily Davis",
    "Michael Chen",
    "Sarah Johnson",
    "Robert Wilson",
    "Jessica Brown",
    "David Martinez",
  ],
  selectedProcesses = [],
  onSelectedProcessesChange,
  availableProcesses = [
    "Patient Intake",
    "Follow-up Calls",
    "Billing Support",
    "Appointment Scheduling",
    "Insurance Verification",
  ],
  onSaveChanges,
  onDiscard,
  onNavigateToClient,
  customFieldsModule = "client",
  highlightRequiredKeys = [],
  renderCustomSection,
  contactCategory,
  pipelineStages,
  columns = 1,
  readOnlyKeys,
  fieldOptionsOverride,
}: DraggableOverviewSectionsProps) {
  const effectiveContactCategory =
    contactCategory ||
    client?.contact_type ||
    client?.contactType ||
    (client as any)?.category ||
    undefined;

  const effectiveModule: FieldModule = useMemo(() => {
    if (customFieldsModule && customFieldsModule !== "client") return customFieldsModule;
    if (mode === "process") return "process";
    if (mode === "appointment") return "appointment";
    if (mode === "invoice") return "invoice";
    if (mode === "claim") return "claim";
    if (mode === "payment") return "payment";
    if (mode === "service") return "service";
    return customFieldsModule || "client";
  }, [customFieldsModule, mode]);

  const { getAllFields, getAllSections, addCustomSection, updateCustomSection, deleteCustomSection, updateCustomField } = useFieldRegistry();
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();

  const layoutEntity: LayoutEntity | null =
    mode === "client" || mode === "appointment" || mode === "invoice" || mode === "process" || mode === "payment"
      ? mode
      : null;
  const layoutAppliedKeyRef = React.useRef<string>("");
  const standardSectionsRef = React.useRef<OverviewSection[] | null>(null);

  useEffect(() => {
    if (!standardSectionsRef.current && sections.length > 0) {
      standardSectionsRef.current = sections;
    }
  }, [sections]);

  useEffect(() => {
    if (!layoutEntity) return;
    const orgId = activeOrganization?.id || "org-default";
    const userId = String(user?.id || user?.email || "admin-1");
    const applyKey = `${layoutEntity}::${orgId}::${userId}`;
    if (layoutAppliedKeyRef.current === applyKey) return;
    layoutAppliedKeyRef.current = applyKey;

    const resolved = resolveEffectiveLayout<OverviewSection[]>(
      layoutEntity,
      orgId,
      userId,
      (user as any)?.department || "",
      isOrgAdminRole(user?.role)
    );
    if (resolved && Array.isArray(resolved.payload) && resolved.payload.length > 0) {
      onSectionsChange(resolved.payload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutEntity, activeOrganization, user?.id, user?.email, user?.role]);
  const isUserAdmin = Boolean(
    user?.role?.toLowerCase().includes("admin") ||
    user?.role?.toLowerCase().includes("system") ||
    (user as any)?.isAdmin
  );

  const [activeFieldMenu, setActiveFieldMenu] = useState<{ sectionId: string; fieldKey: string } | null>(null);
  const [showConfigureSubmenu, setShowConfigureSubmenu] = useState(true);

  const [allProcesses, setAllProcesses] = useState<Process[]>(getStoredProcesses);
  const [registryVersion, setRegistryVersion] = useState(0);

  useEffect(() => {
    const handleFieldUpdate = () => setRegistryVersion((v) => v + 1);
    window.addEventListener(FIELD_REGISTRY_EVENT, handleFieldUpdate);
    window.addEventListener(SECTION_REGISTRY_EVENT, handleFieldUpdate);
    window.addEventListener("storage", handleFieldUpdate);
    return () => {
      window.removeEventListener(FIELD_REGISTRY_EVENT, handleFieldUpdate);
      window.removeEventListener(SECTION_REGISTRY_EVENT, handleFieldUpdate);
      window.removeEventListener("storage", handleFieldUpdate);
    };
  }, []);

  const availablePipelineStages: string[] = useMemo(() => {
    if (pipelineStages && pipelineStages.length > 0) {
      return pipelineStages
        .map((s) => (typeof s === "string" ? s : s.name || s.id || ""))
        .filter(Boolean);
    }
    const mod = effectiveModule || mode;
    if (mod === "appointment") {
      return (DEFAULT_ENTITY_PROCESSES.appointment?.stages || []).map((s) => s.name);
    }
    if (mod === "invoice") {
      return (DEFAULT_ENTITY_PROCESSES.invoice?.stages || []).map((s) => s.name);
    }
    if (mod === "claim") {
      return (DEFAULT_ENTITY_PROCESSES.insurance?.stages || DEFAULT_ENTITY_PROCESSES.claim?.stages || []).map((s) => s.name);
    }
    if (mod === "process" || mode === "process" || mod === "client" || mode === "client") {
      const activeProcs = allProcesses.filter((p) =>
        (selectedProcesses && selectedProcesses.length > 0 && (selectedProcesses.includes(p.name) || selectedProcesses.includes(p.id))) ||
        (client?.processes && (client.processes as any[]).some((cp: any) => cp === p.name || cp === p.id || cp?.name === p.name))
      );
      const chosenProc = activeProcs[0] || (log?.process ? allProcesses.find((p) => p.name === log.process || p.id === log.process) : undefined) || allProcesses[0];
      if (chosenProc && chosenProc.stages && chosenProc.stages.length > 0) {
        return chosenProc.stages.map((s: any) => (typeof s === "string" ? s : s.name));
      }
      return ["Initial Contact", "Insurance Verify", "Schedule Appointment", "Deal Closed"];
    }
    return [];
  }, [pipelineStages, mode, effectiveModule, log, allProcesses, selectedProcesses, client]);

  useEffect(() => {
    const handleUpdate = () => setAllProcesses(getStoredProcesses());
    window.addEventListener(PROCESS_STORE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const activeProcessIdent = useMemo(() => {
    return (
      log?.process ||
      (log as any)?.processName ||
      (selectedProcesses && selectedProcesses[0]) ||
      (client?.processes && client.processes[0]) ||
      (log as any)?.processTemplateId ||
      (log as any)?.processId ||
      ""
    );
  }, [log, selectedProcesses, client]);

  const activeProcessObj = useMemo(() => {
    if (!activeProcessIdent) return undefined;
    const clean = activeProcessIdent.toLowerCase().trim();
    const cleanSlug = clean.replace(/[^a-z0-9]/g, "");
    return allProcesses.find(
      (p) =>
        p.id.toLowerCase() === clean ||
        p.name.toLowerCase() === clean ||
        (cleanSlug && p.id.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanSlug) ||
        (cleanSlug && p.name.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanSlug)
    );
  }, [allProcesses, activeProcessIdent]);

  const activeProcessName = useMemo(() => {
    return activeProcessObj?.name || (log as any)?.process || (log as any)?.processName || activeProcessIdent;
  }, [activeProcessObj, log, activeProcessIdent]);

  const activeProcessId = useMemo(() => {
    return activeProcessObj?.id || (log as any)?.processId || activeProcessIdent;
  }, [activeProcessObj, log, activeProcessIdent]);

  const activeProcessStages = useMemo(() => {
    if (!activeProcessObj || !activeProcessObj.stages) return undefined;
    return activeProcessObj.stages.map((st) => ({ id: st.name, name: st.name, color: st.color }));
  }, [activeProcessObj]);

  const SYSTEM_FIELD_KEYS = useMemo(() => new Set([
    "name", "email", "phone", "location", "country",
    "company", "role", "status", "processes", "stage",
    "responsible", "lastContact", "companyName", "jobPosition",
    "title", "entity", "created_on_date", "client_name",
    "category", "cptCode", "description", "duration", "price", "tax", "assignedEmployees", "isActive"
  ]), []);

  const SYSTEM_SEC_IDS = useMemo(() => new Set([
    "sec-client-details",
    "sec-general-info",
    "sec-company-details",
    "sec-company-role",
    "sec-process-pipeline",
    "sec-service-info",
    "sec-service-pricing",
    "sec-service-assignment",
  ]), []);

  // All custom field definitions filtered by organization scope and process context
  const allRegistryFields = useMemo(() => {
    const procId = activeProcessId || activeProcessName;
    const currentModuleFields = getAllFields(effectiveModule);
    const clientFields = effectiveModule !== "client" ? getAllFields("client") : [];
    const processFields = effectiveModule !== "process" ? getAllFields("process") : [];
    const combined = [...currentModuleFields, ...clientFields, ...processFields];
    const uniqueKeys = new Set<string>();
    const uniqueList: FieldDefinition[] = [];
    combined.forEach((f) => {
      if (!uniqueKeys.has(f.key)) {
        uniqueKeys.add(f.key);
        uniqueList.push(f);
      }
    });
    return uniqueList.filter((f) => isFieldMatchingOrg(f, activeOrganization, procId));
  }, [getAllFields, effectiveModule, activeOrganization, activeProcessId, activeProcessName, registryVersion]);

  // All custom sections registered in current module filtered by organization scope and process context
  const allCustomSections = useMemo(() => {
    const procId = activeProcessId || activeProcessName;
    const currentModSecs = getAllSections(effectiveModule);
    const procSecs = effectiveModule !== "process" ? getAllSections("process") : [];
    const clientSecs = effectiveModule !== "client" ? getAllSections("client") : [];
    const combined = [...currentModSecs, ...procSecs, ...clientSecs];
    const uniqueMap = new Map<string, SectionDefinition>();
    combined.forEach((s) => {
      if (!uniqueMap.has(s.id)) {
        uniqueMap.set(s.id, s);
      }
    });
    return Array.from(uniqueMap.values()).filter((s) => isSectionMatchingOrg(s, activeOrganization, procId));
  }, [getAllSections, effectiveModule, activeOrganization, activeProcessId, activeProcessName, registryVersion]);

  const allowedFieldKeys = useMemo(() => {
    return new Set(allRegistryFields.map((f) => f.key));
  }, [allRegistryFields]);

  const matchingCustomSecIds = useMemo(() => {
    return new Set(allCustomSections.map((s) => s.id));
  }, [allCustomSections]);

  // User explicitly added field keys in this record view
  const [userAddedFieldKeys, setUserAddedFieldKeys] = useState<Set<string>>(new Set());

  // ── Auto-Calculate Formula Fields ─────────────────────────────────────────
  useEffect(() => {
    if (!fieldValues || !allRegistryFields) return;

    const getNumericVal = (fKey: string): number | null => {
      if (!fKey) return null;
      if (fieldValues[fKey] !== undefined && fieldValues[fKey] !== "" && fieldValues[fKey] !== null) {
        const num = Number(fieldValues[fKey]);
        return isNaN(num) ? null : num;
      }
      for (const [k, v] of Object.entries(fieldValues)) {
        if ((k === fKey || k.endsWith(`_${fKey}`)) && v !== undefined && v !== "" && v !== null) {
          const num = Number(v);
          if (!isNaN(num)) return num;
        }
      }
      return null;
    };

    allRegistryFields.forEach((field) => {
      if (
        (field.inputType === "number" || field.inputType === "money") &&
        field.formulaConfig?.mode === "formula" &&
        Array.isArray(field.formulaConfig.terms) &&
        field.formulaConfig.terms.length >= 2
      ) {
        const terms = field.formulaConfig.terms;
        const firstVal = getNumericVal(terms[0].fieldKey);
        if (firstVal === null) return;

        let result = firstVal;
        let valid = true;

        for (let i = 1; i < terms.length; i++) {
          const prevOp = terms[i - 1].operator || "+";
          const nextVal = getNumericVal(terms[i].fieldKey);
          if (nextVal === null) {
            valid = false;
            break;
          }
          if (prevOp === "+") result += nextVal;
          else if (prevOp === "-") result -= nextVal;
          else if (prevOp === "*") result *= nextVal;
          else if (prevOp === "/") result = nextVal !== 0 ? result / nextVal : 0;
        }

        if (valid) {
          const cleanResult = Math.round(result * 10000) / 10000;
          const currentVal = getNumericVal(field.key);
          if (currentVal !== cleanResult) {
            let targetKey = field.key;
            for (const k of Object.keys(fieldValues)) {
              if (k.endsWith(`_${field.key}`)) {
                targetKey = k;
                break;
              }
            }
            onFieldValueChange(targetKey, cleanResult);
          }
        }
      }

      // String formula concatenation using custom pattern/template or terms
      if (
        (field.inputType === "string" || (field as any).inputType === "string") &&
        field.formulaConfig?.mode === "formula"
      ) {
        const getStringVal = (fKey: string): string => {
          if (!fKey) return "";
          const lowerKey = fKey.toLowerCase();

          // 1. Direct match in fieldValues
          if (fieldValues[fKey] !== undefined && fieldValues[fKey] !== null && String(fieldValues[fKey]).trim() !== "") {
            return String(fieldValues[fKey]);
          }

          // 2. Case-insensitive or suffix match in fieldValues
          for (const [k, v] of Object.entries(fieldValues)) {
            if ((k.toLowerCase() === lowerKey || k.toLowerCase().endsWith(`_${lowerKey}`)) && v !== undefined && v !== null && String(v).trim() !== "") {
              return String(v);
            }
          }

          // 3. Process Name alias handling
          if (lowerKey === "process_name" || lowerKey === "process" || lowerKey === "processname" || lowerKey === "workflow") {
            const procVal =
              fieldValues["process_name"] ||
              fieldValues["process"] ||
              fieldValues["processName"] ||
              (log as any)?.process ||
              (log as any)?.processName ||
              activeProcessName ||
              (client?.processes && Array.isArray(client.processes) ? client.processes[0] : client?.processes) ||
              (fieldValues["processes"] && Array.isArray(fieldValues["processes"]) ? fieldValues["processes"][0] : fieldValues["processes"]);
            if (procVal) return String(procVal);
          }

          // 4. Name / Client Name alias handling
          if (lowerKey === "name" || lowerKey === "client_name" || lowerKey === "clientname") {
            const nameVal = fieldValues["name"] || fieldValues["client_name"] || client?.name || (log as any)?.client;
            if (nameVal) return String(nameVal);
          }

          // 5. Contact Type alias handling
          if (lowerKey === "contact_type" || lowerKey === "contacttype" || lowerKey === "category") {
            const ctVal = fieldValues["contact_type"] || fieldValues["contactType"] || client?.contact_type || (client as any)?.category;
            if (ctVal) return String(ctVal);
          }

          // 6. Stage alias handling
          if (lowerKey === "stage" || lowerKey === "status" || lowerKey === "currentstage") {
            const stgVal = fieldValues["stage"] || fieldValues["currentStage"] || (log as any)?.currentStage || client?.stage;
            if (stgVal) return String(stgVal);
          }

          return "";
        };

        let combined = "";
        let hasAnyValue = false;

        if (field.formulaConfig.template) {
          const tpl = field.formulaConfig.template;
          combined = tpl.replace(/{([a-zA-Z0-9_]+)}/g, (_, fKey) => {
            const val = getStringVal(fKey);
            if (val) hasAnyValue = true;
            return val;
          });
        } else if (Array.isArray(field.formulaConfig.terms) && field.formulaConfig.terms.length >= 2) {
          const terms = field.formulaConfig.terms;
          for (let i = 0; i < terms.length; i++) {
            const val = getStringVal(terms[i].fieldKey);
            if (val) hasAnyValue = true;
            combined += val;
            if (i < terms.length - 1) {
              const sep = terms[i].operator !== undefined ? terms[i].operator : " ";
              combined += sep;
            }
          }
        }

        const currentVal = fieldValues[field.key] || "";
        if (hasAnyValue && combined && currentVal !== combined) {
          let targetKey = field.key;
          for (const k of Object.keys(fieldValues)) {
            if (k.endsWith(`_${field.key}`)) {
              targetKey = k;
              break;
            }
          }
          onFieldValueChange(targetKey, combined);
        }
      }
    });
  }, [fieldValues, allRegistryFields, onFieldValueChange]);

  // Helper to load user-saved layout preference for a section
  const getStoredLayout = (sectionId: string) => {
    try {
      const raw = localStorage.getItem(`overview_section_layout_${sectionId}`);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  };

  // Sections and their fields filtered strictly according to activeOrganization scope
  const visibleSections = useMemo(() => {
    const procId = activeProcessId || activeProcessName;
    return sections
      .filter((sec) => {
        if (!sec.isCustom || SYSTEM_SEC_IDS.has(sec.id)) return true;
        if (procId && sec.processIds && isProcessMatchingAssignment(sec.processIds, procId)) return true;
        return matchingCustomSecIds.has(sec.id) || isSectionMatchingOrg(sec as any, activeOrganization, procId);
      })
      .map((sec) => {
        const storedLayout = getStoredLayout(sec.id);
        const effectiveFieldKeys = storedLayout?.fieldKeys && Array.isArray(storedLayout.fieldKeys) && storedLayout.fieldKeys.length > 0
          ? [
              ...storedLayout.fieldKeys.filter((k: string) => (sec.fieldKeys || []).includes(k)),
              ...(sec.fieldKeys || []).filter((k: string) => !storedLayout.fieldKeys.includes(k)),
            ]
          : sec.fieldKeys || [];

        return {
          ...sec,
          fieldKeys: effectiveFieldKeys,
          hiddenFieldKeys: storedLayout?.hiddenFieldKeys || sec.hiddenFieldKeys || [],
          fieldWidths: storedLayout?.fieldWidths || sec.fieldWidths || {},
          requiredFieldKeys: storedLayout?.requiredFieldKeys || sec.requiredFieldKeys || [],
          gridColumns: (storedLayout?.gridColumns && typeof storedLayout.gridColumns === "number" && storedLayout.gridColumns > 0)
            ? storedLayout.gridColumns
            : (sec.gridColumns || 2),
          showAsDropdown: storedLayout?.showAsDropdown ?? sec.showAsDropdown ?? false,
        };
      });
  }, [sections, matchingCustomSecIds, activeOrganization, SYSTEM_SEC_IDS, SYSTEM_FIELD_KEYS, activeProcessId, activeProcessName]);

  // User custom option additions per field
  const [newOptionInputs, setNewOptionInputs] = useState<Record<string, string>>({});

  const handleAddOptionToField = (fieldDef: FieldDefinition) => {
    const inputVal = (newOptionInputs[fieldDef.key] || "").trim();
    if (!inputVal) return;
    const newOptValue = inputVal.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
    const existingOptions = fieldDef.options || [];
    if (existingOptions.some((o) => o.value === newOptValue || o.label.toLowerCase() === inputVal.toLowerCase())) {
      toast.error("Option already exists");
      return;
    }
    const updatedOptions = [
      ...existingOptions,
      { id: Date.now(), label: inputVal, value: newOptValue },
    ];
    updateCustomField(effectiveModule, fieldDef.id, { options: updatedOptions });
    onFieldValueChange(fieldDef.key, newOptValue);
    setNewOptionInputs((prev) => ({ ...prev, [fieldDef.key]: "" }));
    toast.success(`Option "${inputVal}" added`);
  };

  // Section Drag & Drop state
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);
  const [dragOverSectionIdx, setDragOverSectionIdx] = useState<number | null>(null);

  // Field Drag & Drop state
  const [draggedField, setDraggedField] = useState<{ sectionId: string; index: number } | null>(null);
  const [dragOverField, setDragOverField] = useState<{ sectionId: string; index: number } | null>(null);

  // Customize layout modal state for a section
  const [collapsedDropdownSections, setCollapsedDropdownSections] = useState<Record<string, boolean>>({});
  const [customizeSection, setCustomizeSection] = useState<OverviewSection | null>(null);

  // Editing section title state
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState("");

  // Select field modal state
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [targetSectionIdForField, setTargetSectionIdForField] = useState<string | null>(null);

  // Create field modal state
  const [createFieldModalOpen, setCreateFieldModalOpen] = useState(false);

  // Edit field modal state
  const [editingFieldDef, setEditingFieldDef] = useState<FieldDefinition | null>(null);
  const [previewMediaField, setPreviewMediaField] = useState<{ label: string; fileName: string; fileUrl?: string } | null>(null);

  // Add section modal state
  const [addSectionModalOpen, setAddSectionModalOpen] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [newSectionDescription, setNewSectionDescription] = useState("");
  const [selectedInitialFields, setSelectedInitialFields] = useState<string[]>([]);

  // Responsible dropdown open state per section
  const [responsibleDropdownOpen, setResponsibleDropdownOpen] = useState(false);

  // Process dropdown open state
  const [processDropdownOpen, setProcessDropdownOpen] = useState(false);

  // Inline copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string, label: string) => {
    if (!text || text === "—") return;
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    toast.success(`${label} copied to clipboard`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // ── Drag & Drop Section Reordering ─────────────────────────────────────────
  const handleSectionDragStart = (e: React.DragEvent, index: number) => {
    setDraggedSectionIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleSectionDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverSectionIdx !== index) {
      setDragOverSectionIdx(index);
    }
  };

  const handleSectionDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedSectionIdx === null || draggedSectionIdx === dropIndex) {
      setDraggedSectionIdx(null);
      setDragOverSectionIdx(null);
      return;
    }
    const updated = [...visibleSections];
    const [moved] = updated.splice(draggedSectionIdx, 1);
    updated.splice(dropIndex, 0, moved);
    onSectionsChange(updated);
    setDraggedSectionIdx(null);
    setDragOverSectionIdx(null);
    toast.success("Sections reordered");
  };

  const handleSectionDragEnd = () => {
    setDraggedSectionIdx(null);
    setDragOverSectionIdx(null);
  };

  // ── Field Drag & Drop Handlers ─────────────────────────────────────────────
  const handleFieldDragStart = (e: React.DragEvent, sectionId: string, index: number) => {
    e.stopPropagation();
    e.dataTransfer.setData("text/plain", `field:${sectionId}:${index}`);
    e.dataTransfer.effectAllowed = "move";
    setDraggedField({ sectionId, index });
  };

  const handleFieldDragOver = (e: React.DragEvent, sectionId: string, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedField) return;
    if (draggedField.sectionId === sectionId && draggedField.index === index) return;
    setDragOverField({ sectionId, index });
  };

  const handleFieldDrop = (e: React.DragEvent, targetSectionId: string, targetIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedField) return;

    const updated = sections.map((sec) => ({ ...sec, fieldKeys: [...sec.fieldKeys] }));
    const sourceSection = updated.find((s) => s.id === draggedField.sectionId);
    const targetSection = updated.find((s) => s.id === targetSectionId);

    if (sourceSection && targetSection) {
      if (sourceSection.id === targetSection.id) {
        const [movedKey] = sourceSection.fieldKeys.splice(draggedField.index, 1);
        sourceSection.fieldKeys.splice(targetIndex, 0, movedKey);
      } else {
        const [movedKey] = sourceSection.fieldKeys.splice(draggedField.index, 1);
        targetSection.fieldKeys.splice(targetIndex, 0, movedKey);
      }
      onSectionsChange(updated);
      toast.success("Field reordered");
    }

    setDraggedField(null);
    setDragOverField(null);
  };

  // ── Section Actions ────────────────────────────────────────────────────────
  const handleOpenSelectFieldForSection = (sectionId: string) => {
    setTargetSectionIdForField(sectionId);
    setFieldModalOpen(true);
  };

  const handleApplySelectedFields = (selectedKeys: string[]) => {
    if (!targetSectionIdForField) return;
    setUserAddedFieldKeys((prev) => {
      const next = new Set(prev);
      selectedKeys.forEach((k) => next.add(k));
      return next;
    });

    const targetSec = sections.find((s) => s.id === targetSectionIdForField);
    const existingSet = new Set(targetSec?.fieldKeys || []);
    const newKeys = [...(targetSec?.fieldKeys || [])];
    selectedKeys.forEach((k) => {
      if (!existingSet.has(k)) {
        newKeys.push(k);
        existingSet.add(k);
      }
    });

    const updated = sections.map((sec) => {
      if (sec.id === targetSectionIdForField) {
        return { ...sec, fieldKeys: newKeys };
      }
      return sec;
    });
    onSectionsChange(updated);
    if (targetSec?.isCustom) {
      updateCustomSection(effectiveModule, targetSectionIdForField, { fieldKeys: newKeys });
    }
  };

  const handleRemoveFieldFromSection = (sectionId: string, fieldKey: string) => {
    setUserAddedFieldKeys((prev) => {
      const next = new Set(prev);
      next.delete(fieldKey);
      return next;
    });
    const targetSec = sections.find((s) => s.id === sectionId);
    const updatedKeys = (targetSec?.fieldKeys || []).filter((k) => k !== fieldKey);

    const updated = sections.map((sec) => {
      if (sec.id === sectionId) {
        return { ...sec, fieldKeys: updatedKeys };
      }
      return sec;
    });
    onSectionsChange(updated);
    if (targetSec?.isCustom) {
      updateCustomSection(effectiveModule, sectionId, { fieldKeys: updatedKeys });
    }
    toast.success("Field removed from section");
  };

  const handleDeleteSection = (sectionId: string) => {
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    deleteCustomSection(effectiveModule, sectionId);
    onSectionsChange(sections.filter((s) => s.id !== sectionId));
    toast.success(`Section "${target.title}" deleted`);
  };

  const handleSaveSectionTitle = (sectionId: string) => {
    if (!editingSectionTitle.trim()) {
      setEditingSectionId(null);
      return;
    }
    const updated = sections.map((sec) => {
      if (sec.id === sectionId) {
        return { ...sec, title: editingSectionTitle.trim() };
      }
      return sec;
    });
    updateCustomSection(effectiveModule, sectionId, { title: editingSectionTitle.trim() });
    onSectionsChange(updated);
    setEditingSectionId(null);
    toast.success("Section renamed");
  };

  const handleCreateSection = () => {
    if (!newSectionTitle.trim()) {
      toast.error("Please enter a section name");
      return;
    }
    const registered = addCustomSection(effectiveModule, {
      title: newSectionTitle.trim(),
      description: newSectionDescription.trim() || undefined,
      module: effectiveModule,
      fieldKeys: selectedInitialFields || [],
      processIds: (effectiveModule === "process" && (activeProcessObj?.id || activeProcessName)) ? [activeProcessObj?.id || activeProcessName] : undefined,
      source: "custom",
      createdIn: "client",
    });

    const newSection: OverviewSection & Partial<SectionDefinition> = {
      id: registered.id,
      title: registered.title,
      description: registered.description,
      isCustom: true,
      fieldKeys: selectedInitialFields || [],
      processIds: registered.processIds,
      scopingRules: registered.scopingRules,
      module: registered.module,
      source: registered.source,
      permissions: registered.permissions,
    };
    onSectionsChange([...sections, newSection]);
    setNewSectionTitle("");
    setNewSectionDescription("");
    setSelectedInitialFields([]);
    setAddSectionModalOpen(false);
    toast.success(`Section "${newSection.title}" created`);

    // Automatically open the Add Field modal for this new section
    setTargetSectionIdForField(registered.id);
    setFieldModalOpen(true);
  };

  // ── Section Layout Customization Handlers ──────────────────────────────────
  const handleSaveSectionLayout = (
    sectionId: string,
    newFieldKeys: string[],
    newHiddenFieldKeys: string[],
    newFieldWidths: Record<string, "full" | "half">,
    newRequiredFieldKeys: string[],
    newGridColumns: number = 2,
    newShowAsDropdown: boolean = false
  ) => {
    try {
      localStorage.setItem(
        `overview_section_layout_${sectionId}`,
        JSON.stringify({
          fieldKeys: newFieldKeys,
          hiddenFieldKeys: newHiddenFieldKeys,
          fieldWidths: newFieldWidths,
          requiredFieldKeys: newRequiredFieldKeys,
          gridColumns: newGridColumns,
          showAsDropdown: newShowAsDropdown,
        })
      );
    } catch (e) {
      console.error("Failed to save layout to localStorage", e);
    }

    setCollapsedDropdownSections((prev) => ({
      ...prev,
      [sectionId]: false,
    }));

    const updated = sections.map((sec) => {
      if (sec.id === sectionId) {
        return {
          ...sec,
          fieldKeys: newFieldKeys,
          hiddenFieldKeys: newHiddenFieldKeys,
          fieldWidths: newFieldWidths,
          requiredFieldKeys: newRequiredFieldKeys,
          gridColumns: newGridColumns,
          showAsDropdown: newShowAsDropdown,
        };
      }
      return sec;
    });
    onSectionsChange(updated);
    setCustomizeSection(null);
    toast.success("Layout saved successfully");
  };

  const handleResetSectionLayout = (sectionId: string) => {
    try {
      localStorage.removeItem(`overview_section_layout_${sectionId}`);
    } catch {}

    setCollapsedDropdownSections((prev) => ({
      ...prev,
      [sectionId]: false,
    }));

    const updated = sections.map((sec) => {
      if (sec.id === sectionId) {
        return {
          ...sec,
          hiddenFieldKeys: [],
          fieldWidths: {},
          requiredFieldKeys: [],
          gridColumns: 2,
        };
      }
      return sec;
    });
    onSectionsChange(updated);
    setCustomizeSection(null);
    toast.success("Layout reset to default");
  };

  // ── Render Individual Field Row ────────────────────────────────────────────
  const renderFieldInput = (key: string, sectionId: string, index: number, section?: OverviewSection) => {
    const trueIndex = section ? section.fieldKeys.indexOf(key) : index;
    const isFieldDragged = draggedField?.sectionId === sectionId && draggedField?.index === trueIndex;
    const isFieldDragOver = dragOverField?.sectionId === sectionId && dragOverField?.index === trueIndex;

    // Support section-scoped field values (e.g. sec-medication-1_med_name)
    const scopedKey = `${sectionId}_${key}`;
    const valueKey = fieldValues[scopedKey] !== undefined ? scopedKey : key;
    const rawVal = fieldValues[valueKey] !== undefined ? fieldValues[valueKey] : fieldValues[key];

    // Look up custom field metadata if exists
    const regField = allRegistryFields.find((f) => f.key === key);

    // Compute effective value pre-filled with defaultValue if unedited
    const isTableWithEmptyVal = regField?.inputType === "table" && (!rawVal || (Array.isArray(rawVal) && rawVal.length === 0));
    const effectiveVal = (rawVal !== undefined && !isTableWithEmptyVal)
      ? rawVal
      : (regField?.defaultValue && typeof regField.defaultValue === "object" && "mode" in regField.defaultValue && regField.defaultValue.mode === "today")
        ? new Date().toISOString().split("T")[0]
        : regField?.defaultValue;

    const setVal = (newVal: any) => {
      if (fieldValues[scopedKey] !== undefined || key.startsWith("med_")) {
        onFieldValueChange(scopedKey, newVal);
      } else {
        onFieldValueChange(key, newVal);
      }
      try {
        window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
      } catch { }
    };

    // If not a system field AND not in allRegistryFields (which is filtered by activeOrganization), do NOT render!
    if (!SYSTEM_FIELD_KEYS.has(key) && !regField) {
      return null;
    }

    // Respect field visibility for current user (organization administrators always see all fields)
    if (regField && !isFieldVisibleToCurrentUser(regField, user, isUserAdmin)) {
      return null;
    }
    if (regField?.visibleWhen && !isVisibleWhen(regField.visibleWhen, { ...fieldValues, ...(visibilityContext || {}) })) {
      return null;
    }

    const label = regField?.label || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

    const isRequiredMissing = highlightRequiredKeys.includes(key);
    const isThisFieldMenuOpen = activeFieldMenu?.sectionId === sectionId && activeFieldMenu?.fieldKey === key;

    const isFullWidthField =
      section?.fieldWidths?.[key] === "full" ||
      (!section?.fieldWidths?.[key] && (
        regField?.inputType === "table" ||
        regField?.inputType === "group" ||
        regField?.inputType === "group_repeatable" ||
        regField?.inputType === "drawing" ||
        regField?.inputType === "signature" ||
        (regField?.inputType as string) === "chart" ||
        regField?.inputType === "richtext" ||
        regField?.inputType === "textarea" ||
        (regField?.textConfig?.textMode === "paragraph") ||
        key === "coverages" ||
        key === "prescribed_medications" ||
        key === "medications" ||
        key === "patient_instructions" ||
        key === "patient_precautions"
      ));

    const isExplicitHalf = section?.fieldWidths?.[key] === "half";
    const fieldColSpan =
      columns === 2 && isFullWidthField && !isExplicitHalf
        ? "md:col-span-full"
        : "";

    const isReadOnlyField = Boolean(readOnlyKeys?.includes(key));
    return (
      <div
        key={`${sectionId}-${key}-${index}`}
        // A locked field cannot be focused or typed into, by mouse or keyboard.
        ref={
          isReadOnlyField
            ? (el) => {
                if (el) Array.from(el.children).slice(1).forEach((child) => child.setAttribute("inert", ""));
              }
            : undefined
        }
        style={columns === 2 && isFullWidthField && !isExplicitHalf ? { gridColumn: "1 / -1" } : undefined}
        className={`group relative rounded-lg transition-all ${isThisFieldMenuOpen ? "relative z-40" : ""} ${
          isRequiredMissing
            ? "bg-warning-50/40 border border-warning-300 shadow-2xs"
            : "hover:bg-surface-subtle/70"
        } p-2 ${fieldColSpan} ${isReadOnlyField ? "[&>*:not(:first-child)]:pointer-events-none [&>*:not(:first-child)]:select-text" : ""}`}
      >
        <div className="flex items-center justify-between gap-1.5 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <label className="text-[11px] font-semibold text-fg-tertiary uppercase tracking-wider truncate flex items-center gap-1">
              <span>{label}</span>
              {regField?.formulaConfig?.mode === "formula" && (
                <span className="text-[9px] font-bold text-primary-fg-700 bg-primary-50 border border-primary-200 px-1 py-0.2 rounded shadow-2xs tracking-normal lowercase font-mono" title="Calculated via formula">
                  fx
                </span>
              )}
              {regField?.tooltip && (
                <InfoTooltip text={regField.tooltip} size="sm" />
              )}
              {(regField?.required || section?.requiredFieldKeys?.includes(key)) && <span className="text-danger-fg-500 font-bold">*</span>}
              {isRequiredMissing && (
                <span className="text-[9px] font-bold text-warning-fg-800 bg-warning-100 border border-warning-300 px-1.5 py-0.5 rounded shadow-2xs tracking-normal">
                  Required
                </span>
              )}
            </label>
          </div>

          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {regField?.inputType === "file" && Boolean(rawVal) && (() => {
              const fileMeta =
                typeof rawVal === "object" && rawVal !== null
                  ? {
                      fileName: String((rawVal as any).fileName || (rawVal as any).name || "Attachment"),
                      fileUrl: ((rawVal as any).dataUrl || (rawVal as any).url || "") as string,
                    }
                  : {
                      fileName: String(rawVal).startsWith("data:") ? `${label}.svg` : String(rawVal),
                      fileUrl: String(rawVal).startsWith("data:") || String(rawVal).startsWith("http") ? String(rawVal) : "",
                    };
              return (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewMediaField({ label, fileName: fileMeta.fileName, fileUrl: fileMeta.fileUrl || undefined });
                    }}
                    className="p-0.5 text-fg-faint hover:text-primary-fg-600 rounded transition-colors cursor-pointer"
                    title="View attachment"
                    aria-label="View attachment"
                  >
                    <Eye className="w-3 h-3" />
                  </button>
                  {fileMeta.fileUrl ? (
                    <a
                      href={fileMeta.fileUrl}
                      download={fileMeta.fileName}
                      onClick={(e) => e.stopPropagation()}
                      className="p-0.5 text-fg-faint hover:text-primary-fg-600 rounded transition-colors cursor-pointer"
                      title="Download attachment"
                      aria-label="Download attachment"
                    >
                      <Download className="w-3 h-3" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast.info("Attachment preview/download is loading or unavailable.");
                      }}
                      className="p-0.5 text-fg-faint hover:text-primary-fg-600 rounded transition-colors cursor-pointer"
                      title="Download attachment"
                      aria-label="Download attachment"
                    >
                      <Download className="w-3 h-3" />
                    </button>
                  )}
                </>
              );
            })()}
            {regField && (
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeFieldMenu?.sectionId === sectionId && activeFieldMenu?.fieldKey === key) {
                      setActiveFieldMenu(null);
                      setShowConfigureSubmenu(false);
                    } else {
                      setActiveFieldMenu({ sectionId, fieldKey: key });
                      setShowConfigureSubmenu(true);
                    }
                  }}
                  className="p-0.5 text-fg-faint hover:text-primary-fg-600 hover:rotate-45 rounded transition-all cursor-pointer"
                  title="Field settings"
                >
                  <SettingsIcon className="w-3 h-3" />
                </button>

                {activeFieldMenu?.sectionId === sectionId && activeFieldMenu?.fieldKey === key && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveFieldMenu(null);
                        setShowConfigureSubmenu(false);
                      }}
                    />
                    <div
                      className="absolute right-0 top-full mt-1.5 w-72 max-w-[90vw] max-h-[min(520px,80vh)] overflow-y-auto bg-surface rounded-xl border border-line shadow-2xl py-1 z-50 text-left animate-in fade-in zoom-in-95 duration-100"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* 1. Configure (Admin Only) */}
                      {isUserAdmin && (
                        <div className="border-b border-line-subtle pb-1 mb-1">
                          <button
                            type="button"
                            onClick={() => setShowConfigureSubmenu((v) => !v)}
                            className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-fg-soft hover:bg-surface-subtle transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <SettingsIcon className="w-3.5 h-3.5 text-primary-fg-600" />
                              <span>Configure</span>
                            </div>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-fg-subtle transition-transform duration-150 ${showConfigureSubmenu ? "rotate-180" : ""
                                }`}
                            />
                          </button>

                          {/* Configure Submenu */}
                          {showConfigureSubmenu && (
                            <div className="px-2.5 py-2 mx-1.5 my-1 bg-surface-subtle/90 rounded-lg border border-line/80 space-y-2.5 animate-in fade-in duration-100">
                              {/* Marked as Required */}
                              <div className="space-y-1.5">
                                <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-fg-secondary cursor-pointer select-none">
                                  <span>Marked as required</span>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(regField?.required)}
                                    onChange={(e) => {
                                      if (regField) {
                                        const isReq = e.target.checked;
                                        const initialStages = isReq
                                          ? (regField.requiredStages && regField.requiredStages.length > 0 ? regField.requiredStages : ["all"])
                                          : [];
                                        updateCustomField(regField.module || customFieldsModule, regField.id, {
                                          key: regField.key,
                                          required: isReq,
                                          requiredStages: initialStages,
                                        });
                                        toast.success(`Field marked as ${isReq ? "required" : "optional"}`);
                                      }
                                    }}
                                    className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                                  />
                                </label>

                                {/* Multi-select Pipeline Stages when Marked as Required is checked */}
                                {Boolean(regField?.required) && availablePipelineStages.length > 0 && (
                                  <div className="pt-2 border-t border-line/80 space-y-1.5 animate-in fade-in duration-150">
                                    <div className="flex items-center justify-between">
                                      <label className="text-[10px] font-bold text-fg-muted uppercase tracking-wider">
                                        Required on Stages
                                      </label>
                                      <span className="text-[10px] text-primary-fg-600 font-semibold">
                                        {(!regField.requiredStages || regField.requiredStages.length === 0 || regField.requiredStages.includes("all") || regField.requiredStages.length === availablePipelineStages.length)
                                          ? "All stages"
                                          : `${regField.requiredStages.length} of ${availablePipelineStages.length}`}
                                      </span>
                                    </div>

                                    {/* All Stages Toggle */}
                                    <label className="flex items-center gap-2 px-2 py-1 rounded bg-surface-muted/90 hover:bg-surface-strong/70 text-[11px] font-semibold text-fg-soft cursor-pointer select-none transition-colors">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(
                                          !regField.requiredStages ||
                                          regField.requiredStages.length === 0 ||
                                          regField.requiredStages.includes("all") ||
                                          regField.requiredStages.length === availablePipelineStages.length
                                        )}
                                        onChange={(e) => {
                                          if (regField) {
                                            const newStages = e.target.checked ? ["all"] : [];
                                            updateCustomField(regField.module || customFieldsModule, regField.id, {
                                              key: regField.key,
                                              required: true,
                                              requiredStages: newStages,
                                            });
                                          }
                                        }}
                                        className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                                      />
                                      <span>All Stages</span>
                                    </label>

                                    {/* Individual Stage Checkboxes (Multi-select) */}
                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1 divide-y divide-line-subtle bg-surface p-1 rounded-lg border border-line/60">
                                      {availablePipelineStages.map((stgName) => {
                                        const isAll = !regField.requiredStages || regField.requiredStages.length === 0 || regField.requiredStages.includes("all");
                                        const isChecked = isAll || regField.requiredStages.some((s) => s.toLowerCase() === stgName.toLowerCase());

                                        return (
                                          <label
                                            key={stgName}
                                            className="flex items-center gap-2 pt-1 pb-0.5 px-1 text-[11px] font-medium text-fg-secondary hover:text-fg hover:bg-surface-subtle rounded cursor-pointer select-none"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={isChecked}
                                              onChange={(e) => {
                                                if (regField) {
                                                  let currentList = isAll
                                                    ? [...availablePipelineStages]
                                                    : [...(regField.requiredStages || [])];

                                                  if (e.target.checked) {
                                                    if (!currentList.some((s) => s.toLowerCase() === stgName.toLowerCase())) {
                                                      currentList.push(stgName);
                                                    }
                                                  } else {
                                                    currentList = currentList.filter(
                                                      (s) => s.toLowerCase() !== stgName.toLowerCase() && s.toLowerCase() !== "all"
                                                    );
                                                  }

                                                  const finalStages =
                                                    currentList.length === availablePipelineStages.length || currentList.length === 0
                                                      ? ["all"]
                                                      : currentList;

                                                  updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                    key: regField.key,
                                                    required: true,
                                                    requiredStages: finalStages,
                                                  });
                                                }
                                              }}
                                              className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                                            />
                                            <span className="truncate">{stgName}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Fill with AI Scribe (No sparkle icon) */}
                              <label className="flex items-center justify-between gap-2 text-[11px] font-medium text-fg-secondary cursor-pointer select-none">
                                <span>Fill with AI Scribe</span>
                                <input
                                  type="checkbox"
                                  checked={Boolean((regField as any)?.fillWithAIScribe)}
                                  onChange={(e) => {
                                    if (regField) {
                                      updateCustomField(regField.module || customFieldsModule, regField.id, { key: regField.key, fillWithAIScribe: e.target.checked } as any);
                                      toast.success(`AI Scribe auto-fill ${e.target.checked ? "enabled" : "disabled"}`);
                                    }
                                  }}
                                  className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                                />
                              </label>

                              {/* User Visibility Section */}
                              <div className="pt-2 border-t border-line/80 space-y-2">
                                <div className="flex items-center justify-between">
                                  <label className="text-[10px] font-bold text-fg-muted uppercase tracking-wider block">
                                    User Visibility
                                  </label>
                                  <span className="text-[10px] font-medium text-primary-fg-600">
                                    {(() => {
                                      const vType = regField?.visibilityType || ((regField?.visibleToDepartmentIds && regField.visibleToDepartmentIds.length > 0) ? "department" : (regField?.visibleToUserIds && regField.visibleToUserIds.length > 0) ? "user" : "all");
                                      if (vType === "department") {
                                        const len = (regField?.visibleToDepartmentIds || []).length;
                                        return len === 0 ? "All depts" : `${len} depts`;
                                      }
                                      if (vType === "user") {
                                        const len = (regField?.visibleToUserIds || []).length;
                                        return len === 0 ? "All users" : `${len} users`;
                                      }
                                      return "All Users";
                                    })()}
                                  </span>
                                </div>

                                {/* Scope selector */}
                                <select
                                  value={regField?.visibilityType || ((regField?.visibleToDepartmentIds && regField.visibleToDepartmentIds.length > 0) ? "department" : (regField?.visibleToUserIds && regField.visibleToUserIds.length > 0) ? "user" : "all")}
                                  onChange={(e) => {
                                    const newType = e.target.value as "all" | "department" | "user";
                                    if (regField) {
                                      updateCustomField(regField.module || customFieldsModule, regField.id, {
                                        key: regField.key,
                                        visibilityType: newType,
                                        visibleToDepartmentIds: newType === "department" ? (regField.visibleToDepartmentIds || []) : undefined,
                                        visibleToUserIds: newType === "user" ? (regField.visibleToUserIds || []) : undefined,
                                      } as any);
                                      toast.success(`Field visibility: ${newType === "all" ? "All Users" : newType === "department" ? "By Department" : "By User"}`);
                                    }
                                  }}
                                  className="w-full h-7 px-2 bg-surface border border-line rounded text-[11px] font-medium text-fg-secondary outline-none focus:border-primary-500 cursor-pointer"
                                >
                                  <option value="all">All Users</option>
                                  <option value="department">By Department (Department Level)</option>
                                  <option value="user">By User (Specific Users)</option>
                                </select>

                                {/* Department Multi-select list */}
                                {(regField?.visibilityType === "department" || (!regField?.visibilityType && regField?.visibleToDepartmentIds && regField.visibleToDepartmentIds.length > 0)) && (
                                  <div className="pt-1.5 space-y-1.5 animate-in fade-in duration-150">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="font-semibold text-fg-tertiary">Select Departments:</span>
                                      <div className="flex items-center gap-1.5 text-[10px]">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (regField) {
                                              const depts = getStoredDepartments();
                                              updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                key: regField.key,
                                                visibilityType: "department",
                                                visibleToDepartmentIds: depts.map((d) => d.id),
                                              } as any);
                                            }
                                          }}
                                          className="text-primary-fg-600 hover:underline font-medium cursor-pointer"
                                        >
                                          Select all
                                        </button>
                                        <span className="text-fg-faint">|</span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (regField) {
                                              updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                key: regField.key,
                                                visibilityType: "department",
                                                visibleToDepartmentIds: [],
                                              } as any);
                                            }
                                          }}
                                          className="text-fg-muted hover:underline font-medium cursor-pointer"
                                        >
                                          Clear
                                        </button>
                                      </div>
                                    </div>

                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1 divide-y divide-line-subtle bg-surface p-1 rounded-lg border border-line/60">
                                      {getStoredDepartments().map((dept) => {
                                        const deptIds = regField?.visibleToDepartmentIds || [];
                                        const isChecked = deptIds.some(
                                          (id) => id === dept.id || id.toLowerCase() === dept.name.toLowerCase()
                                        );
                                        return (
                                          <label
                                            key={dept.id}
                                            className="flex items-center gap-2 pt-1 pb-0.5 px-1 text-[11px] font-medium text-fg-secondary hover:text-fg hover:bg-surface-subtle rounded cursor-pointer select-none"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={isChecked}
                                              onChange={(e) => {
                                                if (regField) {
                                                  let nextIds: string[];
                                                  if (e.target.checked) {
                                                    nextIds = [...deptIds.filter((id) => id !== dept.id && id.toLowerCase() !== dept.name.toLowerCase()), dept.id];
                                                  } else {
                                                    nextIds = deptIds.filter((id) => id !== dept.id && id.toLowerCase() !== dept.name.toLowerCase());
                                                  }
                                                  updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                    key: regField.key,
                                                    visibilityType: "department",
                                                    visibleToDepartmentIds: nextIds,
                                                  } as any);
                                                }
                                              }}
                                              className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                                            />
                                            <span className="truncate" title={dept.description || dept.name}>
                                              {dept.name}
                                            </span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                    <p className="text-[10px] text-fg-subtle italic">
                                      All users in selected departments (any role) can see this field.
                                    </p>
                                  </div>
                                )}

                                {/* User Multi-select list */}
                                {(regField?.visibilityType === "user" || (!regField?.visibilityType && regField?.visibleToUserIds && regField.visibleToUserIds.length > 0)) && (
                                  <div className="pt-1.5 space-y-1.5 animate-in fade-in duration-150">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="font-semibold text-fg-tertiary">Select Users:</span>
                                      <div className="flex items-center gap-1.5 text-[10px]">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (regField) {
                                              const members = getStoredTeamMembers();
                                              updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                key: regField.key,
                                                visibilityType: "user",
                                                visibleToUserIds: members.map((m) => String(m.id)),
                                              } as any);
                                            }
                                          }}
                                          className="text-primary-fg-600 hover:underline font-medium cursor-pointer"
                                        >
                                          Select all
                                        </button>
                                        <span className="text-fg-faint">|</span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (regField) {
                                              updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                key: regField.key,
                                                visibilityType: "user",
                                                visibleToUserIds: [],
                                              } as any);
                                            }
                                          }}
                                          className="text-fg-muted hover:underline font-medium cursor-pointer"
                                        >
                                          Clear
                                        </button>
                                      </div>
                                    </div>

                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1 divide-y divide-line-subtle bg-surface p-1 rounded-lg border border-line/60">
                                      {getStoredTeamMembers().map((member) => {
                                        const memberIdStr = String(member.id);
                                        const userIds = regField?.visibleToUserIds || [];
                                        const isChecked = userIds.some(
                                          (id) => String(id) === memberIdStr || (member.email && String(id).toLowerCase() === member.email.toLowerCase())
                                        );
                                        return (
                                          <label
                                            key={memberIdStr}
                                            className="flex items-center gap-2 pt-1 pb-0.5 px-1 text-[11px] font-medium text-fg-secondary hover:text-fg hover:bg-surface-subtle rounded cursor-pointer select-none"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={isChecked}
                                              onChange={(e) => {
                                                if (regField) {
                                                  let nextIds: string[];
                                                  if (e.target.checked) {
                                                    nextIds = [...userIds.filter((id) => String(id) !== memberIdStr && (!member.email || String(id).toLowerCase() !== member.email.toLowerCase())), memberIdStr];
                                                  } else {
                                                    nextIds = userIds.filter((id) => String(id) !== memberIdStr && (!member.email || String(id).toLowerCase() !== member.email.toLowerCase()));
                                                  }
                                                  updateCustomField(regField.module || customFieldsModule, regField.id, {
                                                    key: regField.key,
                                                    visibilityType: "user",
                                                    visibleToUserIds: nextIds,
                                                  } as any);
                                                }
                                              }}
                                              className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                                            />
                                            <div className="flex items-center justify-between w-full min-w-0 pr-1">
                                              <span className="truncate font-medium">{member.name}</span>
                                              {member.role && (
                                                <span className="text-[10px] text-fg-subtle truncate ml-1 shrink-0">
                                                  {member.role}
                                                </span>
                                              )}
                                            </div>
                                          </label>
                                        );
                                      })}
                                    </div>
                                    <p className="text-[10px] text-fg-subtle italic">
                                      Only selected users and organization administrators can see this field.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Advanced Settings (Admin Only) */}
                      {isUserAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFieldMenu(null);
                            setShowConfigureSubmenu(false);
                            setEditingFieldDef(regField);
                          }}
                          className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-fg-soft hover:bg-surface-subtle transition-colors cursor-pointer border-b border-line-subtle pb-1 mb-1"
                        >
                          <div className="flex items-center gap-2">
                            <Sliders className="w-3.5 h-3.5 text-primary-fg-600" />
                            <span>Advanced Settings</span>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-fg-subtle" />
                        </button>
                      )}

                      {/* 2. Hide (Available to all users) */}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFieldMenu(null);
                          setShowConfigureSubmenu(false);
                          handleRemoveFieldFromSection(sectionId, key);
                          toast.success(`Field "${regField?.label || key}" hidden`);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-fg-secondary hover:bg-surface-subtle transition-colors cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5 text-fg-subtle" />
                        <span>Hide</span>
                      </button>

                      {/* 3. Show Always (Available to all users) */}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFieldMenu(null);
                          setShowConfigureSubmenu(false);
                          if (regField) {
                            const nextVal = !Boolean(regField.showAlways);
                            updateCustomField(regField.module || customFieldsModule, regField.id, { key: regField.key, showAlways: nextVal });
                            toast.success(`Field "${regField.label || key}" ${nextVal ? "set to show always" : "will auto-hide when empty"}`);
                          }
                        }}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-medium text-fg-secondary hover:bg-surface-subtle transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Eye className="w-3.5 h-3.5 text-fg-subtle" />
                          <span>Show always</span>
                        </div>
                        {regField?.showAlways && <Check className="w-3.5 h-3.5 text-success-fg-600" />}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {regField?.permissions?.canHide !== false && (
              <button
                type="button"
                onClick={() => handleRemoveFieldFromSection(sectionId, key)}
                className="p-0.5 text-fg-faint hover:text-accent-rose-fg-500 rounded transition-colors cursor-pointer"
                title="Remove field from section"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Input Rendering by Key / Type */}
        {regField && (regField.inputType === "new_list" || regField.inputType === "money" || regField.inputType === "user" || regField.inputType === "yes_no" || regField.inputType === "table" || regField.inputType === "group" || regField.inputType === "multiselect" || regField.inputType === "crm_bind") ? (
          <FieldInputRenderer
            field={fieldOptionsOverride?.[key] ? { ...regField, options: fieldOptionsOverride[key] } : regField}
            value={effectiveVal !== undefined ? effectiveVal : regField.defaultValue}
            onChange={(val) => setVal(val)}
            mode="runtime"
          />
        ) : key === "name" || key === "client_name" ? (
          <input
            type="text"
            value={rawVal || ""}
            onChange={(e) => setVal(e.target.value)}
            placeholder={mode === "service" ? (regField?.placeholder || "e.g. Initial Consultation") : "Enter full name"}
            className="w-full px-3 py-1.5 bg-surface-subtle/70 border border-line rounded-lg text-xs font-medium text-fg-soft focus:outline-none focus:bg-surface focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
        ) : key === "email" || key === "email_id" ? (
          <div className="flex items-center justify-between bg-surface-subtle/70 border border-line rounded-lg px-2.5 py-1.5 text-fg-soft font-medium">
            <input
              type="email"
              value={rawVal || ""}
              onChange={(e) => setVal(e.target.value)}
              placeholder="client@email.com"
              className="w-full bg-transparent text-xs text-fg-soft focus:outline-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <button
              type="button"
              onClick={() => handleCopy(rawVal || "", "Email")}
              className="p-1 text-fg-subtle hover:text-fg-tertiary rounded transition-colors shrink-0 cursor-pointer"
              title="Copy email"
            >
              {copiedKey === "Email" ? (
                <Check className="w-3.5 h-3.5 text-success-fg-500" />
              ) : (
                <Mail className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        ) : key === "phone" ? (
          (() => {
            const PHONE_CODES = [
              { flag: "🇺🇸", code: "+1" },
              { flag: "🇮🇳", code: "+91" },
              { flag: "🇬🇧", code: "+44" },
              { flag: "🇦🇪", code: "+971" },
              { flag: "🇦🇺", code: "+61" },
              { flag: "🇸🇬", code: "+65" },
              { flag: "🇩🇪", code: "+49" },
              { flag: "🇫🇷", code: "+33" },
              { flag: "🇯🇵", code: "+81" },
              { flag: "🇸🇦", code: "+966" },
            ];
            const strVal = String(rawVal || "").trim();
            const matchedPrefix = PHONE_CODES.find((c) => strVal.startsWith(c.code));
            const fallbackCode = (client as any)?.countryCode || "+1";
            const activeCode = matchedPrefix ? matchedPrefix.code : fallbackCode;
            const localNumber = matchedPrefix
              ? strVal.slice(matchedPrefix.code.length).trim()
              : strVal.replace(/^\+\d+\s*/, "").trim();

            return (
              <div className="flex items-center gap-1.5 bg-surface-subtle/70 border border-line rounded-lg px-2 py-1 text-fg-soft font-medium">
                <select
                  aria-label="Country code"
                  value={PHONE_CODES.some((c) => c.code === activeCode) ? activeCode : "+1"}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setVal(localNumber ? `${nextCode} ${localNumber}` : nextCode);
                  }}
                  className="bg-transparent text-xs font-semibold text-fg-soft focus:outline-none cursor-pointer pr-1 border-r border-line shrink-0"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {PHONE_CODES.map((c) => (
                    <option key={c.code} value={c.code} title={c.code}>
                      {c.flag}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  value={localNumber}
                  onChange={(e) => {
                    const nextNum = e.target.value;
                    setVal(nextNum ? `${activeCode} ${nextNum}` : "");
                  }}
                  placeholder="(555) 000-0000"
                  className="w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-fg-soft focus:outline-none px-1"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(localNumber ? `${activeCode} ${localNumber}` : "", "Phone number")
                  }
                  className="p-1 text-fg-subtle hover:text-fg-tertiary rounded transition-colors shrink-0 cursor-pointer"
                  title="Copy phone"
                >
                  {copiedKey === "Phone number" ? (
                    <Check className="w-3.5 h-3.5 text-success-fg-500" />
                  ) : (
                    <PhoneOutgoing className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            );
          })()
        ) : key === "location" ? (
          <div className="flex items-center gap-1.5 bg-surface-subtle/70 border border-line rounded-lg px-2.5 py-1.5">
            <MapPin className="w-3 h-3 text-fg-subtle shrink-0" />
            <input
              type="text"
              value={rawVal || ""}
              onChange={(e) => setVal(e.target.value)}
              placeholder="City, State"
              className="w-full bg-transparent text-xs text-fg-soft focus:outline-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
          </div>
        ) : key === "country" ? (
          <div className="flex items-center gap-1.5 bg-surface-subtle/70 border border-line rounded-lg px-2.5 py-1.5">
            <Globe className="w-3 h-3 text-fg-subtle shrink-0" />
            <input
              type="text"
              value={rawVal || ""}
              onChange={(e) => setVal(e.target.value)}
              placeholder="Country"
              className="w-full bg-transparent text-xs text-fg-soft focus:outline-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
          </div>
        ) : key === "status" ? (
          <select
            value={rawVal || "Active"}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-3 py-1.5 bg-surface border border-line rounded-lg text-xs font-semibold text-fg-soft focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        ) : key === "responsible" ? (
          <div className="relative">
            <div
              onClick={() => setResponsibleDropdownOpen(!responsibleDropdownOpen)}
              className="flex items-center justify-between bg-surface border border-line rounded-lg px-3 py-1.5 cursor-pointer hover:border-primary-400 transition-all"
            >
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-primary-100 text-primary-fg-700 font-bold flex items-center justify-center text-[10px]">
                  {(rawVal || "Unassigned").charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-semibold text-fg-soft">
                  {rawVal || "Unassigned"}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-fg-subtle" />
            </div>

            {responsibleDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setResponsibleDropdownOpen(false)}
                />
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-surface rounded-xl shadow-xl border border-line py-1 overflow-hidden">
                  {teamMembers.map((person) => (
                    <button
                      key={person}
                      type="button"
                      onClick={() => {
                        setVal(person);
                        setResponsibleDropdownOpen(false);
                        toast.success(`Assigned to ${person}`);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-primary-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="w-5 h-5 rounded-full bg-primary-100 text-primary-fg-700 font-bold flex items-center justify-center text-[10px]">
                        {person.charAt(0)}
                      </div>
                      <span className="text-xs font-medium text-fg-soft">{person}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : key === "processes" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedProcesses && selectedProcesses.length > 0 ? (
              selectedProcesses.map((proc, pIdx) => (
                <div
                  key={pIdx}
                  className="group relative inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary-50 border border-primary-200 text-primary-fg-700 text-xs font-semibold rounded-lg shadow-2xs select-none"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <span>{proc}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = selectedProcesses.filter((_, i) => i !== pIdx);
                      onSelectedProcessesChange(updated);
                    }}
                    className="w-3.5 h-3.5 rounded-full hover:bg-primary-100 flex items-center justify-center text-primary-fg-400 hover:text-primary-fg-700 transition-colors cursor-pointer"
                    title="Remove process"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))
            ) : (
              <span className="text-xs text-muted-foreground italic">No processes assigned</span>
            )}

            {availableProcesses.length > 0 && (
              <DropdownMenu open={processDropdownOpen} onOpenChange={setProcessDropdownOpen}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 px-2 py-0.5 border border-dashed border-line-strong text-fg-tertiary hover:border-primary-400 hover:text-primary-fg-600 text-xs rounded-md font-medium transition-colors cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Assign</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-52">
                  {availableProcesses
                    .filter((p) => !selectedProcesses.includes(p))
                    .map((proc) => (
                      <DropdownMenuItem
                        key={proc}
                        onClick={() => {
                          onSelectedProcessesChange([...selectedProcesses, proc]);
                          toast.success(`${proc} added`);
                          setProcessDropdownOpen(false);
                        }}
                      >
                        {proc}
                      </DropdownMenuItem>
                    ))}
                  {availableProcesses.filter((p) => !selectedProcesses.includes(p)).length === 0 && (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">All processes assigned</div>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        ) : !regField && (key === "prescribed_medications" || key === "medications") ? (
          <div className="space-y-3">
            {(() => {
              let medsList: any[] = [];
              if (Array.isArray(rawVal)) {
                medsList = rawVal;
              } else if (typeof rawVal === "string" && rawVal.trim()) {
                try {
                  const parsed = JSON.parse(rawVal);
                  if (Array.isArray(parsed)) medsList = parsed;
                } catch {
                  medsList = rawVal
                    .split("\n")
                    .filter((l: string) => l.trim())
                    .map((l: string, idx: number) => {
                      const parts = l.replace(/^\d+\.\s*/, "").split(/[|()\-]+/).map((s: string) => s.trim());
                      return {
                        id: `med-${idx + 1}`,
                        name: parts[0] || "Paracetamol",
                        strength: parts[1] || "500 mg",
                        form: parts[2] || "Tablet",
                        dosage: parts[3] || "1 tablet",
                        frequency: parts[4] || "Up to 3 times/day as needed",
                        duration: parts[5] || "3 days",
                      };
                    });
                }
              }

              if (medsList.length === 0) {
                medsList = [
                  {
                    id: "med-1",
                    name: "Paracetamol",
                    strength: "500 mg",
                    form: "Tablet",
                    dosage: "1 tablet",
                    frequency: "Up to 3 times/day as needed",
                    duration: "3 days",
                  },
                ];
              }

              return (
                <div className="space-y-3">
                  {medsList.map((med: any, mIdx: number) => (
                    <div
                      key={med.id || mIdx}
                      className="p-3 bg-surface border border-line rounded-xl shadow-2xs space-y-2.5 hover:border-line-strong transition-colors"
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-line-subtle">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                          <span className="w-5 h-5 rounded-full bg-primary-50 text-primary-fg-700 flex items-center justify-center text-[10px] font-bold">
                            {mIdx + 1}
                          </span>
                          <span>Medication {mIdx + 1}</span>
                        </div>
                        {medsList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = medsList.filter((_: any, i: number) => i !== mIdx);
                              setVal(updated);
                              toast.success(`Medication ${mIdx + 1} removed`);
                            }}
                            className="p-1 text-fg-subtle hover:text-danger-fg-600 rounded-md hover:bg-danger-50 transition-colors cursor-pointer"
                            title="Remove medication"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="col-span-2">
                          <label className="block text-[10px] font-semibold text-fg-muted uppercase tracking-wider mb-0.5">
                            Medicine Name
                          </label>
                          <input
                            type="text"
                            value={med.name || ""}
                            onChange={(e) => {
                              const updated = [...medsList];
                              updated[mIdx] = { ...updated[mIdx], name: e.target.value };
                              setVal(updated);
                            }}
                            placeholder="e.g. Paracetamol, Cetirizine"
                            className="w-full px-2.5 py-1.5 bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:bg-surface focus:border-primary-500"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-fg-muted uppercase tracking-wider mb-0.5">
                            Strength
                          </label>
                          <input
                            type="text"
                            value={med.strength || ""}
                            onChange={(e) => {
                              const updated = [...medsList];
                              updated[mIdx] = { ...updated[mIdx], strength: e.target.value };
                              setVal(updated);
                            }}
                            placeholder="e.g. 500 mg, 10 mg"
                            className="w-full px-2.5 py-1.5 bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:bg-surface focus:border-primary-500"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-fg-muted uppercase tracking-wider mb-0.5">
                            Form
                          </label>
                          <select
                            value={med.form || "Tablet"}
                            onChange={(e) => {
                              const updated = [...medsList];
                              updated[mIdx] = { ...updated[mIdx], form: e.target.value };
                              setVal(updated);
                            }}
                            className="w-full px-2.5 py-1.5 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500 cursor-pointer"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            <option value="Tablet">Tablet</option>
                            <option value="Syrup">Syrup</option>
                            <option value="Capsule">Capsule</option>
                            <option value="Eye Drops">Eye Drops</option>
                            <option value="Ointment">Ointment</option>
                            <option value="Injection">Injection</option>
                            <option value="Inhalation">Inhalation</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      const newMed = {
                        id: `med-${Date.now()}`,
                        name: "",
                        strength: "",
                        form: "Tablet",
                        dosage: "1 tablet",
                        frequency: "Once daily (OD)",
                        duration: "5 days",
                      };
                      setVal([...medsList, newMed]);
                      toast.success(`Medication ${medsList.length + 1} added`);
                    }}
                    className="w-full py-2 bg-surface-subtle hover:bg-surface-muted border border-dashed border-line-strong hover:border-line-stronger rounded-xl text-xs font-semibold text-fg-secondary flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Medication
                  </button>
                </div>
              );
            })()}
          </div>
        ) : regField ? (
          <FieldInputRenderer
            field={fieldOptionsOverride?.[key] ? { ...regField, options: fieldOptionsOverride[key] } : regField}
            value={effectiveVal}
            onChange={(val) => setVal(val)}
            mode="runtime"
            recordData={fieldValues}
          />
        ) : (regField?.inputType as string) === "chart" ? (
          <FieldInputRenderer field={regField} value={effectiveVal} onChange={(val) => setVal(val)} mode="runtime" recordData={fieldValues} />
        ) : regField?.inputType === "signature" ||
          regField?.inputType === "drawing" ||
          key.includes("signature") ||
          key.includes("drawing") ||
          (typeof rawVal === "string" && rawVal.startsWith("data:image")) ? (
          <SignatureDrawingPad
            label={label}
            value={typeof rawVal === "string" ? rawVal : ""}
            onChange={(val) => setVal(val)}
          />
        ) : key === "symptoms" ||
          key === "patient_instructions" ||
          key === "patient_precautions" ||
          regField?.key === "symptoms" ||
          regField?.key === "patient_instructions" ||
          regField?.key === "patient_precautions" ||
          (Array.isArray(rawVal) && (rawVal.length === 0 || typeof rawVal[0] === "string")) ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 min-h-[30px] p-2 bg-surface-subtle/70 border border-line rounded-lg">
              {(() => {
                const currentArr: string[] = Array.isArray(rawVal)
                  ? (rawVal as string[])
                  : typeof rawVal === "string" && rawVal.trim()
                    ? rawVal
                      .split(/[\n;]+/)
                      .map((s: string) => s.replace(/^[•\-\s]+/, "").trim())
                      .filter(Boolean)
                    : [];

                if (currentArr.length === 0) {
                  return (
                    <span className="text-xs text-muted-foreground italic">
                      No {label.toLowerCase()} added yet. Type below to add.
                    </span>
                  );
                }

                return currentArr.map((item: string, idx: number) => (
                  <div
                    key={idx}
                    className="group relative inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface border border-line-strong text-fg-soft text-xs font-semibold rounded-lg shadow-2xs select-none hover:border-primary-400 transition-colors"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <span>{typeof item === "string" ? item : JSON.stringify(item)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = currentArr.filter((_: any, i: number) => i !== idx);
                        setVal(updated);
                      }}
                      className="w-3.5 h-3.5 rounded-full hover:bg-surface-muted flex items-center justify-center text-fg-subtle hover:text-danger-fg-600 transition-colors cursor-pointer"
                      title="Remove"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ));
              })()}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                id={`input-add-${sectionId}-${key}`}
                placeholder={`+ Type ${label.toLowerCase()} and press Enter...`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.target as HTMLInputElement).value.trim()) {
                    e.preventDefault();
                    const val = (e.target as HTMLInputElement).value.replace(/^[•\-\s]+/, "").trim();
                    if (!val) return;
                    const arr: string[] = Array.isArray(rawVal)
                      ? [...rawVal]
                      : typeof rawVal === "string" && rawVal
                        ? rawVal.split(/[\n;]+/).map((s: string) => s.replace(/^[•\-\s]+/, "").trim()).filter(Boolean)
                        : [];
                    if (!arr.includes(val)) {
                      setVal([...arr, val]);
                    }
                    (e.target as HTMLInputElement).value = "";
                  }
                }}
                className="flex-1 px-3 py-1.5 text-xs bg-surface border border-line rounded-lg outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                style={{ fontFamily: "Outfit, sans-serif" }}
              />
              <button
                type="button"
                onClick={(e) => {
                  const input = document.getElementById(`input-add-${sectionId}-${key}`) as HTMLInputElement;
                  if (input && input.value.trim()) {
                    const val = input.value.replace(/^[•\-\s]+/, "").trim();
                    if (!val) return;
                    const arr: string[] = Array.isArray(rawVal)
                      ? [...rawVal]
                      : typeof rawVal === "string" && rawVal
                        ? rawVal.split(/[\n;]+/).map((s: string) => s.replace(/^[•\-\s]+/, "").trim()).filter(Boolean)
                        : [];
                    if (!arr.includes(val)) {
                      setVal([...arr, val]);
                    }
                    input.value = "";
                  }
                }}
                className="px-3 py-1.5 bg-surface-muted hover:bg-surface-strong text-fg-secondary text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Add
              </button>
            </div>
          </div>
        ) : regField?.inputType === "money" ? (
          /* ── Currency / Money Field ── */
          <div className="flex items-center bg-surface-subtle/70 border border-line rounded-lg overflow-hidden focus-within:bg-surface focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500 transition-all">
            <span className="px-3 py-1.5 text-xs font-bold text-fg-muted bg-surface-muted border-r border-line select-none">
              {CURRENCY_SYMBOLS[regField?.currency || "INR"] || regField?.currency || "₹"}
            </span>
            <input
              type="number"
              value={rawVal ?? ""}
              onChange={(e) => setVal(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-1.5 bg-transparent text-xs font-medium text-fg-soft outline-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
          </div>
        ) : regField?.inputType === "yes_no" ? (
          /* ── Yes / No Toggle ── */
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVal(rawVal === "Yes" ? "No" : "Yes")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${rawVal === "Yes"
                ? "bg-success-600 text-fg-on-emphasis shadow-xs"
                : rawVal === "No"
                  ? "bg-accent-rose-600 text-fg-on-emphasis shadow-xs"
                  : "bg-surface-muted text-fg-tertiary hover:bg-surface-strong"
                }`}
            >
              {rawVal || "Select (Yes / No)"}
            </button>
            <span className="text-xs text-fg-subtle">Click to toggle</span>
          </div>
        ) : regField?.inputType === "link" ? (
          /* ── Link Field ── */
          <div className="flex items-center justify-between bg-surface-subtle/70 border border-line rounded-lg px-2.5 py-1.5 focus-within:bg-surface focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500 transition-all">
            <LinkIcon className="w-3.5 h-3.5 text-fg-subtle shrink-0 mr-1.5" />
            <input
              type="url"
              value={rawVal || ""}
              onChange={(e) => setVal(e.target.value)}
              placeholder="https://example.com"
              className="w-full bg-transparent text-xs text-fg-soft outline-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            {rawVal && (
              <a
                href={rawVal.startsWith("http") ? rawVal : `https://${rawVal}`}
                target="_blank"
                rel="noreferrer"
                className="p-1 text-primary-fg-600 hover:text-primary-fg-700 rounded transition-colors shrink-0"
                title="Open link in new tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        ) : regField?.inputType === "whatsapp_link" ? (
          /* ── WhatsApp Link Field ── */
          <div className="flex items-center justify-between bg-surface-subtle/70 border border-line rounded-lg px-2.5 py-1.5 focus-within:bg-surface focus-within:border-success-500 focus-within:ring-1 focus-within:ring-success-500 transition-all">
            <span className="text-xs font-bold text-fg-muted mr-1">+91</span>
            <input
              type="tel"
              value={rawVal || ""}
              onChange={(e) => setVal(e.target.value)}
              placeholder="9876543210"
              className="w-full bg-transparent text-xs text-fg-soft outline-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            {rawVal && (
              <a
                href={`https://wa.me/${rawVal.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="px-2 py-0.5 bg-success-50 text-success-fg-700 hover:bg-success-100 rounded text-[10px] font-bold shrink-0 transition-colors"
              >
                Chat ↗
              </a>
            )}
          </div>
        ) : regField?.inputType === "file" ? (
          /* ── File / Attachment Field ── */
          (() => {
            const fileInputId = `file-upload-${sectionId}-${key}`;
            const accepted =
              regField.mediaConfig?.acceptedFormats && regField.mediaConfig.acceptedFormats.length > 0
                ? regField.mediaConfig.acceptedFormats
                    .map((f) => (f.startsWith(".") ? f : `.${f.toLowerCase()}`))
                    .join(",")
                : ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp";
            return (
              <div
                onClick={() => {
                  if (isReadOnlyField) {
                    if (!rawVal) return;
                    const fileMeta =
                      typeof rawVal === "object" && rawVal !== null
                        ? {
                            fileName: String((rawVal as any).fileName || (rawVal as any).name || "Attachment"),
                            fileUrl: ((rawVal as any).dataUrl || (rawVal as any).url || "") as string,
                          }
                        : {
                            fileName: String(rawVal).startsWith("data:") ? `${label}.svg` : String(rawVal),
                            fileUrl: String(rawVal).startsWith("data:") || String(rawVal).startsWith("http") ? String(rawVal) : "",
                          };
                    setPreviewMediaField({ label, fileName: fileMeta.fileName, fileUrl: fileMeta.fileUrl || undefined });
                    return;
                  }
                  (document.getElementById(fileInputId) as HTMLInputElement | null)?.click();
                }}
                className="border-2 border-dashed border-line rounded-xl p-3 bg-surface-subtle/40 hover:bg-surface-subtle hover:border-primary-400 transition-all text-center cursor-pointer"
              >
                <input
                  id={fileInputId}
                  type="file"
                  accept={accepted}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const maxMb = regField.mediaConfig?.maxFileSizeMB || 10;
                    if (file.size > maxMb * 1024 * 1024) {
                      toast.error(`File exceeds ${maxMb}MB limit`);
                      e.target.value = "";
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = typeof reader.result === "string" ? reader.result : "";
                      onFieldValueChange?.(key, {
                        fileName: file.name,
                        name: file.name,
                        dataUrl,
                        size: file.size,
                      });
                    };
                    reader.readAsDataURL(file);
                    e.target.value = "";
                  }}
                />
                <Paperclip className="w-4 h-4 text-fg-subtle mx-auto mb-1" />
                <p className="text-xs font-semibold text-fg-tertiary">
                  {typeof rawVal === "object" && rawVal !== null
                    ? String((rawVal as any).fileName || (rawVal as any).name || `Upload ${label.toLowerCase()}`)
                    : String(rawVal || "").startsWith("data:")
                    ? `${label} attached`
                    : rawVal || `Upload ${label.toLowerCase()}`}
                </p>
                <p className="text-[10px] text-fg-subtle mt-0.5">
                  {regField.mediaConfig?.acceptedFormats && regField.mediaConfig.acceptedFormats.length > 0
                    ? regField.mediaConfig.acceptedFormats.join(", ")
                    : "PDF, DOCX, JPG"}
                  {regField.mediaConfig?.maxFileSizeMB ? ` up to ${regField.mediaConfig.maxFileSizeMB}MB` : " up to 10MB"}
                </p>
              </div>
            );
          })()
        ) : regField?.inputType === "select" ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="w-full flex items-center justify-between px-3 py-2 bg-surface border border-line hover:border-line-strong focus:border-primary-500 rounded-xl text-xs font-semibold text-fg-soft transition-all cursor-pointer shadow-2xs outline-none group text-left"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <span className={effectiveVal ? "text-fg-soft truncate" : "text-fg-subtle font-normal truncate"}>
                  {regField.options?.find(o => o.value === effectiveVal)?.label || effectiveVal || `Select ${label}...`}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle group-hover:text-fg-tertiary shrink-0 ml-2 transition-transform duration-150" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-72 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-50 animate-in fade-in-80 zoom-in-95"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {regField.options && regField.options.length > 0 ? (
                regField.options.map((opt) => {
                  const isSelected = effectiveVal === opt.value;
                  return (
                    <DropdownMenuItem
                      key={opt.id}
                      onClick={() => setVal(opt.value)}
                      className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer transition-colors ${isSelected
                        ? "bg-primary-50 text-primary-fg-700 font-semibold"
                        : "text-fg-secondary hover:bg-surface-subtle hover:text-fg"
                        }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0 ml-2" />}
                    </DropdownMenuItem>
                  );
                })
              ) : (
                ["Active", "Pending", "Completed"].map((optVal) => {
                  const isSelected = effectiveVal === optVal;
                  return (
                    <DropdownMenuItem
                      key={optVal}
                      onClick={() => setVal(optVal)}
                      className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer transition-colors ${isSelected
                        ? "bg-primary-50 text-primary-fg-700 font-semibold"
                        : "text-fg-secondary hover:bg-surface-subtle hover:text-fg"
                        }`}
                    >
                      <span className="truncate">{optVal}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0 ml-2" />}
                    </DropdownMenuItem>
                  );
                })
              )}
              {regField && regField.permissions?.canAddOptions !== false && (
                <div className="pt-1.5 mt-1 border-t border-line-subtle px-1">
                  <div className="flex items-center gap-1.5 p-1 bg-surface-subtle rounded-lg">
                    <input
                      type="text"
                      placeholder="+ Add option..."
                      value={newOptionInputs[regField.key] || ""}
                      onChange={(e) => {
                        e.stopPropagation();
                        setNewOptionInputs((prev) => ({ ...prev, [regField.key]: e.target.value }));
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddOptionToField(regField);
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 min-w-0 bg-surface border border-line rounded px-2 py-1 text-[11px] text-fg-soft placeholder:text-fg-subtle focus:outline-none focus:border-primary-500"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddOptionToField(regField);
                      }}
                      className="px-2 py-1 bg-primary-600 text-fg-on-emphasis rounded text-[11px] font-semibold hover:bg-primary-700 cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : regField?.inputType === "richtext" ? (
          /* ── Rich Text Field ── */
          <RichTextEditor
            value={typeof effectiveVal === "string" ? effectiveVal : ""}
            onChange={(html) => setVal(html)}
            placeholder={regField?.placeholder || `Enter ${label.toLowerCase()}...`}
            minRows={3}
          />
        ) : regField?.inputType === "textarea" ? (
          <textarea
            value={effectiveVal ?? ""}
            onChange={(e) => setVal(e.target.value)}
            placeholder={regField?.placeholder || `Enter ${label.toLowerCase()}`}
            rows={2}
            className="w-full px-3 py-1.5 bg-surface-subtle/70 border border-line rounded-lg text-xs font-medium text-fg-soft focus:outline-none focus:bg-surface focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all resize-y"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
        ) : (
          <input
            type={
              regField?.inputType === "email"
                ? "email"
                : regField?.inputType === "tel"
                  ? "tel"
                  : regField?.inputType === "date"
                    ? "date"
                    : regField?.inputType === "number"
                      ? "number"
                      : "text"
            }
            value={effectiveVal ?? ""}
            onChange={(e) => setVal(e.target.value)}
            placeholder={regField?.placeholder || `Enter ${label.toLowerCase()}`}
            className="w-full px-3 py-1.5 bg-surface-subtle/70 border border-line rounded-lg text-xs font-medium text-fg-soft focus:outline-none focus:bg-surface focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
        )}
      </div>
    );
  };

  // ── Render All Sections ───────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      {/* Sections List */}
      <div className="space-y-4">
        {visibleSections.map((section, sIdx) => {
          const isSectionDragged = draggedSectionIdx === sIdx;
          const isSectionDragOver = dragOverSectionIdx === sIdx;
          const isEditingThisTitle = editingSectionId === section.id;
          const registeredSec = allCustomSections.find((rs) => rs.id === section.id);
          const sectionPerms = section.permissions || registeredSec?.permissions;
          const canAddFields = sectionPerms ? sectionPerms.canAddFields !== false : true;
          const canEditSection = sectionPerms ? sectionPerms.canEdit !== false : true;
          const canHideSection = sectionPerms ? sectionPerms.canHide !== false : true;
          const isThisSectionActive = activeFieldMenu?.sectionId === section.id;

          return (
            <div
              key={section.id}
              draggable
              onDragStart={(e) => handleSectionDragStart(e, sIdx)}
              onDragOver={(e) => handleSectionDragOver(e, sIdx)}
              onDrop={(e) => handleSectionDrop(e, sIdx)}
              className={`bg-surface rounded-xl border transition-all shadow-xs ${isThisSectionActive ? "overflow-visible relative z-30" : "overflow-hidden relative z-0"
                } ${isSectionDragged
                  ? "opacity-30 border-2 border-dashed border-primary-500"
                  : isSectionDragOver
                    ? "border-primary-500 ring-2 ring-primary-500/20 bg-primary-50/30"
                    : "border-line hover:border-line-strong"
                }`}
            >
              {/* Section Header */}
              <div className="p-4 border-b border-line-subtle flex items-center justify-between gap-3 bg-surface">
                <div className="flex items-center gap-2 min-w-0">
                  {/* Grip Handle for Section Reordering */}
                  <span
                    className="cursor-grab active:cursor-grabbing text-fg-faint hover:text-fg-tertiary transition-colors p-1 -ml-1 rounded"
                    title="Drag to reorder this section"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>

                  {/* Section Title (Inline Editable) */}
                  {isEditingThisTitle ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingSectionTitle}
                        onChange={(e) => setEditingSectionTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveSectionTitle(section.id);
                          if (e.key === "Escape") setEditingSectionId(null);
                        }}
                        autoFocus
                        className="text-xs font-bold px-2 py-0.5 border border-primary-500 rounded bg-surface text-fg focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveSectionTitle(section.id)}
                        className="p-1 text-success-fg-600 hover:bg-success-50 rounded"
                        title="Save title"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSectionId(null)}
                        className="p-1 text-fg-subtle hover:bg-surface-muted rounded"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3
                          className="text-xs font-bold text-fg-secondary uppercase tracking-wider truncate"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {section.title}
                        </h3>
                        {canEditSection && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSectionId(section.id);
                              setEditingSectionTitle(section.title);
                            }}
                            className="p-0.5 text-fg-faint hover:text-fg-tertiary rounded opacity-0 group-hover:opacity-100 hover:opacity-100 transition-opacity"
                            title="Rename section"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {section.description && (
                        <p className="text-[11px] text-fg-subtle font-normal leading-tight truncate">
                          {section.description}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Section Action Controls */}
                <div className="flex items-center gap-1 shrink-0">
                  {/* Section Collapse/Expand Toggle Button */}
                  {(() => {
                    const isLockedClosed = Boolean(section.lockedCollapsed);
                    const isSectionCollapsed = isLockedClosed
                      ? true
                      : (collapsedDropdownSections[section.id] ?? Boolean(section.showAsDropdown));
                    return (
                      <button
                        type="button"
                        disabled={isLockedClosed}
                        onClick={() => {
                          if (isLockedClosed) return;
                          setCollapsedDropdownSections((prev) => ({
                            ...prev,
                            [section.id]: !isSectionCollapsed,
                          }));
                        }}
                        className={`p-1 rounded-lg transition-colors ${
                          isLockedClosed
                            ? "text-fg-faint cursor-not-allowed opacity-50"
                            : "text-fg-subtle hover:text-primary-fg-600 hover:bg-surface-muted cursor-pointer"
                        }`}
                        title={
                          isLockedClosed
                            ? "Section locked for current selection"
                            : isSectionCollapsed
                            ? "Expand section"
                            : "Collapse section"
                        }
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isSectionCollapsed ? "-rotate-90" : ""
                          }`}
                        />
                      </button>
                    );
                  })()}

                  {/* Configure Gear Button */}
                  <button
                    type="button"
                    onClick={() => setCustomizeSection(section)}
                    className="p-1 text-fg-subtle hover:text-primary-fg-600 rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
                    title="Customize layout & fields"
                  >
                    <SettingsIcon className="w-3.5 h-3.5" />
                  </button>

                  {/* Delete Section Button */}
                  {canHideSection && (section.isCustom || sections.length > 1) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(section.id)}
                      className="p-1 text-fg-faint hover:text-accent-rose-fg-500 rounded hover:bg-accent-rose-50 transition-colors cursor-pointer"
                      title="Delete section"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Section Fields Area */}
              {!(Boolean(section.lockedCollapsed) || (collapsedDropdownSections[section.id] ?? Boolean(section.showAsDropdown))) && (() => {
                const sectionGridCols = section.gridColumns && section.gridColumns > 0 ? section.gridColumns : 2;
                const isMultiCol = columns === 2;
                const gridContainerClass = isMultiCol
                  ? sectionGridCols === 1
                    ? "space-y-1"
                    : "grid grid-cols-1 gap-x-4 gap-y-2.5 items-start"
                  : "space-y-1";
                const spanAllClass = isMultiCol ? "md:col-span-full" : "";

                return (
                  <>
                  <div
                    className={`p-3 bg-surface min-h-[50px] ${gridContainerClass}`}
                    style={
                      isMultiCol && sectionGridCols > 1
                        ? {
                            display: "grid",
                            gridTemplateColumns: `repeat(${sectionGridCols}, minmax(0, 1fr))`,
                          }
                        : undefined
                    }
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggedField && section.fieldKeys.length === 0) {
                        setDragOverField({ sectionId: section.id, index: 0 });
                      }
                    }}
                    onDrop={(e) => {
                      if (draggedField && section.fieldKeys.length === 0) {
                        handleFieldDrop(e, section.id, 0);
                      }
                    }}
                  >
                    {renderSectionTop && renderSectionTop(section) && (
                      <div className={spanAllClass} style={isMultiCol ? { gridColumn: "1 / -1" } : undefined}>
                        {renderSectionTop(section)}
                      </div>
                    )}
                    {renderCustomSection && renderCustomSection(section) ? (
                      <div className={spanAllClass} style={isMultiCol ? { gridColumn: "1 / -1" } : undefined}>
                        {renderCustomSection(section)}
                      </div>
                    ) : section.fieldKeys.length === 0 ? (
                      <div
                        className={`py-5 px-3 flex items-center justify-between border border-dashed border-line rounded-lg bg-surface-subtle/50 ${spanAllClass}`}
                        style={isMultiCol ? { gridColumn: "1 / -1" } : undefined}
                      >
                        <p className="text-xs text-fg-subtle font-medium">
                          No fields in this section yet
                        </p>
                        {canAddFields && (
                          <button
                            type="button"
                            onClick={() => handleOpenSelectFieldForSection(section.id)}
                            className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 transition-colors cursor-pointer"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            <Plus className="w-3 h-3" /> Add Field
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        {(() => {
                          const visibleKeys = (section.fieldKeys || []).filter(
                            (key) => !(section.hiddenFieldKeys || []).includes(key)
                          );
                          if (visibleKeys.length === 0) {
                            return (
                              <div
                                className={`py-4 px-3 text-center border border-dashed border-line rounded-lg bg-surface-subtle/50 ${spanAllClass}`}
                                style={isMultiCol ? { gridColumn: "1 / -1" } : undefined}
                              >
                                <p className="text-xs text-fg-subtle font-medium">
                                  All fields in this section are currently hidden
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setCustomizeSection(section)}
                                  className="mt-1 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:underline inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <SettingsIcon className="w-3 h-3" /> Customize Layout
                                </button>
                              </div>
                            );
                          }
                          return visibleKeys.map((key, fIdx) => renderFieldInput(key, section.id, fIdx, section));
                        })()}
                        {canAddFields && (
                          <div className={`flex justify-end pt-2 pb-0.5 px-1 ${spanAllClass}`} style={isMultiCol ? { gridColumn: "1 / -1" } : undefined}>
                            <button
                              type="button"
                              onClick={() => handleOpenSelectFieldForSection(section.id)}
                              className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 transition-colors cursor-pointer bg-transparent p-0"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add Field</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {renderSectionFooter && renderSectionFooter(section) && <div className="px-3 pb-3 bg-surface">{renderSectionFooter(section)}</div>}
                  </>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Choose Layout & Add Section Buttons (At the bottom right of sections column) */}
      <div className="flex items-center justify-end gap-3 pt-1 px-1">
        {layoutEntity && (
          <ChooseLayoutControl<OverviewSection[]>
            entity={layoutEntity}
            currentPayload={sections}
            onApplyPayload={onSectionsChange}
            onResetToStandard={() => {
              if (standardSectionsRef.current) {
                onSectionsChange(standardSectionsRef.current);
              }
            }}
            align="right"
          />
        )}
        <button
          type="button"
          onClick={() => setAddSectionModalOpen(true)}
          className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 transition-colors cursor-pointer bg-transparent p-0"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Section</span>
        </button>
      </div>

      {/* ── Select Fields Modal ────────────────────────────────────────────── */}
      {fieldModalOpen && (
        <SelectFieldsModal
          onlyModules={effectiveModule === "process" ? ["process", "client"] : [effectiveModule]}
          initiallySelected={
            visibleSections.find((s) => s.id === targetSectionIdForField)?.fieldKeys || []
          }
          activeProcessId={activeProcessId}
          activeProcessName={activeProcessName}
          processStages={activeProcessStages}
          contactCategory={effectiveContactCategory}
          onClose={() => {
            setFieldModalOpen(false);
            setTargetSectionIdForField(null);
          }}
          onApply={handleApplySelectedFields}
        />
      )}

      {/* ── Create Custom Field Modal ──────────────────────────────────────── */}
      {createFieldModalOpen && (
        <CreateFieldModal
          lockModule={effectiveModule}
          initialContactCategory={effectiveContactCategory}
          activeProcessId={activeProcessId}
          activeProcessName={activeProcessName}
          processStages={activeProcessStages}
          onClose={() => setCreateFieldModalOpen(false)}
          onCreated={(newField) => {
            if (targetSectionIdForField) {
              handleApplySelectedFields([newField.key]);
            }
          }}
        />
      )}

      {/* ── Add Section Drawer (Same as Settings) ──────────────────────────── */}
      {addSectionModalOpen && (
        <AdminSectionDrawer
          section={null}
          initialModule={effectiveModule as Exclude<FieldModule, "deal">}
          initialContactCategory={effectiveModule === "client" ? effectiveContactCategory : undefined}
          activeProcessId={activeProcessId}
          activeProcessName={activeProcessName}
          processStages={activeProcessStages}
          isAdmin={false}
          onClose={() => setAddSectionModalOpen(false)}
          onSaved={(savedSection) => {
            const newSection: OverviewSection & Partial<SectionDefinition> = {
              id: savedSection.id,
              title: savedSection.title,
              description: savedSection.description,
              iconName: (savedSection.iconName as any) || "layers",
              isCustom: true,
              fieldKeys: savedSection.fieldKeys || [],
              permissions: savedSection.permissions,
              processIds: savedSection.processIds,
              scopingRules: savedSection.scopingRules,
              module: savedSection.module,
              source: savedSection.source,
            };
            onSectionsChange([...sections, newSection]);
            setAddSectionModalOpen(false);
            toast.success(`Section "${savedSection.title}" created`);
          }}
        />
      )}

      {/* ── Edit Custom Field Drawer ────────────────────────────────────────── */}
      {editingFieldDef && (
        <AdminFieldDrawer
          field={editingFieldDef}
          initialModule={(editingFieldDef.module as Exclude<FieldModule, "deal">) || (customFieldsModule === "deal" ? "process" : customFieldsModule)}
          activeProcessId={activeProcessObj?.id}
          activeProcessName={activeProcessName}
          processStages={activeProcessStages || (availablePipelineStages.length > 0 ? availablePipelineStages.map((s) => ({ id: s, name: s })) : undefined)}
          isAdmin={isUserAdmin}
          hideAdminControls={true}
          onClose={() => setEditingFieldDef(null)}
          onHide={(f) => {
            const targetSec = sections.find((s) => s.fieldKeys?.includes(f.key));
            if (targetSec) {
              handleRemoveFieldFromSection(targetSec.id, f.key);
            }
            setEditingFieldDef(null);
          }}
          onSaved={(savedField) => {
            setEditingFieldDef(null);
            toast.success(`Field "${savedField.label}" updated`);
          }}
        />
      )}

      {/* ── Customize Layout Modal ────────────────────────────────────────── */}
      {previewMediaField && (
        <Modal
          isOpen={true}
          onClose={() => setPreviewMediaField(null)}
          title={previewMediaField.label}
          maxWidth="lg"
          zIndex={10020}
        >
          <div className="p-5 space-y-4">
            {previewMediaField.fileUrl ? (
              previewMediaField.fileUrl.startsWith("data:image") ||
              /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(previewMediaField.fileName) ? (
                <div className="border border-line rounded-xl p-3 bg-surface-subtle flex items-center justify-center">
                  <img
                    src={previewMediaField.fileUrl}
                    alt={previewMediaField.fileName}
                    className="max-w-full max-h-[60vh] object-contain rounded-lg"
                  />
                </div>
              ) : (
                <iframe
                  src={previewMediaField.fileUrl}
                  title={previewMediaField.fileName}
                  className="w-full h-[60vh] border border-line rounded-xl bg-white"
                />
              )
            ) : (
              <div className="border border-line rounded-xl p-6 bg-surface-subtle text-center space-y-1">
                <FileText className="w-8 h-8 text-fg-muted mx-auto" />
                <p className="text-sm font-semibold text-fg">{previewMediaField.fileName}</p>
                <p className="text-xs text-fg-muted">
                  Verified document record attached to this profile.
                </p>
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-subtle">
              {previewMediaField.fileUrl && (
                <a
                  href={previewMediaField.fileUrl}
                  download={previewMediaField.fileName}
                  className="h-9 px-4 rounded-lg bg-primary text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setPreviewMediaField(null)}
                className="h-9 px-4 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
      {customizeSection && (
        <CustomizeLayoutModal
          isOpen={true}
          section={customizeSection}
          allRegistryFields={allRegistryFields}
          onClose={() => setCustomizeSection(null)}
          onSave={(newKeys, hiddenKeys, widths, reqKeys, gridCols, showAsDropdown) => {
            handleSaveSectionLayout(
              customizeSection.id,
              newKeys,
              hiddenKeys,
              widths,
              reqKeys,
              gridCols,
              showAsDropdown
            );
          }}
          onReset={() => {
            handleResetSectionLayout(customizeSection.id);
          }}
        />
      )}
    </div>
  );
}

// ── Customize Layout Modal ───────────────────────────────────────────────────
interface CustomizeLayoutModalProps {
  isOpen: boolean;
  section: OverviewSection;
  allRegistryFields: FieldDefinition[];
  onClose: () => void;
  onSave: (
    fieldKeys: string[],
    hiddenFieldKeys: string[],
    fieldWidths: Record<string, "full" | "half">,
    requiredFieldKeys: string[],
    gridColumns: number,
    showAsDropdown: boolean
  ) => void;
  onReset: () => void;
}

function CustomizeLayoutModal({
  isOpen,
  section,
  allRegistryFields,
  onClose,
  onSave,
  onReset,
}: CustomizeLayoutModalProps) {
  const [orderedKeys, setOrderedKeys] = useState<string[]>(() => section.fieldKeys || []);
  const [hiddenKeys, setHiddenKeys] = useState<string[]>(() => section.hiddenFieldKeys || []);
  const [fieldWidths, setFieldWidths] = useState<Record<string, "full" | "half">>(() => section.fieldWidths || {});
  const [requiredKeys, setRequiredKeys] = useState<string[]>(() => section.requiredFieldKeys || []);
  const [gridColumns, setGridColumns] = useState<number>(() => section.gridColumns || 2);
  const [showAsDropdown, setShowAsDropdown] = useState<boolean>(() => Boolean(section.showAsDropdown));

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  useEffect(() => {
    setOrderedKeys(section.fieldKeys || []);
    setHiddenKeys(section.hiddenFieldKeys || []);
    setFieldWidths(section.fieldWidths || {});
    setRequiredKeys(section.requiredFieldKeys || []);
    setGridColumns(section.gridColumns || 2);
    setShowAsDropdown(Boolean(section.showAsDropdown));
  }, [section]);

  if (!isOpen) return null;

  const toggleVisibility = (key: string) => {
    setHiddenKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleWidth = (key: string) => {
    setFieldWidths((prev) => {
      const current = prev[key];
      const next = current === "full" ? "half" : "full";
      return { ...prev, [key]: next };
    });
  };

  const handleDragStart = (e: React.DragEvent, idx: number) => {
    e.dataTransfer.setData("text/plain", String(idx));
    e.dataTransfer.effectAllowed = "move";
    setDraggedIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIdx !== idx) {
      setDragOverIdx(idx);
    }
  };

  const handleDrop = (e: React.DragEvent, dropIdx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === dropIdx) {
      setDraggedIdx(null);
      setDragOverIdx(null);
      return;
    }
    const next = [...orderedKeys];
    const [moved] = next.splice(draggedIdx, 1);
    next.splice(dropIdx, 0, moved);
    setOrderedKeys(next);
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const getBadgeType = (key: string, regField?: FieldDefinition) => {
    if (regField?.inputType) {
      if (regField.inputType === "crm_bind" || (regField.inputType as string) === "relationship") return "BIND";
      if (regField.inputType === "group" || regField.inputType === "group_repeatable") return "GROUP";
      if (regField.inputType === "list_select" || regField.inputType === "list_open" || regField.inputType === "new_list" || regField.inputType === "multiselect") return "SELECT";
      return regField.inputType.toUpperCase();
    }
    if (key.includes("phone")) return "PHONE";
    if (key.includes("email")) return "EMAIL";
    if (key.includes("date") || key.includes("dob") || key.includes("time")) return "DATE";
    if (key.includes("source") || key.includes("type") || key.includes("status") || key.includes("gender")) return "SELECT";
    if (key.includes("partner") || key.includes("employee") || key.includes("referred")) return "BIND";
    return "TEXT";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emphasis/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-surface rounded-2xl shadow-2xl border border-line-subtle w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header matching screenshot */}
        <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3 border-b border-line-subtle/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-fg-600 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5 text-primary-fg-600" />
            </div>
            <div>
              <h3 className="text-base font-bold text-fg leading-snug">
                Customize Layout
              </h3>
              <p className="text-xs text-fg-muted leading-tight">
                {section.title} <span className="text-fg-subtle">(only visible to you)</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-fg-subtle hover:text-fg-tertiary rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Grid Selection for Expanded View */}
        <div className="px-5 py-3 bg-surface-subtle/80 border-b border-line-subtle flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-fg-soft block">
              Number of Columns
            </span>
            <span className="text-[11px] text-fg-subtle">
              Columns layout in expanded view
            </span>
          </div>
          <div className="flex items-center gap-2 bg-surface border border-line rounded-xl px-3 py-1.5 shadow-2xs">
            <input
              type="number"
              min={1}
              max={12}
              value={gridColumns}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val >= 1) {
                  setGridColumns(val);
                }
              }}
              className="w-12 text-center text-xs font-bold text-fg-soft focus:outline-none focus:ring-1 focus:ring-primary-500 rounded bg-surface-subtle py-1 border border-line"
              title="Number of columns"
            />
            <span className="text-xs font-medium text-fg-muted">
              {gridColumns === 1 ? "column" : "columns"}
            </span>
          </div>
        </div>

        {/* Collapsed by default Toggle */}
        <label className="px-5 py-3 bg-surface-subtle/50 border-b border-line-subtle flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="text-xs font-semibold text-fg-soft block">
              Collapsed by default
            </span>
            <span className="text-[11px] text-fg-subtle">
              Start with this section closed when opening this view
            </span>
          </div>
          <input
            type="checkbox"
            checked={showAsDropdown}
            onChange={(e) => setShowAsDropdown(e.target.checked)}
            className="w-4 h-4 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
          />
        </label>

        {/* Instruction text */}
        <div className="px-5 py-2.5 text-xs text-fg-muted leading-relaxed bg-surface-subtle/50 border-b border-line-subtle">
          Drag items to reorder how fields appear for you.
        </div>

        {/* List of field cards */}
        <div className="p-4 space-y-2.5 overflow-y-auto flex-1 custom-scrollbar">
          {orderedKeys.length === 0 ? (
            <div className="py-8 text-center text-xs text-fg-subtle border border-dashed border-line rounded-xl">
              No fields in this section to customize.
            </div>
          ) : (
            orderedKeys.map((key, idx) => {
              const regField = allRegistryFields.find((f) => f.key === key);
              const label =
                regField?.label ||
                key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
              const badgeType = getBadgeType(key, regField);
              const isDragging = draggedIdx === idx;
              const isOver = dragOverIdx === idx;

              return (
                <div
                  key={key}
                  draggable
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={(e) => handleDrop(e, idx)}
                  onDragEnd={handleDragEnd}
                  className={`group rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-all select-none ${
                    isDragging
                      ? "opacity-30 border-dashed border-primary-400 bg-primary-50/40"
                      : isOver
                      ? "border-primary-400 bg-primary-50/30 ring-2 ring-primary-300/40"
                      : "border-line bg-surface hover:border-line-strong shadow-2xs"
                  }`}
                >
                  {/* Left: Drag grip, label */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className="cursor-grab active:cursor-grabbing text-fg-subtle hover:text-fg-tertiary p-0.5 shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <span
                      className="text-xs sm:text-sm font-semibold truncate text-fg-soft"
                      title={label}
                    >
                      {label}
                    </span>
                  </div>

                  {/* Right: Field type badge */}
                  <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-surface-muted text-fg-muted uppercase shrink-0">
                    {badgeType}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer matching screenshot */}
        <div className="px-5 py-3.5 bg-surface-subtle border-t border-line-subtle flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-fg-tertiary hover:text-fg flex items-center gap-1.5 transition-colors cursor-pointer py-1.5 px-2 rounded-lg hover:bg-surface-strong/50"
          >
            <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
            <span>Reset to default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-strong/50 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(orderedKeys, hiddenKeys, fieldWidths, requiredKeys, gridColumns, showAsDropdown)}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm shadow-primary-500/20 transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-fg-on-emphasis stroke-[2.5]" />
              <span>Save Layout</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
