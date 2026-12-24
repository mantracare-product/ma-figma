import TaskFormsPicker from "./TaskFormsPicker";
import { getStoredForms } from "../../../data/forms";
import type { TaskAttachedForm } from "../../../types/task";
import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  CheckSquare,
  Star,
  Clock,
  Repeat,
  Paperclip,
  Plus,
  Trash2,
  X,
  FileText,
  User,
  Users,
  Eye,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  Check,
  Building2,
  Shield,
  Globe,
  Calendar,
  FileCode,
  Link as LinkIcon,
  Image as ImageIcon,
  Video as VideoIcon,
  Upload,
  AlertCircle,
  Sparkles,
  Info,
  Download,
  Search,
  ListTodo,
  Play,
  Settings,
  MoreVertical,
  BookmarkPlus,
} from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { CircularProgressRing } from "../ui/CircularProgressRing";
import { InfoTooltip } from "../help/InfoTooltip";
import { Tooltip } from "../ui/Tooltip";
import {
  TaskEntity,
  TaskScopeLevel,
  TaskStatus,
  TaskChecklist,
  TaskChecklistItem,
  TaskObserver,
  TaskRecurrenceConfig,
  TaskTimePlanningConfig,
  TaskFileAttachment,
  TaskAssigneeScope,
  TaskStudioItem,
  TaskStudioItemResource,
  TaskStudioResourceType,
  TaskResponsiblePerson,
  TaskType,
  TaskNurtureConfig,
  NurtureSurface,
  NurtureTriggerEvent,
  TaskDeadlineSettings,
  TaskTemplate,
} from "../../../types/task";
import { getEmbedVideoUrl, summarizeNurtureResources } from "../../../lib/taskNurtureStore";
import { useProcessStore, DEFAULT_TASK_PROCESSES, Stage } from "../../../lib/useProcessStore";
import { useTeamMembers } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import { useResources } from "../../../lib/resourcesStore";
import { initialClients } from "../../../data/canonicalClients";
import { useAuth } from "../../context/AuthContext";
import { toast } from "sonner";
import { AdminControlAccordion } from "../../pages/admin/components/AdminControlAccordion";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import type { QuickTaskDraft } from "./TaskQuickCreateModal";
import {
  TaskAssigneePicker,
  AssigneePickerMode,
  getMembersForDepartment,
} from "./TaskAssigneePicker";

export interface TaskQuickCreateDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateTask: (taskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">) => void;
  onCreateMultipleTasks?: (tasksData: Array<Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">>) => TaskEntity[] | void;
  onUpdateTask?: (id: string, patch: Partial<TaskEntity>) => void;
  onSaveAsTemplate?: (templateData: Omit<TaskTemplate, "id" | "createdAt" | "updatedAt">) => void;
  isTemplateMode?: boolean;
  templateToEdit?: TaskTemplate | null;
  initialTemplate?: TaskTemplate | null;
  taskToEdit?: TaskEntity | null;
  initialDraft?: QuickTaskDraft | null;
  isAdmin?: boolean;
  taskStages?: Stage[];
  defaultWorkflowName?: string;
  defaultWorkflowId?: string;
}

const CONTACT_CATEGORIES = ["All Categories", "Client", "Lead", "Supplier", "Vendor"];

export const CATEGORY_ROLES_CATALOG: Record<string, string[]> = {
  Healthcare: [
    "Lead Physician",
    "Clinical Director",
    "Clinical Intake Coordinator",
    "Care Coordinator",
    "Practice Billing Specialist",
    "Chief Medical Officer",
    "Cardiologist",
    "General Practitioner",
    "Staff Nurse",
    "Practice Manager",
  ],
  Automobile: [
    "Dealership Service Advisor",
    "Fleet Maintenance Lead",
    "Master Technician",
    "Parts Specialist",
    "EV Diagnostic Specialist",
    "Service Center Manager",
  ],
  "Coaching & Advisory": [
    "Executive Practice Advisory Lead",
    "Executive Leadership Coach",
    "Career Advisory Specialist",
    "Client Advisory Manager",
    "Life & Wellness Coach",
  ],
  "Household Care": [
    "Field Service Dispatcher",
    "HVAC Service Lead",
    "Master Electrician",
    "Operations Dispatcher",
    "Service Route Coordinator",
  ],
  "IT/Tech": [
    "IT Technical Support Agent",
    "Cloud Solutions Architect",
    "Cybersecurity Analyst",
    "DevOps Specialist",
    "Data Infrastructure Lead",
    "Systems Administrator",
  ],
  "Real Estate": [
    "Property Leasing Manager",
    "Commercial Broker Associate",
    "Property Operations Lead",
    "Tenant Relations Coordinator",
    "HOA Community Manager",
  ],
  "Wellness & Lifestyle": [
    "Wellness Director",
    "Physical Therapist",
    "Nutritionist",
    "Clinic Coordinator",
    "Mindfulness & Yoga Coach",
  ],
};

// Size limit for uploads stored in localStorage (1 MB)
const MAX_UPLOAD_BYTES = 1024 * 1024; // 1 MB

interface SearchablePickerOption {
  id: string;
  name: string;
  subtitle?: string;
  avatar?: string;
  badge?: string;
}

interface SearchableMultiSelectPickerProps {
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  options: SearchablePickerOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  autoRoleText?: string | null;
}

function SearchableMultiSelectPicker({
  label,
  placeholder = "+ Click to select...",
  searchPlaceholder = "Search...",
  options,
  selectedIds,
  onChange,
  autoRoleText,
}: SearchableMultiSelectPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q))
    );
  }, [options, search]);

  const handleToggle = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredOptions.map((o) => o.id);
    const combined = Array.from(new Set([...selectedIds, ...filteredIds]));
    onChange(combined);
  };

  const handleClearAll = () => {
    onChange([]);
  };

  return (
    <div className="space-y-1.5" ref={dropdownRef}>
      <label className="text-[13px] font-medium text-fg-secondary block">{label}</label>
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line hover:border-line-strong rounded-lg text-fg-soft flex items-center justify-between transition-colors cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
        >
          <span className={selectedIds.length > 0 ? "text-fg font-medium" : "text-fg-subtle font-normal truncate"}>
            {selectedIds.length > 0
              ? `${selectedIds.length} selected`
              : autoRoleText || placeholder}
          </span>
          <ChevronDown className={`w-4 h-4 text-fg-subtle shrink-0 ml-2 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-lg shadow-xl z-50 p-2 space-y-2 animate-in fade-in zoom-in-95 duration-100">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full text-xs pl-8 pr-7 py-1.5 bg-surface-subtle border border-line rounded-md text-fg-soft focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary-500 placeholder:text-fg-subtle"
                autoFocus
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg-tertiary p-0.5 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Quick Actions */}
            <div className="flex items-center justify-between text-[11px] px-1 text-fg-muted pt-0.5 border-b border-line-subtle pb-1.5">
              <span>{filteredOptions.length} available</span>
              <div className="flex items-center gap-2 font-semibold">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="text-primary-fg-600 hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <span>&bull;</span>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-fg-muted hover:text-accent-rose-fg-600 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Options List */}
            <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
              {filteredOptions.length === 0 ? (
                <div className="py-4 text-center text-xs text-fg-subtle italic">
                  No matching results found
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isChecked = selectedIds.includes(opt.id);
                  return (
                    <div
                      key={opt.id}
                      onClick={() => handleToggle(opt.id)}
                      className={`flex items-center gap-2.5 p-2 rounded-md text-xs cursor-pointer transition-colors ${isChecked ? "bg-primary-50/40 text-primary-fg-900 font-medium" : "hover:bg-surface-subtle text-fg-secondary"
                        }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${isChecked
                          ? "bg-primary-600 border-primary-600 text-fg-on-emphasis"
                          : "border-line-strong bg-surface"
                          }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="min-w-0 flex-1 truncate">
                        <span className="truncate">{opt.name}</span>
                        {opt.subtitle && (
                          <span className="text-[11px] text-fg-subtle font-normal ml-1.5">
                            ({opt.subtitle})
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface StudioDraftItem {
  id: string;
  title: string;
  description: string;
  checklistId?: string;
  checklistTitle?: string;
  isImportant: boolean;
  resourceType: "none" | TaskStudioResourceType;
  resourceSource: "upload" | "url";
  resourceValue: string;
  resourceName: string;
  resourceSize: string;
  isExpanded?: boolean;
}

interface StudioItemCardProps {
  item: StudioDraftItem;
  index: number;
  totalItems: number;
  onUpdate: (id: string, patch: Partial<StudioDraftItem>) => void;
  onMove: (index: number, direction: "up" | "down") => void;
  onDelete: (id: string) => void;
  onFileUpload: (id: string, file: File) => void;
}

function StudioItemCard({
  item,
  index,
  totalItems,
  onUpdate,
  onMove,
  onDelete,
  onFileUpload,
}: StudioItemCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="bg-surface rounded-2xl border border-line/90 shadow-xs p-4 space-y-3 transition-all hover:border-line-strong">
      {/* Item Header & Controls */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="w-6 h-6 rounded-lg bg-surface-muted border border-line/80 flex items-center justify-center font-mono text-[11px] font-bold text-fg-secondary shrink-0">
            {index + 1}
          </span>
          <input
            type="text"
            placeholder="Checklist item title (required)..."
            value={item.title}
            onChange={(e) => onUpdate(item.id, { title: e.target.value })}
            className="text-xs font-bold text-fg w-full p-1.5 bg-transparent border-b border-transparent hover:border-line focus:border-primary-500 focus:bg-surface-subtle rounded transition-all focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Important Star */}
          <button
            type="button"
            onClick={() => onUpdate(item.id, { isImportant: !item.isImportant })}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${item.isImportant
              ? "bg-warning-50 text-warning-fg-500 border-warning-200"
              : "bg-surface text-fg-faint hover:text-warning-fg-500 border-line"
              }`}
            title={item.isImportant ? "Important" : "Mark as important"}
          >
            <Star className={`w-3.5 h-3.5 ${item.isImportant ? "fill-warning-fg-500" : ""}`} />
          </button>

          {/* Reorder Up */}
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(index, "up")}
            className="p-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-subtle hover:text-fg-secondary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="Move Up"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>

          {/* Reorder Down */}
          <button
            type="button"
            disabled={index === totalItems - 1}
            onClick={() => onMove(index, "down")}
            className="p-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-subtle hover:text-fg-secondary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="Move Down"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {/* Delete */}
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="p-1.5 rounded-lg border border-line bg-surface hover:bg-accent-rose-50 text-fg-subtle hover:text-accent-rose-fg-600 transition-colors cursor-pointer"
            title="Delete Item"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Item Description (Optional) */}
      <input
        type="text"
        placeholder="Short description or instructions (optional)..."
        value={item.description}
        onChange={(e) => onUpdate(item.id, { description: e.target.value })}
        className="w-full text-xs p-2 bg-surface-subtle border border-line rounded-xl text-fg-secondary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary-500 placeholder:text-fg-subtle"
      />

      {/* Resource Selector Bar */}
      <div className="flex items-center gap-1.5 flex-wrap pt-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle mr-1">
          Resource:
        </span>
        {(["none", "file", "image", "video", "url", "html"] as const).map((rType) => (
          <button
            key={rType}
            type="button"
            onClick={() => {
              onUpdate(item.id, {
                resourceType: rType,
                resourceValue: rType === item.resourceType ? item.resourceValue : "",
                resourceSource: rType === "url" ? "url" : "upload",
              });
            }}
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-all cursor-pointer ${item.resourceType === rType
              ? "bg-emphasis-soft-alt3 text-fg-on-emphasis border-emphasis-soft-alt3 shadow-2xs"
              : "bg-surface-subtle text-fg-tertiary border-line hover:bg-surface-muted"
              }`}
          >
            {rType === "none"
              ? "None"
              : rType === "html"
                ? "HTML Block"
                : rType.charAt(0).toUpperCase() + rType.slice(1)}
          </button>
        ))}
      </div>

      {/* Resource Input & Preview Area */}
      {item.resourceType !== "none" && (
        <div className="p-3 bg-surface-subtle/90 rounded-xl border border-line/90 space-y-2.5 animate-in fade-in duration-100">
          {item.resourceType === "html" ? (
            /* HTML Block Code Editor */
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-fg-muted flex items-center gap-1">
                <FileCode className="w-3.5 h-3.5" />
                <span>Monospace HTML / CSS Block (Sandboxed)</span>
              </label>
              <textarea
                rows={4}
                placeholder="<div style='padding: 12px;'>Custom HTML/CSS block...</div>"
                value={item.resourceValue}
                onChange={(e) => onUpdate(item.id, { resourceValue: e.target.value })}
                className="w-full text-xs font-mono p-2.5 bg-emphasis text-success-fg-400 border border-emphasis-muted rounded-xl focus:outline-none focus:ring-1 focus:ring-success-500 leading-relaxed"
              />
            </div>
          ) : (
            /* File, Image, Video, URL: Unified Upload Div with Direct Upload vs Online URL Toggle */
            <div className="space-y-2.5">
              {/* Segmented Toggle: Direct Upload vs Online URL */}
              <div className="flex items-center gap-1 p-0.5 bg-surface-strong/70 border border-line rounded-lg w-fit text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onUpdate(item.id, { resourceSource: "upload" })}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${item.resourceSource === "upload" || !item.resourceSource
                    ? "bg-surface text-fg shadow-2xs font-bold"
                    : "text-fg-tertiary hover:text-fg"
                    }`}
                >
                  Direct Upload
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate(item.id, { resourceSource: "url" })}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${item.resourceSource === "url"
                    ? "bg-surface text-fg shadow-2xs font-bold"
                    : "text-fg-tertiary hover:text-fg"
                    }`}
                >
                  Online URL
                </button>
              </div>

              {/* Direct Upload Section */}
              {(item.resourceSource === "upload" || !item.resourceSource) ? (
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onFileUpload(item.id, f);
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-1.5 bg-surface border border-line hover:bg-surface-subtle text-fg-secondary rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs hover:border-line-strong"
                    >
                      <Upload className="w-3.5 h-3.5 text-fg-muted" />
                      <span>{item.resourceValue && item.resourceName ? "Replace File" : "Choose File"}</span>
                    </button>
                    {item.resourceName && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-line text-xs">
                        <span className="font-mono text-fg-tertiary truncate max-w-[200px]">
                          {item.resourceName}
                        </span>
                        {item.resourceSize && (
                          <span className="text-[10px] text-fg-subtle">({item.resourceSize})</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate(item.id, {
                              resourceValue: "",
                              resourceName: "",
                              resourceSize: "",
                            })
                          }
                          className="hover:text-accent-rose-fg-600 transition-colors p-0.5 cursor-pointer ml-0.5 text-fg-subtle"
                          title="Remove file"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Online URL Input Section */
                <div className="space-y-1">
                  <input
                    type="url"
                    placeholder="https://example.com/asset..."
                    value={item.resourceValue}
                    onChange={(e) => onUpdate(item.id, { resourceValue: e.target.value })}
                    className="w-full text-xs p-2 bg-surface border border-line rounded-xl text-fg-soft font-mono focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                  <span className="text-[10px] text-fg-subtle block">
                    Must begin with http:// or https:// (strict validation)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Studio Resource Mini Preview */}
          {item.resourceValue && (
            <div className="mt-2 pt-2 border-t border-line/80">
              <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle block mb-1">
                Resource Preview
              </span>

              {item.resourceType === "image" && (
                <div className="max-w-xs rounded-xl overflow-hidden border border-line bg-surface p-1">
                  <img
                    src={item.resourceValue}
                    alt={item.title}
                    className="w-full h-32 object-cover rounded-lg"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                </div>
              )}

              {item.resourceType === "video" && (() => {
                const embedUrl = getEmbedVideoUrl(item.resourceValue);
                return embedUrl ? (
                  <div className="max-w-xs rounded-xl overflow-hidden border border-line bg-scrim">
                    <iframe
                      src={embedUrl}
                      title={item.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full aspect-video max-h-36 border-0"
                    />
                  </div>
                ) : (
                  <div className="max-w-xs rounded-xl overflow-hidden border border-line bg-scrim">
                    <video
                      src={item.resourceValue}
                      controls
                      className="w-full max-h-36 object-contain"
                    />
                  </div>
                );
              })()}

              {item.resourceType === "url" && (
                <a
                  href={item.resourceValue}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-brand-fg hover:underline font-mono truncate max-w-sm"
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>{item.resourceValue}</span>
                </a>
              )}

              {item.resourceType === "file" && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface border border-line text-xs font-medium text-fg-secondary">
                  <FileText className="w-3.5 h-3.5 text-fg-muted" />
                  <span className="font-mono">{item.resourceName || "Document"}</span>
                  <span className="text-fg-subtle font-mono text-[10px]">({item.resourceSize})</span>
                </div>
              )}

              {item.resourceType === "html" && (
                <div className="border border-line-strong rounded-xl overflow-hidden max-h-40 bg-surface">
                  <iframe
                    srcDoc={item.resourceValue}
                    sandbox="allow-same-origin"
                    title="HTML Block Preview"
                    className="w-full h-36 border-0 overflow-auto"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TaskQuickCreateDrawer({
  isOpen,
  onClose,
  onCreateTask,
  onCreateMultipleTasks,
  onUpdateTask,
  onSaveAsTemplate,
  isTemplateMode = false,
  templateToEdit = null,
  initialTemplate = null,
  taskToEdit = null,
  initialDraft = null,
  isAdmin = false,
  taskStages = [],
  defaultWorkflowName,
  defaultWorkflowId,
}: TaskQuickCreateDrawerProps) {
  const { teamMembers } = useTeamMembers();
  const { processes } = useProcessStore();
  const { resources: allLibraryResources } = useResources();
  // Mantra Pages are readers, not attachable files: keep them out of task attachments
  const libraryResources = useMemo(() => allLibraryResources.filter((r): r is typeof r & { type: Exclude<typeof r.type, "page"> } => r.type !== "page"), [allLibraryResources]);
  const { user } = useAuth();

  // Task workflows (processes)
  const taskPipelines = useMemo(() => {
    const list = processes.filter((p) => p.entityType === "task");
    return list.length > 0 ? list : DEFAULT_TASK_PROCESSES;
  }, [processes]);

  // Current Step: 1 = Configure, 2 = Task Studio
  const [step, setStep] = useState<1 | 2>(1);

  // ── Step 1: Configure Fields ──
  const [showAsPopup, setShowAsPopup] = useState<boolean>(false);
  const effectiveShowAsPopup = showAsPopup;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [nurtureMaxShows, setNurtureMaxShows] = useState<number>(3);
  const [nurtureGapDays, setNurtureGapDays] = useState<number>(1);
  const [nurtureStopOnStart, setNurtureStopOnStart] = useState<boolean>(true);
  const [nurtureStopOnComplete, setNurtureStopOnComplete] = useState<boolean>(true);
  const [nurtureStatus, setNurtureStatus] = useState<"draft" | "live">("draft");
  const [nurtureAudience, setNurtureAudience] = useState<NurtureSurface[]>(["client", "portal"]);
  const [nurtureTriggerEvent, setNurtureTriggerEvent] = useState<NurtureTriggerEvent>("on_login");
  const [nurtureTriggerPage, setNurtureTriggerPage] = useState<string>("/");
  const [nurtureScheduledAt, setNurtureScheduledAt] = useState<string>("");
  const [previewSlideIndex, setPreviewSlideIndex] = useState<number>(0);

  // Responsible Mode: "team" vs "contact" (Clinic) or "admin_org_role" (Admin)
  const [assigneeTypeChosen, setAssigneeTypeChosen] = useState<boolean>(false);
  const [responsibleType, setResponsibleType] = useState<"team" | "contact">("team");

  // Clinic: Team Member Assignment (using Activity TaskAssigneePicker)
  const [showAssigneePickerDropdown, setShowAssigneePickerDropdown] = useState(false);
  const [assigneePickerMode, setAssigneePickerMode] = useState<AssigneePickerMode>("user");
  const [selectedAssigneeDepartment, setSelectedAssigneeDepartment] = useState("");
  const [selectedAssigneeDepartments, setSelectedAssigneeDepartments] = useState<string[]>([]);
  const assigneePickerRef = useRef<HTMLDivElement>(null);
  const [selectedRoleFilter, setSelectedRoleFilter] = useState("All Roles");
  const [selectedTeamMemberIds, setSelectedTeamMemberIds] = useState<string[]>(() => {
    return teamMembers[0] ? [String(teamMembers[0].id)] : ["1"];
  });

  // Clinic: Contact Assignment (multi-select categories)
  const [selectedContactCategories, setSelectedContactCategories] = useState<string[]>([]);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([initialClients[0]?.id || "CL-001"]);

  const filteredContacts = useMemo(() => {
    if (selectedContactCategories.length === 0) return initialClients;
    const lowered = selectedContactCategories.map((c) => c.toLowerCase());
    return initialClients.filter((c) =>
      lowered.includes((c.contactType || c.contact_type || "Client").toLowerCase())
    );
  }, [selectedContactCategories]);

  // Admin Control (Scope Rules) & Departments / Users
  const [adminScopingRules, setAdminScopingRules] = useState<ScopingRule[]>([]);
  const [adminUserType, setAdminUserType] = useState<"app" | "portal">("app");
  const [adminAssignAllAppUsers, setAdminAssignAllAppUsers] = useState<boolean>(false);
  const [selectedAdminRoles, setSelectedAdminRoles] = useState<string[]>([]);
  const [selectedAdminMemberIds, setSelectedAdminMemberIds] = useState<string[]>([]);
  const [showAdminAssigneePicker, setShowAdminAssigneePicker] = useState(false);
  const [adminPickerMode, setAdminPickerMode] = useState<AssigneePickerMode>("user");
  const adminAssigneePickerRef = useRef<HTMLDivElement>(null);

  const adminDepartments = useMemo(() => getStoredDepartments(), [isOpen]);

  const availableAdminRoles = useMemo(() => {
    // 1. Get any custom roles saved in localStorage by Admin Roles console
    let storedRoles: { roleName: string; category?: string }[] = [];
    try {
      const raw = localStorage.getItem("ma_admin_roles_store_v2");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          storedRoles = parsed.map((r: any) => ({
            roleName: r.roleName || r.name,
            category: r.category,
          }));
        }
      }
    } catch {
      // ignore
    }

    // 2. Identify active categories from Admin Control scoping rules
    const activeCategories = Array.from(
      new Set(
        adminScopingRules
          .map((r) => r.industryCategory)
          .filter(
            (cat): cat is string =>
              Boolean(cat && cat !== "All" && cat !== "All Categories" && cat !== "Global / Cross-Domain")
          )
      )
    );

    // If no specific scoping rules configured: return all roles across all categories
    if (activeCategories.length === 0) {
      const allRoles = new Set<string>();
      Object.values(CATEGORY_ROLES_CATALOG).forEach((roles) => roles.forEach((r) => allRoles.add(r)));
      storedRoles.forEach((r) => {
        if (r.roleName) allRoles.add(r.roleName);
      });
      return Array.from(allRoles);
    }

    // If specific categories configured in Admin Control, strictly render only roles for those categories
    const scopedRoles = new Set<string>();
    activeCategories.forEach((cat) => {
      const matchedKey = Object.keys(CATEGORY_ROLES_CATALOG).find(
        (k) => k.toLowerCase() === cat.toLowerCase()
      );
      if (matchedKey) {
        CATEGORY_ROLES_CATALOG[matchedKey].forEach((r) => scopedRoles.add(r));
      }
      storedRoles
        .filter((sr) => sr.category && sr.category.toLowerCase() === cat.toLowerCase())
        .forEach((sr) => scopedRoles.add(sr.roleName));
    });

    if (scopedRoles.size === 0) {
      return ["Lead Physician", "Clinical Director", "Practice Manager", "Staff Specialist"];
    }

    return Array.from(scopedRoles);
  }, [adminScopingRules]);

  // Workflow (Required, shows only pipeline name)
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(() => {
    return defaultWorkflowId || taskPipelines[0]?.id || "process-task-default";
  });

  // ── Settings Accordion Rows State ──
  const [openSettingsRow, setOpenSettingsRow] = useState<string | null>(null);

  // Settings: Schedule & Priority
  const [deadlineDate, setDeadlineDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split("T")[0];
  });
  const [deadlineTime, setDeadlineTime] = useState("17:00");
  const [deadlineSettings, setDeadlineSettings] = useState<TaskDeadlineSettings>({
    useDefaultDeadline: true,
    defaultDeadlineValue: 5,
    defaultDeadlineUnit: "days",
    assigneeCanChangeDeadline: true,
    askReasonForChange: false,
    skipOffDay: true,
    timePlanningEnabled: false,
    timeTakenValue: 2,
    timeTakenUnit: "hour",
  });
  const [openDrawerItemMenuId, setOpenDrawerItemMenuId] = useState<string | null>(null);
  const [newChecklistItemInputs, setNewChecklistItemInputs] = useState<Record<string, string>>({});
  const [isImportant, setIsImportant] = useState(false);
  const [taskAttachments, setTaskAttachments] = useState<TaskFileAttachment[]>([]);
  const [attachedForms, setAttachedForms] = useState<TaskAttachedForm[]>([]);
  const taskAttachmentInputRef = useRef<HTMLInputElement>(null);

  // Settings: Repeat
  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [repeatInterval, setRepeatInterval] = useState(1);
  const [repeatUnit, setRepeatUnit] = useState<"days" | "weeks" | "months" | "years">("weeks");
  const [repeatSkipWeekends, setRepeatSkipWeekends] = useState(true);
  const [repeatStopRule, setRepeatStopRule] = useState<"never" | "count" | "date">("never");
  const [repeatStopCount, setRepeatStopCount] = useState(10);
  const [repeatStopDate, setRepeatStopDate] = useState("");

  // Settings: Observers (Choose members/departments, excluding assigned users)
  const [showObserverPickerDropdown, setShowObserverPickerDropdown] = useState(false);
  const [observerPickerMode, setObserverPickerMode] = useState<AssigneePickerMode>("user");
  const [selectedObserverDepartment, setSelectedObserverDepartment] = useState("");
  const observerPickerRef = useRef<HTMLDivElement>(null);
  const [selectedObserverMemberIds, setSelectedObserverMemberIds] = useState<string[]>([]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (assigneePickerRef.current && !assigneePickerRef.current.contains(target)) {
        setShowAssigneePickerDropdown(false);
      }
      if (adminAssigneePickerRef.current && !adminAssigneePickerRef.current.contains(target)) {
        setShowAdminAssigneePicker(false);
      }
      if (observerPickerRef.current && !observerPickerRef.current.contains(target)) {
        setShowObserverPickerDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const assignedMemberIdsSet = useMemo(() => {
    if (isAdmin) {
      if (adminUserType !== "app") return new Set<string>();
      if (adminAssignAllAppUsers) {
        return new Set(teamMembers.filter((m) => m.status !== false).map((m) => String(m.id)));
      }
      const ids = new Set<string>(selectedAdminMemberIds);
      selectedAdminRoles.forEach((deptName) => {
        getMembersForDepartment(teamMembers, deptName).forEach((m) => ids.add(String(m.id)));
      });
      return ids;
    }
    if (responsibleType === "team") {
      return new Set(selectedTeamMemberIds);
    }
    return new Set<string>();
  }, [
    isAdmin,
    adminUserType,
    adminAssignAllAppUsers,
    selectedAdminMemberIds,
    selectedAdminRoles,
    responsibleType,
    selectedTeamMemberIds,
    teamMembers,
  ]);

  const availableObserverMembers = useMemo(
    () => teamMembers.filter((m) => m.status !== false && !assignedMemberIdsSet.has(String(m.id))),
    [teamMembers, assignedMemberIdsSet]
  );

  // Ensure assigned users can never remain selected as observers
  useEffect(() => {
    if (assignedMemberIdsSet.size === 0) return;
    setSelectedObserverMemberIds((prev) => {
      const next = prev.filter((id) => !assignedMemberIdsSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [assignedMemberIdsSet]);

  const computedObservers = useMemo<TaskObserver[]>(() => {
    if (selectedObserverMemberIds.length > 0) {
      return selectedObserverMemberIds
        .filter((id) => !assignedMemberIdsSet.has(id))
        .map((id) => {
          const m = teamMembers.find((tm) => String(tm.id) === id);
          return {
            id: String(m?.id || id),
            name: m?.name || "Team Member",
            role: m?.department || m?.role,
            type: "member" as const,
          };
        });
    }
    return [];
  }, [selectedObserverMemberIds, assignedMemberIdsSet, teamMembers]);

  const observers = computedObservers;

  // ── Step 2: Task Studio State ──
  const [studioChecklists, setStudioChecklists] = useState<Array<{ id: string; title: string }>>([
    { id: "chk-default-1", title: "Checklist #1" },
  ]);
  const [studioItems, setStudioItems] = useState<StudioDraftItem[]>([
    {
      id: "draft-item-1",
      title: "Review patient chart & clinical intake baseline",
      description: "Verify diagnostic codes and medical baseline history prior to evaluation.",
      isImportant: true,
      resourceType: "none",
      resourceSource: "upload",
      resourceValue: "",
      resourceName: "",
      resourceSize: "",
      isExpanded: false,
    },
    {
      id: "draft-item-2",
      title: "Confirm insurance clearinghouse verification stamp",
      description: "Submit electronic verification and attach verification code.",
      isImportant: false,
      resourceType: "none",
      resourceSource: "upload",
      resourceValue: "",
      resourceName: "",
      resourceSize: "",
      isExpanded: false,
    },
  ]);

  const lastOpenedRef = useRef(false);
  const lastTaskToEditIdRef = useRef<string | null>(null);

  // Reset or populate drawer state when opened/closed or taskToEdit changes
  useEffect(() => {
    if (!isOpen) {
      lastOpenedRef.current = false;
      lastTaskToEditIdRef.current = null;
      setStep(1);
      setStudioTab("builder");
      setPreviewDoneItems({});
      setOpenSettingsRow(null);
      return;
    }

    const currentTaskId = taskToEdit?.id || null;
    const isNewOpening = !lastOpenedRef.current;
    const isDifferentTask = currentTaskId !== lastTaskToEditIdRef.current;

    if (!isNewOpening && !isDifferentTask) {
      return;
    }

    lastOpenedRef.current = true;
    lastTaskToEditIdRef.current = currentTaskId;

    if (taskToEdit) {
      setShowAsPopup(Boolean(taskToEdit.nurture?.enabled || taskToEdit.taskType === "feature_nurture"));
      setTitle(taskToEdit.title || "");
      setDescription(taskToEdit.nurture?.description || taskToEdit.description || "");
      setIsImportant(Boolean(taskToEdit.isImportant));
      if (taskToEdit.nurture) {
        setNurtureMaxShows(taskToEdit.nurture.popup?.maxShows ?? 3);
        setNurtureGapDays(taskToEdit.nurture.popup?.gapDays ?? 1);
        setNurtureStopOnStart(taskToEdit.nurture.popup?.stopOnStart ?? true);
        setNurtureStopOnComplete(taskToEdit.nurture.popup?.stopOnComplete ?? true);
        setNurtureStatus(taskToEdit.nurture.status || "draft");
        const sanitizedAudience = Array.isArray(taskToEdit.nurture.audience)
          ? taskToEdit.nurture.audience.filter((a): a is NurtureSurface => a === "client" || a === "portal")
          : [];
        setNurtureAudience(sanitizedAudience.length > 0 ? sanitizedAudience : ["client", "portal"]);
        setNurtureTriggerEvent(taskToEdit.nurture.trigger?.event || "on_login");
        setNurtureTriggerPage(taskToEdit.nurture.trigger?.pagePath || "/overview");
        setNurtureScheduledAt(taskToEdit.nurture.trigger?.scheduledAt || "");
      } else {
        setNurtureMaxShows(3);
        setNurtureGapDays(1);
        setNurtureStopOnStart(true);
        setNurtureStopOnComplete(true);
        setNurtureStatus("draft");
        setNurtureAudience(["client", "portal"]);
        setNurtureTriggerEvent("on_login");
        setNurtureTriggerPage("/overview");
        setNurtureScheduledAt("");
      }

      if (taskToEdit.workflowId) {
        setSelectedPipelineId(taskToEdit.workflowId);
      }

      if (taskToEdit.responsibleType === "contact") {
        setResponsibleType("contact");
        if (taskToEdit.responsiblePeople && taskToEdit.responsiblePeople.length > 0) {
          setSelectedContactIds(taskToEdit.responsiblePeople.map((p) => p.id));
        } else if (taskToEdit.assignee?.clientId) {
          setSelectedContactIds([taskToEdit.assignee.clientId]);
        }
      } else {
        setResponsibleType("team");
        if (taskToEdit.responsiblePeople && taskToEdit.responsiblePeople.length > 0) {
          setSelectedTeamMemberIds(taskToEdit.responsiblePeople.map((p) => p.id));
        } else if (taskToEdit.assignee?.assigneeName) {
          const match = teamMembers.find(
            (m) => m.name.toLowerCase() === (taskToEdit.assignee?.assigneeName || "").toLowerCase()
          );
          if (match) setSelectedTeamMemberIds([String(match.id)]);
        }
      }

      if (taskToEdit.scopingRules && Array.isArray(taskToEdit.scopingRules)) {
        setAdminScopingRules(taskToEdit.scopingRules);
      } else {
        setAdminScopingRules([]);
      }

      const isPortalTarget =
        taskToEdit.targetRole === "Client Portal" ||
        (taskToEdit.nurture?.audience?.includes("portal") && !taskToEdit.nurture?.audience?.includes("client"));
      setAdminUserType(isPortalTarget ? "portal" : "app");
      setAdminAssignAllAppUsers(
        !isPortalTarget &&
        (taskToEdit.targetRole === "All Users" ||
          Boolean(taskToEdit.responsiblePeople?.some((p) => p.id === "all-app-users" || p.id === "all-users")))
      );

      if (taskToEdit.targetRole && taskToEdit.targetRole !== "All Users" && taskToEdit.targetRole !== "Client Portal") {
        const roles = taskToEdit.targetRole.split(",").map((r) => r.trim()).filter(Boolean);
        setSelectedAdminRoles(roles.length > 0 ? roles : [taskToEdit.targetRole]);
      } else if (taskToEdit.responsiblePeople && taskToEdit.responsiblePeople.length > 0) {
        const roles = taskToEdit.responsiblePeople.map((p) => p.role).filter(Boolean) as string[];
        if (roles.length > 0) {
          setSelectedAdminRoles(Array.from(new Set(roles)));
        } else {
          setSelectedAdminRoles(["Lead Physician"]);
        }
      } else {
        setSelectedAdminRoles(["Lead Physician"]);
      }

      if (taskToEdit.deadlineDate) {
        setDeadlineDate(taskToEdit.deadlineDate);
      }
      if (taskToEdit.deadlineTime) {
        setDeadlineTime(taskToEdit.deadlineTime);
      }

      if (taskToEdit.recurrence?.enabled) {
        setRepeatEnabled(true);
        setRepeatInterval(taskToEdit.recurrence.interval || 1);
        setRepeatUnit(taskToEdit.recurrence.unit || "weeks");
        setRepeatSkipWeekends(Boolean(taskToEdit.recurrence.skipWeekends));
        setRepeatStopRule(taskToEdit.recurrence.stopRule || "never");
        if (taskToEdit.recurrence.stopCount) setRepeatStopCount(taskToEdit.recurrence.stopCount);
        if (taskToEdit.recurrence.stopDate) setRepeatStopDate(taskToEdit.recurrence.stopDate);
      } else {
        setRepeatEnabled(false);
      }

      if (taskToEdit.observers && taskToEdit.observers.length > 0) {
        const memberIds = taskToEdit.observers
          .filter((o) => o.type !== "contact")
          .map((o) => String(o.id));
        setSelectedObserverMemberIds(memberIds);
      } else {
        setSelectedObserverMemberIds([]);
      }

      if (taskToEdit.studioItems && taskToEdit.studioItems.length > 0) {
        const derivedChecklists: Array<{ id: string; title: string }> = [];
        const seenChk = new Set<string>();
        const mappedItems: StudioDraftItem[] = taskToEdit.studioItems.map((si) => {
          const cId = si.checklistId || si.checklistTitle || "chk-default-1";
          const cTitle = si.checklistTitle || "Checklist #1";
          if (!seenChk.has(cId)) {
            seenChk.add(cId);
            derivedChecklists.push({ id: cId, title: cTitle });
          }
          return {
            id: si.id,
            title: si.title,
            description: si.description || "",
            checklistId: cId,
            checklistTitle: cTitle,
            isImportant: Boolean(si.isImportant),
            resourceType: si.resource?.type || "none",
            resourceSource: si.resource?.source || "upload",
            resourceValue: si.resource?.value || "",
            resourceName: si.resource?.name || "",
            resourceSize: si.resource?.size || "",
            isExpanded: false,
          };
        });
        setStudioChecklists(derivedChecklists);
        setStudioItems(mappedItems);
      } else if (taskToEdit.checklists && taskToEdit.checklists.length > 0) {
        const derivedChecklists = taskToEdit.checklists.map((c, idx) => ({
          id: c.id || `chk-edit-${idx}`,
          title: c.title || `Checklist #${idx + 1}`,
        }));
        const mappedItems: StudioDraftItem[] = taskToEdit.checklists.flatMap((c, cIdx) =>
          (c.items || []).map((it) => ({
            id: it.id,
            title: it.text,
            description: it.description || "",
            checklistId: c.id || `chk-edit-${cIdx}`,
            checklistTitle: c.title || `Checklist #${cIdx + 1}`,
            isImportant: Boolean(it.isImportant),
            resourceType: it.resource?.type || "none",
            resourceSource: it.resource?.source || "upload",
            resourceValue: it.resource?.value || "",
            resourceName: it.resource?.name || "",
            resourceSize: it.resource?.size || "",
            isExpanded: false,
          }))
        );
        setStudioChecklists(derivedChecklists);
        setStudioItems(mappedItems);
      } else {
        setStudioChecklists([]);
        setStudioItems([]);
      }
      setTaskAttachments(taskToEdit.attachments || []);
      setAttachedForms(taskToEdit.attachedForms || []);
    } else if (initialDraft) {
      setTitle(initialDraft.title || "");
      setDescription(initialDraft.description || "");
      setIsImportant(Boolean(initialDraft.isImportant));
      setRepeatEnabled(false);
      setSelectedObserverMemberIds([]);
      setSelectedObserverDepartment("");
      setAdminScopingRules([]);
      setSelectedAdminRoles([]);
      setSelectedAdminMemberIds([]);
      if (initialDraft.workflowId) setSelectedPipelineId(initialDraft.workflowId);
      setAssigneeTypeChosen(true);
      if (initialDraft.assigneeType === "contact") {
        setResponsibleType("contact");
        if (initialDraft.assigneeContactIds && initialDraft.assigneeContactIds.length > 0) {
          setSelectedContactIds(initialDraft.assigneeContactIds);
        } else if (initialDraft.assigneeContactId) {
          setSelectedContactIds([initialDraft.assigneeContactId]);
        }
      } else if (initialDraft.assigneeMemberIds && initialDraft.assigneeMemberIds.length > 0) {
        setResponsibleType("team");
        setSelectedTeamMemberIds(initialDraft.assigneeMemberIds);
      } else if (initialDraft.assigneeMemberId) {
        setResponsibleType("team");
        setSelectedTeamMemberIds([initialDraft.assigneeMemberId]);
      }
      if (initialDraft.deadlineDate) setDeadlineDate(initialDraft.deadlineDate);
      if (initialDraft.deadlineTime) setDeadlineTime(initialDraft.deadlineTime);
      if (initialDraft.deadlineSettings) setDeadlineSettings(initialDraft.deadlineSettings);
      setTaskAttachments(initialDraft.attachments || []);
      setAttachedForms(initialDraft.attachedForms || []);
      if (initialDraft.checklistItems.length > 0) {
        const derivedChecklists: Array<{ id: string; title: string }> = [];
        const seenChk = new Set<string>();
        const mappedItems: StudioDraftItem[] = initialDraft.checklistItems.map((ci) => {
          const cId = ci.checklistId || ci.checklistTitle || "chk-default-1";
          const cTitle = ci.checklistTitle || "Checklist #1";
          if (!seenChk.has(cId)) {
            seenChk.add(cId);
            derivedChecklists.push({ id: cId, title: cTitle });
          }
          return {
            id: ci.id,
            title: ci.text,
            description: ci.description || "",
            checklistId: cId,
            checklistTitle: cTitle,
            isImportant: false,
            resourceType: ci.resource?.type || "none",
            resourceSource: ci.resource?.source || "upload",
            resourceValue: ci.resource?.value || "",
            resourceName: ci.resource?.name || "",
            resourceSize: ci.resource?.size || "",
            isExpanded: false,
          };
        });
        setStudioChecklists(derivedChecklists);
        setStudioItems(mappedItems);
      } else if (taskToEdit.checklists && taskToEdit.checklists.length > 0) {
        const derivedChecklists = taskToEdit.checklists.map((c, idx) => ({
          id: c.id || `chk-edit-${idx}`,
          title: c.title || `Checklist #${idx + 1}`,
        }));
        const mappedItems: StudioDraftItem[] = taskToEdit.checklists.flatMap((c, cIdx) =>
          (c.items || []).map((it) => ({
            id: it.id,
            title: it.text,
            description: it.description || "",
            checklistId: c.id || `chk-edit-${cIdx}`,
            checklistTitle: c.title || `Checklist #${cIdx + 1}`,
            isImportant: Boolean(it.isImportant),
            resourceType: it.resource?.type || "none",
            resourceSource: it.resource?.source || "upload",
            resourceValue: it.resource?.value || "",
            resourceName: it.resource?.name || "",
            resourceSize: it.resource?.size || "",
            isExpanded: false,
          }))
        );
        setStudioChecklists(derivedChecklists);
        setStudioItems(mappedItems);
      } else {
        setStudioChecklists([]);
        setStudioItems([]);
      }
    } else if (templateToEdit || initialTemplate) {
      const tpl = templateToEdit || initialTemplate!;
      setTitle(tpl.title || "");
      setDescription(tpl.description || "");
      setIsImportant(Boolean(tpl.isImportant));
      if (tpl.categoryId) setSelectedPipelineId(tpl.categoryId);
      if (tpl.deadlineSettings) setDeadlineSettings(tpl.deadlineSettings);
      setTaskAttachments(tpl.attachments || []);
      setAttachedForms(tpl.attachedForms || []);
      setSelectedTeamMemberIds([]);
      setSelectedContactIds([]);
      if (tpl.checklists && tpl.checklists.length > 0) {
        const derivedChecklists = tpl.checklists.map((c) => ({ id: c.id, title: c.title }));
        const mappedItems: StudioDraftItem[] = tpl.checklists.flatMap((c) =>
          (c.items || []).map((it) => ({
            id: it.id,
            title: it.text,
            description: it.description || "",
            checklistId: c.id,
            checklistTitle: c.title,
            isImportant: Boolean(it.isImportant),
            resourceType: it.resource?.type || ("none" as const),
            resourceSource: it.resource?.source || ("upload" as const),
            resourceValue: it.resource?.value || "",
            resourceName: it.resource?.name || "",
            resourceSize: it.resource?.size || "",
            isExpanded: false,
          }))
        );
        setStudioChecklists(derivedChecklists);
        setStudioItems(mappedItems);
      } else if (taskToEdit.checklists && taskToEdit.checklists.length > 0) {
        const derivedChecklists = taskToEdit.checklists.map((c, idx) => ({
          id: c.id || `chk-edit-${idx}`,
          title: c.title || `Checklist #${idx + 1}`,
        }));
        const mappedItems: StudioDraftItem[] = taskToEdit.checklists.flatMap((c, cIdx) =>
          (c.items || []).map((it) => ({
            id: it.id,
            title: it.text,
            description: it.description || "",
            checklistId: c.id || `chk-edit-${cIdx}`,
            checklistTitle: c.title || `Checklist #${cIdx + 1}`,
            isImportant: Boolean(it.isImportant),
            resourceType: it.resource?.type || "none",
            resourceSource: it.resource?.source || "upload",
            resourceValue: it.resource?.value || "",
            resourceName: it.resource?.name || "",
            resourceSize: it.resource?.size || "",
            isExpanded: false,
          }))
        );
        setStudioChecklists(derivedChecklists);
        setStudioItems(mappedItems);
      } else {
        setStudioChecklists([]);
        setStudioItems([]);
      }
    } else {
      // Clear for new task
      setShowAsPopup(false);
      setTitle("");
      setDescription("");
      setIsImportant(false);
      setNurtureMaxShows(3);
      setNurtureGapDays(1);
      setNurtureStopOnStart(true);
      setNurtureStopOnComplete(true);
      setNurtureStatus("draft");
      setNurtureAudience(["client", "portal"]);
      setNurtureTriggerEvent("on_login");
      setNurtureTriggerPage("/overview");
      setNurtureScheduledAt("");
      setTaskAttachments([]);
      setAttachedForms([]);
      setRepeatEnabled(false);
      setSelectedObserverMemberIds([]);
      setSelectedObserverDepartment("");
      setAdminScopingRules([]);
      setSelectedAdminRoles([]);
      setSelectedAdminMemberIds([]);
      setStudioChecklists([{ id: "chk-default-1", title: "Checklist #1" }]);
      setStudioItems([
        {
          id: "draft-item-1",
          checklistId: "chk-default-1",
          checklistTitle: "Checklist #1",
          title: "Review patient chart & clinical intake baseline",
          description: "Verify diagnostic codes and medical baseline history prior to evaluation.",
          isImportant: true,
          resourceType: "none",
          resourceSource: "upload",
          resourceValue: "",
          resourceName: "",
          resourceSize: "",
          isExpanded: false,
        },
        {
          id: "draft-item-2",
          title: "Confirm insurance clearinghouse verification stamp",
          description: "Submit electronic verification and attach verification code.",
          isImportant: false,
          resourceType: "none",
          resourceSource: "upload",
          resourceValue: "",
          resourceName: "",
          resourceSize: "",
          isExpanded: false,
        },
      ]);
    }
  }, [isOpen, taskToEdit]);

  // Step 2 Studio View Tab: "builder" vs "preview"
  const [studioTab, setStudioTab] = useState<"builder" | "preview">("builder");
  const [previewDoneItems, setPreviewDoneItems] = useState<Record<string, boolean>>({});

  const previewDoneCount = useMemo(() => {
    return studioItems.filter((it) => previewDoneItems[it.id]).length;
  }, [studioItems, previewDoneItems]);

  const previewPercent = useMemo(() => {
    if (studioItems.length === 0) return 0;
    return Math.round((previewDoneCount / studioItems.length) * 100);
  }, [previewDoneCount, studioItems.length]);

  const currentResponsiblePeople = useMemo<TaskResponsiblePerson[]>(() => {
    if (isAdmin) {
      const activeCats = adminScopingRules
        .map((r) => r.industryCategory)
        .filter(Boolean)
        .join(", ");
      if (adminUserType === "portal") {
        if (initialClients.length > 0) {
          return initialClients.map((c) => ({
            id: c.id,
            name: c.name,
            role: c.contactType || c.contact_type || "Client",
            category: activeCats || "Global",
            type: "contact" as const,
          }));
        }
        return [];
      }
      if (adminAssignAllAppUsers) {
        const activeMembers = teamMembers.filter((m) => m.status !== false);
        return activeMembers.map((m) => ({
          id: String(m.id),
          name: m.name,
          role: m.role || m.department || "Team Member",
          type: "member" as const,
          category: activeCats || "Global",
          avatar: (m as any)?.avatar,
        }));
      }
      const matchedById = new Map<string, TaskResponsiblePerson>();
      selectedAdminMemberIds.forEach((id) => {
        const m = teamMembers.find((tm) => String(tm.id) === id);
        if (m) {
          matchedById.set(String(m.id), {
            id: String(m.id),
            name: m.name,
            role: m.department || m.role || "Team Member",
            type: "member" as const,
            category: activeCats || "Global",
            avatar: (m as any)?.avatar,
          });
        }
      });
      selectedAdminRoles.forEach((deptName) => {
        getMembersForDepartment(teamMembers, deptName).forEach((m) => {
          matchedById.set(String(m.id), {
            id: String(m.id),
            name: m.name,
            role: deptName,
            type: "member" as const,
            category: activeCats || "Global",
            avatar: (m as any)?.avatar,
          });
        });
      });
      if (matchedById.size > 0) {
        return Array.from(matchedById.values());
      }
      const fallbackMember = teamMembers.find((m) => m.status !== false) || teamMembers[0];
      return fallbackMember
        ? [
          {
            id: String(fallbackMember.id),
            name: fallbackMember.name,
            role: selectedAdminRoles[0] || fallbackMember.department || fallbackMember.role,
            type: "member" as const,
            category: activeCats || "Global",
            avatar: (fallbackMember as any)?.avatar,
          },
        ]
        : [];
    } else if (responsibleType === "team") {
      if (selectedTeamMemberIds.length > 0) {
        return selectedTeamMemberIds.map((id) => {
          const m = teamMembers.find((tm) => String(tm.id) === id);
          return {
            id: String(m?.id || id),
            name: m?.name || "Team Member",
            role: m?.department || m?.role,
            type: "member" as const,
            avatar: (m as any)?.avatar,
          };
        });
      } else {
        return teamMembers[0]
          ? [
            {
              id: String(teamMembers[0].id),
              name: teamMembers[0].name,
              role: teamMembers[0].department || teamMembers[0].role,
              type: "member" as const,
              avatar: (teamMembers[0] as any)?.avatar,
            },
          ]
          : [];
      }
    } else {
      if (selectedContactIds.length > 0) {
        return selectedContactIds.map((id) => {
          const c = initialClients.find((cl) => cl.id === id);
          return {
            id: c?.id || id,
            name: c?.name || "Patient / Contact",
            role: c?.contactType || c?.contact_type || "Client",
            category: c?.contactType || c?.contact_type || "Client",
            type: "contact" as const,
          };
        });
      } else if (selectedContactCategories.length > 0) {
        const lowered = selectedContactCategories.map((c) => c.toLowerCase());
        const matching = initialClients.filter((c) =>
          lowered.includes((c.contactType || c.contact_type || "Client").toLowerCase())
        );
        if (matching.length > 0) {
          return matching.map((c) => ({
            id: c.id,
            name: c.name,
            role: c.contactType || c.contact_type || "Client",
            category: c.contactType || c.contact_type || "Client",
            type: "contact" as const,
          }));
        }
        const catLabel = selectedContactCategories.join(", ");
        return [
          {
            id: `cat-all-${catLabel}`,
            name: `All ${catLabel} Contacts`,
            role: catLabel,
            category: catLabel,
            type: "contact" as const,
          },
        ];
      } else {
        return initialClients[0]
          ? [
            {
              id: initialClients[0].id,
              name: initialClients[0].name,
              role: initialClients[0].contactType || initialClients[0].contact_type || "Client",
              category: initialClients[0].contactType || initialClients[0].contact_type || "Client",
              type: "contact" as const,
            },
          ]
          : [];
      }
    }
  }, [
    isAdmin,
    adminScopingRules,
    selectedAdminRoles,
    selectedAdminMemberIds,
    responsibleType,
    selectedTeamMemberIds,
    teamMembers,
    selectedContactIds,
    selectedContactCategories,
  ]);

  const selectedPipeline = useMemo(() => {
    return taskPipelines.find((p) => p.id === selectedPipelineId) || taskPipelines[0];
  }, [taskPipelines, selectedPipelineId]);

  const initialStage = selectedPipeline?.stages?.[0];
  const stageName = initialStage?.name || "Task Created";
  const stageId = initialStage?.id || "task-stg-created";

  const deadlineFormatted = useMemo(() => {
    if (!deadlineDate) return undefined;
    return `${new Date(deadlineDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}${deadlineTime ? `, ${deadlineTime}` : ""
      }`;
  }, [deadlineDate, deadlineTime]);

  // Synchronize admin org roles
  useEffect(() => {
    if (availableAdminRoles.length > 0 && selectedAdminRoles.length === 0) {
      setSelectedAdminRoles([availableAdminRoles[0]]);
    }
  }, [availableAdminRoles, selectedAdminRoles]);

  // ── Handlers for Selection & Chips ──
  const toggleTeamMemberSelection = (id: string) => {
    setSelectedTeamMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const removeTeamMemberChip = (id: string) => {
    setSelectedTeamMemberIds((prev) => prev.filter((x) => x !== id));
  };

  const toggleContactSelection = (id: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const removeContactChip = (id: string) => {
    setSelectedContactIds((prev) => prev.filter((x) => x !== id));
  };

  const toggleAdminRoleSelection = (role: string) => {
    setSelectedAdminRoles((prev) =>
      prev.includes(role) ? (prev.length > 1 ? prev.filter((x) => x !== role) : prev) : [...prev, role]
    );
  };

  const removeAdminRoleChip = (role: string) => {
    setSelectedAdminRoles((prev) => (prev.length > 1 ? prev.filter((x) => x !== role) : prev));
  };

  const handleAddObserver = (memberId: string) => {
    if (!selectedObserverMemberIds.includes(memberId)) {
      setSelectedObserverMemberIds((prev) => [...prev, memberId]);
    }
  };

  const handleRemoveObserver = (id: string) => {
    setSelectedObserverMemberIds((prev) => prev.filter((x) => x !== id));
  };

  // ── File Upload Helper (Base64 <= 512KB, ObjectURL for larger videos/files up to 50MB) ──
  const handleItemFileUpload = (itemId: string, file: File) => {
    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`File size exceeds 50MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`);
      return;
    }
    const sizeStr = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(file.size / 1024)} KB`;

    if (file.size > 512 * 1024) {
      const objectUrl = URL.createObjectURL(file);
      setStudioItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
              ...it,
              resourceValue: objectUrl,
              resourceName: file.name,
              resourceSize: sizeStr,
            }
            : it
        )
      );
      toast.success(`Attached "${file.name}"`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setStudioItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
              ...it,
              resourceValue: dataUrl,
              resourceName: file.name,
              resourceSize: sizeStr,
            }
            : it
        )
      );
      toast.success(`Attached "${file.name}"`);
    };
    reader.onerror = () => {
      toast.error("Failed to read file");
    };
    reader.readAsDataURL(file);
  };

  // ── URL Validation ──
  const isValidHttpUrl = (val: string) => {
    try {
      const u = new URL(val);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  };

  // ── Studio Checklist & Item Management ──
  const handleTaskAttachmentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    files.forEach((f, idx) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : URL.createObjectURL(f);
        setTaskAttachments((prev) => [
          ...prev,
          {
            id: `att-${Date.now()}-${idx}`,
            name: f.name,
            size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
            type: f.type || "application/octet-stream",
            url: dataUrl,
            uploadedAt: new Date().toISOString(),
          },
        ]);
      };
      reader.readAsDataURL(f);
    });
    e.target.value = "";
  };

  const handleAddChecklist = () => {
    const nextNum = studioChecklists.length + 1;
    const newChkId = `chk-${Date.now()}-${nextNum}`;
    const newChkTitle = `Checklist #${nextNum}`;
    setStudioChecklists((prev) => [...prev, { id: newChkId, title: newChkTitle }]);
  };

  const handleRenameChecklist = (chkId: string, newTitle: string) => {
    const defaultChkId = studioChecklists[0]?.id || "chk-default-1";
    setStudioChecklists((prev) =>
      prev.map((c) => (c.id === chkId ? { ...c, title: newTitle } : c))
    );
    setStudioItems((prev) =>
      prev.map((it) =>
        (it.checklistId || defaultChkId) === chkId
          ? { ...it, checklistId: chkId, checklistTitle: newTitle }
          : it
      )
    );
  };

  const handleDeleteChecklist = (chkId: string) => {
    setStudioChecklists((prev) => prev.filter((c) => c.id !== chkId));
    setStudioItems((prev) => prev.filter((it) => (it.checklistId || "chk-default-1") !== chkId));
  };

  const handleAddStudioItem = (chkId?: string) => {
    const targetChk =
      studioChecklists.find((c) => c.id === chkId) ||
      studioChecklists[0] || { id: "chk-default-1", title: "Checklist #1" };
    if (studioChecklists.length === 0) {
      setStudioChecklists([targetChk]);
    }
    const itemsInChk = studioItems.filter(
      (it) => (it.checklistId || "chk-default-1") === targetChk.id
    );
    const nextNum = itemsInChk.length + 1;
    const newItem: StudioDraftItem = {
      id: `draft-item-${Date.now()}-${Math.random()}`,
      title: `Checklist Item ${nextNum}`,
      description: "",
      checklistId: targetChk.id,
      checklistTitle: targetChk.title,
      isImportant: false,
      resourceType: "none",
      resourceSource: "upload",
      resourceValue: "",
      resourceName: "",
      resourceSize: "",
      isExpanded: true,
    };
    setStudioItems((prev) => [...prev, newItem]);
  };

  const handleUpdateStudioItem = (id: string, patch: Partial<StudioDraftItem>) => {
    setStudioItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleDeleteStudioItem = (id: string) => {
    setStudioItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleMoveStudioItem = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= studioItems.length) return;
    const items = [...studioItems];
    const [moved] = items.splice(index, 1);
    items.splice(targetIndex, 0, moved);
    setStudioItems(items);
  };

  const effectivePopupAudience = useMemo<NurtureSurface[]>(() => {
    if (isAdmin) {
      return adminUserType === "portal" ? ["portal"] : ["client"];
    }
    return responsibleType === "contact" ? ["portal"] : ["client"];
  }, [isAdmin, adminUserType, responsibleType]);

  // ── Validation & Step Progression ──
  const handleNextStep = () => {
    if (!title.trim()) {
      toast.error("Please enter a Task Title");
      return;
    }
    if (
      isAdmin &&
      adminUserType === "app" &&
      !adminAssignAllAppUsers &&
      selectedAdminRoles.length === 0 &&
      selectedAdminMemberIds.length === 0
    ) {
      toast.error("Please select All Users, a department, or at least one user");
      return;
    }
    if (!isAdmin && !selectedPipelineId) {
      toast.error("Please select Stages");
      return;
    }
    setStep(2);
  };

  const handleFinalCreate = (overrideNurtureStatus?: "draft" | "live") => {
    const emptyTitleItem = studioItems.find((it) => !it.title.trim());
    if (emptyTitleItem) {
      toast.error("Every studio item must have a title");
      return;
    }

    // Validate URLs if resourceType is url or (image/video with source url)
    for (const it of studioItems) {
      if (
        it.resourceType === "url" ||
        ((it.resourceType === "image" || it.resourceType === "video") && it.resourceSource === "url")
      ) {
        if (it.resourceValue && !isValidHttpUrl(it.resourceValue)) {
          toast.error(`Invalid URL scheme for "${it.title}". Must start with http:// or https://`);
          return;
        }
      }
    }

    // Construct Responsible People
    const responsiblePeople = currentResponsiblePeople;

    // Convert Studio Items (also include any pending typed checklist items not yet clicked "+ Add")
    const pendingTypedDrafts: StudioDraftItem[] = studioChecklists
      .map((chk): StudioDraftItem | null => {
        const val = (newChecklistItemInputs[chk.id] || "").trim();
        if (!val) return null;
        return {
          id: `draft-item-${Date.now()}-${Math.random()}`,
          checklistId: chk.id,
          checklistTitle: chk.title,
          title: val,
          description: "",
          isImportant: false,
          resourceType: "none" as const,
          resourceSource: "upload" as const,
          resourceValue: "",
          resourceName: "",
          resourceSize: "",
          isExpanded: false,
        };
      })
      .filter((x): x is StudioDraftItem => x !== null);

    const finalStudioItems: TaskStudioItem[] = [...studioItems, ...pendingTypedDrafts].map((draft, idx) => {
      let resource: TaskStudioItemResource | undefined = undefined;
      if (draft.resourceType !== "none" && draft.resourceValue) {
        resource = {
          type: draft.resourceType,
          source: draft.resourceSource,
          value: draft.resourceValue,
          name: draft.resourceName || draft.title,
          size: draft.resourceSize,
        };
      }
      const matchedChk = studioChecklists.find((c) => c.id === draft.checklistId);
      return {
        id: draft.id,
        title: draft.title.trim(),
        description: draft.description.trim() || undefined,
        checklistId: draft.checklistId || studioChecklists[0]?.id || "chk-default-1",
        checklistTitle: (matchedChk?.title || draft.checklistTitle || "Checklist #1").trim() || "Checklist #1",
        resource,
        isImportant: draft.isImportant,
        order: idx,
        completion: {},
      };
    });

    // Build optional "Show as popup" config (Admin only)
    let nurtureConfig: TaskNurtureConfig | undefined = undefined;
    if (effectiveShowAsPopup) {
      const effectiveStatus: "draft" | "live" = overrideNurtureStatus || "live";
      nurtureConfig = {
        enabled: true,
        description: description.trim(),
        status: effectiveStatus,
        audience: effectivePopupAudience.length > 0 ? effectivePopupAudience : ["client"],
        trigger: {
          event: nurtureTriggerEvent,
          pagePath: nurtureTriggerEvent === "on_page_visit" ? nurtureTriggerPage.trim() || "/overview" : undefined,
          scheduledAt: nurtureTriggerEvent === "scheduled" ? nurtureScheduledAt : undefined,
        },
        popup: {
          maxShows: Math.max(1, nurtureMaxShows || 3),
          gapDays: Math.max(0, nurtureGapDays ?? 1),
          stopOnStart: nurtureStopOnStart,
          stopOnComplete: nurtureStopOnComplete,
        },
      };
    }

    const effectiveObservers = (isAdmin ? adminUserType === "app" : true) ? observers : [];
    const adminTargetRoleValue =
      adminUserType === "portal"
        ? "Client Portal"
        : adminAssignAllAppUsers
          ? "All Users"
          : selectedAdminRoles.join(", ");
    const firstResp = responsiblePeople[0] || {
      id: "resp-1",
      name: "Assigned Staff",
      type: "member" as const,
    };
    const primaryAssignee: TaskAssigneeScope = {
      scopeLevel: isAdmin ? "org_role" : responsibleType === "contact" ? "contact" : "client",
      assigneeName: firstResp.name,
      roleName: firstResp.role,
      userId: firstResp.type === "member" ? firstResp.id : undefined,
      clientId: firstResp.type === "contact" ? firstResp.id : undefined,
      clientName: firstResp.type === "contact" ? firstResp.name : undefined,
      adminScopeName: isAdmin
        ? adminScopingRules.map((r) => r.industryCategory).filter(Boolean).join(", ") || "Global"
        : undefined,
    };

    const allAssignees: TaskAssigneeScope[] = responsiblePeople.map((r) => ({
      scopeLevel: isAdmin ? "org_role" : r.type === "contact" ? "contact" : "client",
      assigneeName: r.name,
      roleName: r.role,
      userId: r.type === "member" ? r.id : undefined,
      clientId: r.type === "contact" ? r.id : undefined,
      clientName: r.type === "contact" ? r.name : undefined,
      adminScopeName: isAdmin
        ? adminScopingRules.map((r) => r.industryCategory).filter(Boolean).join(", ") || "Global"
        : undefined,
    }));

    // Recurrence config (omitted for Admin tasks)
    let recurrence: TaskRecurrenceConfig | undefined = undefined;
    if (!isAdmin && repeatEnabled) {
      recurrence = {
        enabled: true,
        interval: Math.max(1, repeatInterval),
        unit: repeatUnit,
        startDate: deadlineDate || new Date().toISOString().split("T")[0],
        skipWeekends: repeatSkipWeekends,
        stopRule: repeatStopRule,
        stopCount: repeatStopRule === "count" ? repeatStopCount : undefined,
        stopDate: repeatStopRule === "date" ? repeatStopDate : undefined,
      };
    }

    const timePlanning: TaskTimePlanningConfig | undefined = isAdmin ? undefined : {
      startDate: deadlineDate,
      dueDate: deadlineDate,
      assigneeCanEditDates: false,
      skipWeekends: false,
      useSubtaskDates: false,
    };

    // If editing existing task, update and return
    if (taskToEdit && onUpdateTask) {
      onUpdateTask(taskToEdit.id, {
        title: title.trim(),
        description: description.trim(),
        taskType: effectiveShowAsPopup ? "feature_nurture" : "standard",
        nurture: nurtureConfig,
        workflowId: selectedPipeline.id,
        workflowName: selectedPipeline.name,
        isImportant,
        scopeLevel: isAdmin ? "admin" : responsibleType === "contact" ? "portal" : "client",
        assignee: primaryAssignee,
        assignees: allAssignees,
        responsiblePeople,
        responsibleType: isAdmin ? "org_role" : responsibleType,
        studioItems: finalStudioItems,
        deadline: isAdmin ? undefined : deadlineFormatted,
        deadlineDate: isAdmin ? undefined : deadlineDate || undefined,
        deadlineTime: isAdmin ? undefined : deadlineTime || undefined,
        recurrence: isAdmin ? undefined : recurrence,
        timePlanning,
        observers: effectiveObservers,
        targetRole: isAdmin ? adminTargetRoleValue : undefined,
        targetCategory: responsibleType === "contact" && selectedContactCategories.length > 0 ? selectedContactCategories.join(", ") : undefined,
        targetOrgId: undefined,
        targetOrgName: undefined,
        scopingRules: isAdmin ? adminScopingRules : taskToEdit.scopingRules,
        attachments: taskAttachments,
        attachedForms,
      });
      toast.success(`Task ${taskToEdit.code} updated successfully`);
      onClose();
      return;
    }

    // When multiple responsible people are selected:
    // Create an individual task for EACH responsible person with their own unique ID, code, and log!
    if (responsiblePeople.length > 1) {
      const nowTs = Date.now();
      const tasksToCreate: Array<Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">> = responsiblePeople.map(
        (r, rIdx) => {
          const indivAssignee: TaskAssigneeScope = {
            scopeLevel: isAdmin ? "org_role" : r.type === "contact" ? "contact" : "client",
            assigneeName: r.name,
            roleName: r.role,
            userId: r.type === "member" ? r.id : undefined,
            clientId: r.type === "contact" ? r.id : undefined,
            clientName: r.type === "contact" ? r.name : undefined,
            adminScopeName: isAdmin
              ? adminScopingRules.map((rule) => rule.industryCategory).filter(Boolean).join(", ") || "Global"
              : undefined,
          };

          const indivStudioItems = finalStudioItems.map((si, siIdx) => ({
            ...si,
            id: `st-it-${nowTs}-${rIdx + 1}-${siIdx + 1}`,
            completion: {},
          }));

          return {
            title: title.trim(),
            description: description.trim(),
            taskType: effectiveShowAsPopup ? "feature_nurture" : "standard",
            nurture: nurtureConfig,
            creator: {
              id: user?.email || (isAdmin ? "admin-1" : "member-1"),
              name: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
              role: user?.role || (isAdmin ? "SuperAdmin" : "Physician"),
            },
            status: "pending",
            stageName,
            stageId,
            workflowId: selectedPipeline.id,
            workflowName: selectedPipeline.name,
            isImportant,
            scopeLevel: isAdmin ? "admin" : r.type === "contact" ? "portal" : "client",
            assignee: indivAssignee,
            assignees: [indivAssignee],
            responsiblePeople: [r],
            responsibleType: isAdmin ? "org_role" : r.type === "contact" ? "contact" : "team",
            targetRole: isAdmin ? adminTargetRoleValue : r.role || undefined,
            targetCategory:
              r.type === "contact" && selectedContactCategories.length > 0
                ? selectedContactCategories.join(", ")
                : undefined,
            scopingRules: isAdmin ? adminScopingRules : undefined,
            studioItems: indivStudioItems,
            deadline: isAdmin ? undefined : deadlineFormatted,
            deadlineDate: isAdmin ? undefined : deadlineDate || undefined,
            deadlineTime: isAdmin ? undefined : deadlineTime || undefined,
            checklists: [
              {
                id: `chk-${nowTs}-${rIdx + 1}`,
                title: "Deliverables Checklist",
                items: indivStudioItems.map((si) => ({
                  id: si.id,
                  text: si.title,
                  isCompleted: false,
                  isImportant: si.isImportant,
                })),
              },
            ],
            observers: effectiveObservers,
            subtasks: [],
            recurrence,
            timePlanning,
            attachments: taskAttachments,
        attachedForms,
          };
        }
      );

      if (onCreateMultipleTasks) {
        onCreateMultipleTasks(tasksToCreate);
      } else {
        tasksToCreate.forEach((t) => onCreateTask(t));
      }

      toast.success(
        `Created ${tasksToCreate.length} individual tasks for each responsible person (${responsiblePeople.map((p) => p.name).join(", ")})`
      );
      onClose();
      return;
    }

    const newTaskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt"> = {
      title: title.trim(),
      description: description.trim(),
      taskType: showAsPopup ? "feature_nurture" : "standard",
      nurture: nurtureConfig,
      creator: {
        id: user?.email || (isAdmin ? "admin-1" : "member-1"),
        name: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
        role: user?.role || (isAdmin ? "SuperAdmin" : "Physician"),
      },
      status: "pending",
      stageName,
      stageId,
      workflowId: selectedPipeline.id,
      workflowName: selectedPipeline.name,
      isImportant,
      scopeLevel: isAdmin ? "admin" : responsibleType === "contact" ? "portal" : "client",
      assignee: primaryAssignee,
      assignees: allAssignees,
      responsiblePeople,
      responsibleType: isAdmin ? "org_role" : responsibleType,
      targetRole: isAdmin ? adminTargetRoleValue : undefined,
      targetCategory: responsibleType === "contact" && selectedContactCategories.length > 0 ? selectedContactCategories.join(", ") : undefined,
      scopingRules: isAdmin ? adminScopingRules : undefined,
      studioItems: finalStudioItems,
      deadline: isAdmin ? undefined : deadlineFormatted,
      deadlineDate: isAdmin ? undefined : deadlineDate || undefined,
      deadlineTime: isAdmin ? undefined : deadlineTime || undefined,
      checklists: [
        {
          id: `chk-${Date.now()}`,
          title: "Deliverables Checklist",
          items: finalStudioItems.map((si) => ({
            id: si.id,
            text: si.title,
            isCompleted: false,
            isImportant: si.isImportant,
          })),
        },
      ],
      observers: effectiveObservers,
      subtasks: [],
      recurrence,
      timePlanning,
      attachments: taskAttachments,
        attachedForms,
    };

    onCreateTask(newTaskData);
    toast.success(`Task "${title.trim()}" created successfully with ${finalStudioItems.length} studio items`);
    onClose();
  };

  // Schedule summary chip
  const scheduleChipSummary = useMemo(() => {
    if (!deadlineDate) return "None";
    const dStr = new Date(deadlineDate).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const timeStr = deadlineTime ? `, ${deadlineTime}` : "";
    return `${dStr}${timeStr}`;
  }, [deadlineDate, deadlineTime]);

  // Repeat summary chip
  const repeatChipSummary = useMemo(() => {
    if (!repeatEnabled) return "Off";
    return `Every ${repeatInterval} ${repeatUnit}`;
  }, [repeatEnabled, repeatInterval, repeatUnit]);

  // Deadline validation for Time Planning
  const drawerDeadlineHoursRemaining = useMemo(() => {
    if (!deadlineDate) return null;
    const target = new Date(`${deadlineDate}T${deadlineTime || "17:00"}:00`);
    if (Number.isNaN(target.getTime())) return null;
    return Math.max(1, Math.round((target.getTime() - Date.now()) / (1000 * 60 * 60)));
  }, [deadlineDate, deadlineTime]);

  const drawerPlannedHours = useMemo(() => {
    if (!deadlineSettings.timePlanningEnabled) return 0;
    const val = deadlineSettings.timeTakenValue || 0;
    const unit = deadlineSettings.timeTakenUnit || "hour";
    if (unit === "hour") return val;
    if (unit === "day") return val * 24;
    return val * 24 * 7;
  }, [deadlineSettings]);

  const isDrawerTimePlanningInvalid =
    Boolean(deadlineSettings.timePlanningEnabled) &&
    drawerDeadlineHoursRemaining !== null &&
    drawerPlannedHours > drawerDeadlineHoursRemaining;

  const handleSaveDrawerTemplate = () => {
    if (!title.trim()) {
      toast.error("Please enter a Template Title");
      return;
    }
    if (!onSaveAsTemplate) return;
    const groupedChecklists: TaskChecklist[] = studioChecklists.map((chk) => ({
      id: chk.id,
      title: chk.title,
      items: studioItems
        .filter((it) => (it.checklistId || studioChecklists[0]?.id) === chk.id)
        .map((it) => ({
          id: it.id,
          text: it.title,
          isCompleted: false,
          isImportant: it.isImportant,
          description: it.description,
          resource:
            it.resourceType !== "none" && (it.resourceValue || it.resourceName)
              ? {
                type: it.resourceType,
                source: it.resourceSource,
                value: it.resourceValue,
                name: it.resourceName,
                size: it.resourceSize,
              }
              : undefined,
        })),
    }));

    // Templates do NOT save deadline date/time or assignee
    onSaveAsTemplate({
      title: title.trim(),
      description: description.trim(),
      categoryId: selectedPipeline.id,
      categoryName:
        selectedPipeline.name === "Task Workflow" ? "General Tasks" : selectedPipeline.name,
      isImportant,
      scopeLevel: isAdmin ? "admin" : "client",
      scopingRules: isAdmin ? adminScopingRules : undefined,
      checklists: groupedChecklists.filter((c) => c.items.length > 0),
      attachments: taskAttachments,
        attachedForms,
      deadlineSettings,
      createdBy: {
        id: user?.email || (isAdmin ? "admin-1" : "member-1"),
        name: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
        role: user?.role || (isAdmin ? "SuperAdmin" : "Physician"),
      },
    });
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={
        isTemplateMode
          ? templateToEdit
            ? "Edit Task Template"
            : "New Task Template"
          : taskToEdit
            ? `Edit Task (${taskToEdit.code})`
            : "Create Task"
      }
      subtitle={
        isTemplateMode
          ? "Configure reusable task structure, checklists, resources, and deadline rules"
          : "Configure task details, deadline, category, checklists, and resources"
      }
      icon={<CheckSquare className="w-5 h-5 text-fg-secondary" />}
      width="max-w-[680px]"
      zIndex={650}
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-muted rounded-xl transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {!isTemplateMode && onSaveAsTemplate && (
              <button
                type="button"
                onClick={handleSaveDrawerTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-fg-secondary bg-surface border border-line hover:bg-surface-subtle rounded-xl transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-brand-fg" />
                <span>Save as Template</span>
              </button>
            )}

            {isTemplateMode ? (
              <button
                type="button"
                onClick={handleSaveDrawerTemplate}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-brand hover:bg-primary-700 rounded-xl shadow-xs transition-all cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Check className="w-4 h-4" />
                <span>{templateToEdit ? "Update Template" : "Save Template"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isDrawerTimePlanningInvalid) {
                    toast.error("Time planning duration must be within the deadline.");
                    setOpenSettingsRow("schedule");
                    return;
                  }
                  handleFinalCreate(effectiveShowAsPopup ? "live" : undefined);
                }}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-primary hover:bg-primary/90 rounded-xl shadow-xs transition-all cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Check className="w-4 h-4" />
                <span>{taskToEdit ? "Save Changes" : "Create Task"}</span>
              </button>
            )}
          </div>
        </div>
      }
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-surface-subtle/50"
    >
      <div className="space-y-3.5 animate-in fade-in duration-150" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* 1. Task Title & Description (Required) + Top-right Important Star */}
        <div className="border border-line rounded-lg bg-surface p-4 space-y-4 relative">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>{isTemplateMode ? "Template name" : "Task title"}</span>
                <span className="text-danger-fg-500 ml-0.5">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Verify Patient Insurance Eligibility for Fasting Labs"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsImportant((v) => !v)}
              title={isImportant ? "Important task" : "Mark as important"}
              className={`mt-6 p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${isImportant
                  ? "bg-warning-50 border-warning-200 text-warning-fg-500"
                  : "bg-surface border-line text-fg-subtle hover:text-fg-tertiary hover:bg-surface-subtle"
                }`}
            >
              <Star className={`w-4 h-4 ${isImportant ? "fill-warning-fg-400 text-warning-fg-500" : ""}`} />
            </button>
          </div>

          <div>
            <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
              <span>{effectiveShowAsPopup ? "Description (also shown in popup)" : "Description"}</span>
            </label>
            <textarea
              rows={3}
              placeholder="Provide background context, clinical objectives, and deliverables instructions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors resize-none"
            />
          </div>
        </div>

        {/* 2. Admin Control (Scope Rules) - Only in Admin Mode */}
        {isAdmin && (
          <div className="space-y-2">
            <AdminControlAccordion
              scopingRules={adminScopingRules}
              onScopingRulesChange={(newRules) => setAdminScopingRules(newRules)}
              defaultAdminControlOpen={true}
              defaultScopeOpen={true}
              defaultPermissionsOpen={false}
              scopeTooltip="Define which tenant organization categories, industries, and locations this administrative task applies to. Assigned roles below are filtered by this scope."
            />
          </div>
        )}

        {/* 3. Assignee (hidden in Template Mode) */}
        {!isTemplateMode && (
          <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-fg">
                  Assignee
                </span>
                <InfoTooltip content="Select who receives this task." />
              </div>
              {!isAdmin && (
                <select
                  value={assigneeTypeChosen ? responsibleType : ""}
                  onChange={(e) => {
                    const val = e.target.value as "" | "team" | "contact";
                    if (!val) {
                      setAssigneeTypeChosen(false);
                    } else {
                      setAssigneeTypeChosen(true);
                      setResponsibleType(val);
                    }
                  }}
                  className="h-9 px-3 text-xs font-semibold rounded-lg border border-line bg-surface text-fg-soft focus:outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="">Choose assignee type...</option>
                  <option value="team">Team Members</option>
                  <option value="contact">Contacts</option>
                </select>
              )}
            </div>

            {!isAdmin && !assigneeTypeChosen ? (
              <p className="text-xs text-fg-subtle">
                Select <strong>Team Members</strong> or <strong>Contacts</strong> above to choose assignees.
              </p>
            ) : null}

            {/* Admin Responsible: User Type dropdown (App / Client Portal), then Permission/Role dropdown for App only */}
            {isAdmin ? (
              <div className="space-y-3">
                <div>
                  <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                    User type <span className="text-danger-fg-500">*</span>
                  </label>
                  <select
                    value={adminUserType}
                    onChange={(e) => {
                      const nextType = e.target.value as "app" | "portal";
                      setAdminUserType(nextType);
                      if (nextType === "portal" && !nurtureTriggerPage.startsWith("/patient")) {
                        setNurtureTriggerPage("/patient");
                      } else if (nextType === "app" && nurtureTriggerPage.startsWith("/patient")) {
                        setNurtureTriggerPage("/");
                      }
                    }}
                    className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer transition-colors"
                  >
                    <option value="app">App (Team Members)</option>
                    <option value="portal">Client Portal (Patients &amp; Clients)</option>
                  </select>
                </div>

                {adminUserType === "app" ? (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[13px] font-medium text-fg-secondary">
                          Departments
                        </label>
                        {adminScopingRules.length > 0 && (
                          <span className="text-[11px] font-medium text-primary-fg-700 bg-primary-50 px-2 py-0.5 rounded-full border border-primary-200">
                            Filtered by Scope ({adminScopingRules.map((r) => r.industryCategory || "All").join(", ")})
                          </span>
                        )}
                      </div>
                      <select
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "__ALL_USERS__") {
                            setAdminAssignAllAppUsers(true);
                          } else if (val) {
                            setAdminAssignAllAppUsers(false);
                            toggleAdminRoleSelection(val);
                          }
                          e.target.value = "";
                        }}
                        defaultValue=""
                        className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer transition-colors"
                      >
                        <option value="" disabled>
                          Select All Users or a department...
                        </option>
                        <option value="__ALL_USERS__">
                          All Users {adminAssignAllAppUsers ? "✓ (Selected)" : ""}
                        </option>
                        {adminDepartments.map((dept) => (
                          <option key={dept.id} value={dept.name}>
                            {dept.name} {!adminAssignAllAppUsers && selectedAdminRoles.includes(dept.name) ? "✓ (Selected)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {!adminAssignAllAppUsers && (
                      <div className="space-y-1.5" ref={adminAssigneePickerRef}>
                        <label className="text-[13px] font-medium text-fg-secondary block">
                          Choose users
                        </label>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowAdminAssigneePicker((v) => !v)}
                            className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line hover:border-line-strong rounded-lg text-fg-soft flex items-center justify-between transition-colors cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Users className="w-4 h-4 text-fg-muted shrink-0" />
                              <span className={selectedAdminMemberIds.length > 0 ? "text-fg font-medium" : "text-fg-subtle"}>
                                {selectedAdminMemberIds.length === 0
                                  ? "Select team member"
                                  : selectedAdminMemberIds.length === 1
                                  ? teamMembers.find((m) => String(m.id) === selectedAdminMemberIds[0])?.name || "1 selected"
                                  : `${teamMembers.find((m) => String(m.id) === selectedAdminMemberIds[0])?.name || "Member"} +${selectedAdminMemberIds.length - 1}`}
                              </span>
                            </span>
                            <ChevronDown className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${showAdminAssigneePicker ? "rotate-180" : ""}`} />
                          </button>

                          {showAdminAssigneePicker && (
                            <div className="absolute left-0 top-full mt-1.5 z-50">
                              <TaskAssigneePicker
                                mode={adminPickerMode}
                                onModeChange={setAdminPickerMode}
                                teamMembers={teamMembers}
                                multiSelectMembers
                                selectedMemberIds={selectedAdminMemberIds}
                                onToggleMember={(member) => {
                                  const idStr = String(member.id);
                                  setSelectedAdminMemberIds((prev) =>
                                    prev.includes(idStr)
                                      ? prev.filter((id) => id !== idStr)
                                      : [...prev, idStr]
                                  );
                                }}
                                selectedDepartment={selectedAdminRoles[0] || ""}
                                onSelectDepartment={(deptName) => {
                                  setAdminAssignAllAppUsers(false);
                                  if (!selectedAdminRoles.includes(deptName)) {
                                    setSelectedAdminRoles((prev) => [...prev, deptName]);
                                  }
                                  setShowAdminAssigneePicker(false);
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Selected Chip(s) */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {adminAssignAllAppUsers ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200">
                          <span>All App Users</span>
                          <button
                            type="button"
                            onClick={() => setAdminAssignAllAppUsers(false)}
                            className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                            title="Remove All Users"
                          >
                            <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                          </button>
                        </span>
                      ) : selectedAdminRoles.length === 0 && selectedAdminMemberIds.length === 0 ? (
                        <p className="text-xs text-fg-subtle">Select All Users, a department, or choose users above.</p>
                      ) : (
                        <>
                          {selectedAdminRoles.map((dept) => (
                            <span
                              key={dept}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200"
                            >
                              <Building2 className="w-3 h-3" />
                              <span>{dept}</span>
                              <button
                                type="button"
                                onClick={() => removeAdminRoleChip(dept)}
                                className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                                title={`Remove ${dept}`}
                              >
                                <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                              </button>
                            </span>
                          ))}
                          {selectedAdminMemberIds.map((id) => {
                            const m = teamMembers.find((tm) => String(tm.id) === id);
                            return (
                              <span
                                key={id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200"
                              >
                                <User className="w-3 h-3" />
                                <span>{m?.name || "Member"}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedAdminMemberIds((prev) => prev.filter((x) => x !== id))
                                  }
                                  className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                                  title="Remove user"
                                >
                                  <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                                </button>
                              </span>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-fg-muted bg-surface-subtle border border-line/80 rounded-lg px-3 py-2.5">
                    Assigned to <strong>All Client Portal Users</strong> (patients &amp; clients).
                  </p>
                )}
              </div>
            ) : !assigneeTypeChosen ? null : responsibleType === "team" ? (
              /* Clinic Team Members: Choose users using Activity TaskAssigneePicker */
              <div className="space-y-3">
                <div className="space-y-1.5" ref={assigneePickerRef}>
                  <label className="text-[13px] font-medium text-fg-secondary block">
                    Choose users
                  </label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowAssigneePickerDropdown((v) => !v)}
                      className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line hover:border-line-strong rounded-lg text-fg-soft flex items-center justify-between transition-colors cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Users className="w-4 h-4 text-fg-muted shrink-0" />
                        <span className={selectedTeamMemberIds.length > 0 || selectedAssigneeDepartments.length > 0 ? "text-fg font-medium" : "text-fg-subtle"}>
                          {selectedAssigneeDepartments.length > 0
                            ? `${selectedAssigneeDepartments.join(", ")} (${selectedTeamMemberIds.length})`
                            : selectedTeamMemberIds.length === 0
                            ? "Select team member"
                            : selectedTeamMemberIds.length === 1
                            ? teamMembers.find((m) => String(m.id) === selectedTeamMemberIds[0])?.name || "1 selected"
                            : `${teamMembers.find((m) => String(m.id) === selectedTeamMemberIds[0])?.name || "Member"} +${selectedTeamMemberIds.length - 1}`}
                        </span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${showAssigneePickerDropdown ? "rotate-180" : ""}`} />
                    </button>

                    {showAssigneePickerDropdown && (
                      <div className="absolute left-0 top-full mt-1.5 z-50">
                        <TaskAssigneePicker
                          mode={assigneePickerMode}
                          onModeChange={setAssigneePickerMode}
                          teamMembers={teamMembers}
                          multiSelectMembers
                          selectedMemberIds={selectedTeamMemberIds}
                          onToggleMember={(member) => {
                            const idStr = String(member.id);
                            setSelectedTeamMemberIds((prev) =>
                              prev.includes(idStr)
                                ? prev.filter((id) => id !== idStr)
                                : [...prev, idStr]
                            );
                          }}
                          selectedDepartment={selectedAssigneeDepartment}
                          selectedDepartments={selectedAssigneeDepartments}
                          onSelectDepartment={(deptName, membersInDept) => {
                            const exists = selectedAssigneeDepartments.includes(deptName);
                            const nextDepts = exists
                              ? selectedAssigneeDepartments.filter((d) => d !== deptName)
                              : [...selectedAssigneeDepartments, deptName];
                            setSelectedAssigneeDepartments(nextDepts);
                            setSelectedAssigneeDepartment(nextDepts[0] || "");
                            const deptMemberIds = membersInDept.map((m) => String(m.id));
                            setSelectedTeamMemberIds((prev) =>
                              exists
                                ? prev.filter((id) => !deptMemberIds.includes(id))
                                : Array.from(new Set([...prev, ...deptMemberIds]))
                            );
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Selected People Removable Chips */}
                {selectedTeamMemberIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedTeamMemberIds.map((id) => {
                      const m = teamMembers.find((tm) => String(tm.id) === id);
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200"
                        >
                          <span>{m?.name || "Member"}</span>
                          <button
                            type="button"
                            onClick={() => removeTeamMemberChip(id)}
                            className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                            title="Remove person"
                          >
                            <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Clinic Contacts: Multi-select Category -> Searchable Multi-select contacts */
              <div className="space-y-3">
                <div>
                  <SearchableMultiSelectPicker
                    label="Category"
                    placeholder="All Categories"
                    searchPlaceholder="Search categories..."
                    options={CONTACT_CATEGORIES.filter((c) => c !== "All Categories").map((cat) => ({
                      id: cat,
                      name: cat,
                    }))}
                    selectedIds={selectedContactCategories}
                    onChange={(nextCats) => {
                      setSelectedContactCategories(nextCats);
                      setSelectedContactIds([]);
                    }}
                  />
                </div>

                <div>
                  <SearchableMultiSelectPicker
                    label="Select contacts"
                    placeholder="Select contacts..."
                    searchPlaceholder="Search contacts by name or category..."
                    options={filteredContacts.map((c) => ({
                      id: c.id,
                      name: c.name,
                      subtitle: c.contactType || c.contact_type || "Client",
                    }))}
                    selectedIds={selectedContactIds}
                    onChange={setSelectedContactIds}
                    autoRoleText={
                      selectedContactCategories.length > 0 && selectedContactIds.length === 0
                        ? `All ${selectedContactCategories.join(", ")} contacts (${filteredContacts.length} contacts)`
                        : undefined
                    }
                  />
                </div>

                {/* If Category is selected and no individual contacts are picked */}
                {selectedContactCategories.length > 0 && selectedContactIds.length === 0 && (
                  <div className="p-3 bg-primary-50/60 border border-primary-200 rounded-lg text-xs text-primary-fg-900">
                    Assigned to all <strong>{filteredContacts.length} {selectedContactCategories.join(", ")}</strong> contacts.
                  </div>
                )}

                {/* Selected Contacts Removable Chips */}
                {selectedContactIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedContactIds.map((id) => {
                      const c = initialClients.find((cl) => cl.id === id);
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200"
                        >
                          <span>{c?.name || "Contact"}</span>
                          <button
                            type="button"
                            onClick={() => removeContactChip(id)}
                            className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                            title="Remove contact"
                          >
                            <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. Settings Accordion Rows: Deadline (moved ABOVE Category) */}
        <div className="space-y-3.5">
          {/* Row A: Deadline (Client / Template) */}
          {(!isAdmin || isTemplateMode) && (
            <div className="border border-line rounded-lg bg-surface">
              <button
                type="button"
                onClick={() => setOpenSettingsRow(openSettingsRow === "schedule" ? null : "schedule")}
                className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${openSettingsRow === "schedule" ? "rounded-t-lg" : "rounded-lg"
                  }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-fg">Deadline</span>
                  <InfoTooltip content="Set the due date, default deadline rules, and time planning." />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-fg-muted">
                    {isTemplateMode ? "Template Rules" : scheduleChipSummary}
                  </span>
                  <Settings className="w-3.5 h-3.5 text-fg-subtle" />
                  {openSettingsRow === "schedule" ? (
                    <ChevronUp className="w-4 h-4 text-fg-subtle" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-fg-subtle" />
                  )}
                </div>
              </button>

              {openSettingsRow === "schedule" && (
                <div className="px-4 py-4 border-t border-line-subtle space-y-4">
                  {!isTemplateMode && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">Deadline date</label>
                        <input
                          type="date"
                          value={deadlineDate}
                          onChange={(e) => setDeadlineDate(e.target.value)}
                          className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                        />
                      </div>
                      <div>
                        <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">Target time</label>
                        <input
                          type="time"
                          value={deadlineTime}
                          onChange={(e) => setDeadlineTime(e.target.value)}
                          className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* Deadline Preferences */}
                  <div className="p-3 rounded-lg bg-surface-subtle/70 border border-line/80 space-y-3 text-xs">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold text-fg-soft">Set default deadline</span>
                      <input
                        type="checkbox"
                        checked={deadlineSettings.useDefaultDeadline}
                        onChange={(e) =>
                          setDeadlineSettings((prev) => ({
                            ...prev,
                            useDefaultDeadline: e.target.checked,
                          }))
                        }
                        className="rounded border-line-strong text-brand-fg"
                      />
                    </label>

                    <div className="border-t border-line/70 pt-2.5 space-y-2">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-medium text-fg-secondary">Assignee can change deadline</span>
                        <input
                          type="checkbox"
                          checked={deadlineSettings.assigneeCanChangeDeadline}
                          onChange={(e) =>
                            setDeadlineSettings((prev) => ({
                              ...prev,
                              assigneeCanChangeDeadline: e.target.checked,
                              askReasonForChange: e.target.checked ? prev.askReasonForChange : false,
                            }))
                          }
                          className="rounded border-line-strong text-brand-fg"
                        />
                      </label>
                      {deadlineSettings.assigneeCanChangeDeadline && (
                        <label className="flex items-center justify-between cursor-pointer pl-2">
                          <span className="text-fg-tertiary">Ask for a reason to change deadline</span>
                          <input
                            type="checkbox"
                            checked={deadlineSettings.askReasonForChange}
                            onChange={(e) =>
                              setDeadlineSettings((prev) => ({
                                ...prev,
                                askReasonForChange: e.target.checked,
                              }))
                            }
                            className="rounded border-line-strong text-brand-fg"
                          />
                        </label>
                      )}
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-medium text-fg-secondary">Skip off day</span>
                        <input
                          type="checkbox"
                          checked={deadlineSettings.skipOffDay}
                          onChange={(e) =>
                            setDeadlineSettings((prev) => ({
                              ...prev,
                              skipOffDay: e.target.checked,
                            }))
                          }
                          className="rounded border-line-strong text-brand-fg"
                        />
                      </label>
                    </div>

                    {/* Time planning */}
                    <div className="border-t border-line/70 pt-2.5 space-y-2">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-semibold text-fg-soft flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-brand-fg" />
                          <span>Time planning</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(deadlineSettings.timePlanningEnabled)}
                          onChange={(e) =>
                            setDeadlineSettings((prev) => ({
                              ...prev,
                              timePlanningEnabled: e.target.checked,
                            }))
                          }
                          className="rounded border-line-strong text-brand-fg"
                        />
                      </label>
                      {deadlineSettings.timePlanningEnabled && (
                        <div className="space-y-1.5 bg-surface p-2.5 rounded-lg border border-line">
                          <span className="text-[11px] font-medium text-fg-tertiary block">
                            Time taken to complete the task
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              value={deadlineSettings.timeTakenValue || 1}
                              onChange={(e) =>
                                setDeadlineSettings((prev) => ({
                                  ...prev,
                                  timeTakenValue: Math.max(1, parseInt(e.target.value, 10) || 1),
                                }))
                              }
                              className="w-24 h-8 px-2.5 rounded-lg border border-line bg-surface text-fg-soft"
                            />
                            <select
                              value={deadlineSettings.timeTakenUnit || "hour"}
                              onChange={(e) =>
                                setDeadlineSettings((prev) => ({
                                  ...prev,
                                  timeTakenUnit: e.target.value as "hour" | "day" | "week",
                                }))
                              }
                              className="flex-1 h-8 px-2.5 rounded-lg border border-line bg-surface text-fg-soft"
                            >
                              <option value="hour">hour</option>
                              <option value="day">day</option>
                              <option value="week">week</option>
                            </select>
                          </div>
                          {isDrawerTimePlanningInvalid && (
                            <p className="text-[11px] text-accent-rose-fg-600 font-medium">
                              Duration exceeds the deadline ({drawerDeadlineHoursRemaining}h remaining).
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Category (renamed from Stages; placed below Deadline) */}
          {(!isAdmin || isTemplateMode) && (
            <div className="border border-line rounded-lg bg-surface p-4 space-y-1.5">
              <div className="flex items-center">
                <label className="flex items-center text-[13px] font-medium text-fg-secondary">
                  <span>Category</span>
                  <span className="text-danger-fg-500 ml-0.5">*</span>
                </label>
                <InfoTooltip content="Choose the category for this task." />
              </div>
              <select
                value={selectedPipelineId}
                onChange={(e) => setSelectedPipelineId(e.target.value)}
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer transition-colors"
              >
                {taskPipelines.map((pipe) => (
                  <option key={pipe.id} value={pipe.id}>
                    {pipe.name === "Task Workflow" ? "General Tasks" : pipe.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Row B: Repeat task (Inline recurrence settings — Client only; hidden for Admin) */}
          {!isAdmin && (
            <div className="border border-line rounded-lg bg-surface">
              <button
                type="button"
                onClick={() => setOpenSettingsRow(openSettingsRow === "repeat" ? null : "repeat")}
                className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${openSettingsRow === "repeat" ? "rounded-t-lg" : "rounded-lg"
                  }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-fg">Repeat task</span>
                  <InfoTooltip content="Automatically creates this task again on a schedule you choose." />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-fg-muted">
                    {repeatChipSummary}
                  </span>
                  {openSettingsRow === "repeat" ? (
                    <ChevronUp className="w-4 h-4 text-fg-subtle" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-fg-subtle" />
                  )}
                </div>
              </button>

              {openSettingsRow === "repeat" && (
                <div className="px-4 py-4 border-t border-line-subtle space-y-4">
                  {/* Enable Repeat Toggle */}
                  <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                    <label className="flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary cursor-pointer">
                      <span>Repeat this task</span>
                      <InfoTooltip content="Create new tasks automatically on this schedule." />
                    </label>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={repeatEnabled}
                        onChange={(e) => setRepeatEnabled(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>

                  {repeatEnabled && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">Every</label>
                          <input
                            type="number"
                            min={1}
                            value={repeatInterval}
                            onChange={(e) => setRepeatInterval(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">Unit</label>
                          <select
                            value={repeatUnit}
                            onChange={(e) => setRepeatUnit(e.target.value as any)}
                            className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                          >
                            <option value="days">Days</option>
                            <option value="weeks">Weeks</option>
                            <option value="months">Months</option>
                            <option value="years">Years</option>
                          </select>
                        </div>
                      </div>

                      {/* Stop Conditions */}
                      <div className="space-y-2">
                        <label className="text-[13px] font-medium text-fg-secondary block">End recurrence</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(["never", "count", "date"] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setRepeatStopRule(r)}
                              className={`h-9 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${repeatStopRule === r
                                ? "bg-emphasis text-fg-on-emphasis border-emphasis"
                                : "bg-surface text-fg-tertiary border-line hover:bg-surface-subtle"
                                }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>

                        {repeatStopRule === "count" && (
                          <div className="pt-1">
                            <label className="text-[12px] font-medium text-fg-tertiary block mb-1">Stop after (occurrences)</label>
                            <input
                              type="number"
                              min={1}
                              value={repeatStopCount}
                              onChange={(e) => setRepeatStopCount(Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                          </div>
                        )}

                        {repeatStopRule === "date" && (
                          <div className="pt-1">
                            <label className="text-[12px] font-medium text-fg-tertiary block mb-1">Stop on date</label>
                            <input
                              type="date"
                              value={repeatStopDate}
                              onChange={(e) => setRepeatStopDate(e.target.value)}
                              className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Row C: Observers */}
          {(!isAdmin || adminUserType === "app") && !isTemplateMode && (
            <div className="border border-line rounded-lg bg-surface">
              <button
                type="button"
                onClick={() => setOpenSettingsRow(openSettingsRow === "observers" ? null : "observers")}
                className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${openSettingsRow === "observers" ? "rounded-t-lg" : "rounded-lg"
                  }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-fg">Observers</span>
                  <InfoTooltip content="Observers receive notifications and progress updates without direct responsibility. Assigned users cannot be observers." />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-fg-muted">
                    {computedObservers.length} {computedObservers.length === 1 ? "Observer" : "Observers"}
                  </span>
                  {openSettingsRow === "observers" ? (
                    <ChevronUp className="w-4 h-4 text-fg-subtle" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-fg-subtle" />
                  )}
                </div>
              </button>

              {openSettingsRow === "observers" && (
                <div className="px-4 py-4 border-t border-line-subtle space-y-4">
                  <div className="space-y-3">
                    <div className="space-y-1.5" ref={observerPickerRef}>
                      <label className="text-[13px] font-medium text-fg-secondary block">
                        Choose members
                      </label>
                      {availableObserverMembers.length === 0 ? (
                        <p className="text-xs text-fg-muted bg-surface-subtle border border-line/80 rounded-lg px-3 py-2.5">
                          All team members are already assigned to this task. Assigned users cannot be observers.
                        </p>
                      ) : (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowObserverPickerDropdown((v) => !v)}
                            className="w-full h-10 px-3 py-2 text-sm bg-surface border border-line hover:border-line-strong rounded-lg text-fg-soft flex items-center justify-between transition-colors cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <Users className="w-4 h-4 text-fg-muted shrink-0" />
                              <span className={selectedObserverMemberIds.length > 0 ? "text-fg font-medium" : "text-fg-subtle"}>
                                {selectedObserverMemberIds.length === 0
                                  ? "Select observers"
                                  : selectedObserverMemberIds.length === 1
                                  ? teamMembers.find((m) => String(m.id) === selectedObserverMemberIds[0])?.name || "1 selected"
                                  : `${teamMembers.find((m) => String(m.id) === selectedObserverMemberIds[0])?.name || "Member"} +${selectedObserverMemberIds.length - 1}`}
                              </span>
                            </span>
                            <ChevronDown className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${showObserverPickerDropdown ? "rotate-180" : ""}`} />
                          </button>

                          {showObserverPickerDropdown && (
                            <div className="absolute left-0 top-full mt-1.5 z-50">
                              <TaskAssigneePicker
                                mode={observerPickerMode}
                                onModeChange={setObserverPickerMode}
                                teamMembers={availableObserverMembers}
                                multiSelectMembers
                                selectedMemberIds={selectedObserverMemberIds}
                                onToggleMember={(member) => {
                                  setSelectedObserverDepartment("");
                                  const idStr = String(member.id);
                                  if (assignedMemberIdsSet.has(idStr)) return;
                                  setSelectedObserverMemberIds((prev) =>
                                    prev.includes(idStr)
                                      ? prev.filter((id) => id !== idStr)
                                      : [...prev, idStr]
                                  );
                                }}
                                selectedDepartment={selectedObserverDepartment}
                                onSelectDepartment={(deptName, membersInDept) => {
                                  setSelectedObserverDepartment(deptName);
                                  const nonAssignedIds = membersInDept
                                    .map((m) => String(m.id))
                                    .filter((id) => !assignedMemberIdsSet.has(id));
                                  setSelectedObserverMemberIds(nonAssignedIds);
                                  setShowObserverPickerDropdown(false);
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Active observer chips */}
                    {selectedObserverMemberIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedObserverMemberIds.map((id) => {
                          const m = teamMembers.find((tm) => String(tm.id) === id);
                          return (
                            <span
                              key={id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200"
                            >
                              <span>{m?.name || "Member"}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveObserver(id)}
                                className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                                title="Remove observer"
                              >
                                <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Show as Popup Setting Card (hidden in Template Mode) */}
        {!isTemplateMode && (
          <div className="border border-line rounded-lg bg-surface overflow-hidden">
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${showAsPopup ? "bg-primary-50 text-brand-fg" : "bg-surface-muted text-fg-muted"}`}>
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-sm font-bold text-fg block">Show as popup</span>
                  <span className="text-[11px] text-fg-muted">
                    Present this task as an interactive entry popup to the selected assignees.
                  </span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={showAsPopup}
                  onChange={(e) => setShowAsPopup(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand"></div>
              </label>
            </div>

            {showAsPopup && (
              <div className="px-4 py-4 border-t border-line-subtle space-y-4 bg-surface-subtle/40">
                {/* Trigger Event */}
                <div className="space-y-3">
                  <div>
                    <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                      Trigger event
                    </label>
                    <select
                      value={nurtureTriggerEvent}
                      onChange={(e) => setNurtureTriggerEvent(e.target.value as NurtureTriggerEvent)}
                      className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                    >
                      <option value="on_login">When user logs in</option>
                      <option value="on_signup">When user signs up</option>
                      <option value="on_page_visit">When user visits a specific page</option>
                      <option value="scheduled">Scheduled date &amp; time</option>
                    </select>
                  </div>

                  {nurtureTriggerEvent === "on_page_visit" && (
                    <div>
                      <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                        Page path ({(isAdmin ? adminUserType === "portal" : responsibleType === "contact") ? "Client Portal" : "App"})
                      </label>
                      <select
                        value={nurtureTriggerPage}
                        onChange={(e) => setNurtureTriggerPage(e.target.value)}
                        className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                      >
                        {(isAdmin ? adminUserType === "portal" : responsibleType === "contact") ? (
                          <>
                            <option value="/patient">Portal Home (/patient)</option>
                            <option value="/patient/status">Visit Status (/patient/status)</option>
                            <option value="/patient/checkin">Check-In (/patient/checkin)</option>
                            <option value="/patient/book">Book Appointment (/patient/book)</option>
                            <option value="/patient/tasks">Tasks (/patient/tasks)</option>
                            <option value="/patient/documents">Documents (/patient/documents)</option>
                            <option value="/patient/forms">Forms (/patient/forms)</option>
                            <option value="/patient/profile">Profile (/patient/profile)</option>
                            <option value="/patient/pharmacy">Pharmacy (/patient/pharmacy)</option>
                            <option value="/patient/bill">Bills (/patient/bill)</option>
                            <option value="/patient/pay">Payments (/patient/pay)</option>
                            <option value="/patient/messages">Messages (/patient/messages)</option>
                            <option value="/patient/care-bot">Care Bot (/patient/care-bot)</option>
                          </>
                        ) : (
                          <>
                            <option value="/">Overview (/)</option>
                            <option value="/scribe">AI Scribe (/scribe)</option>
                            <option value="/clients">Contacts (/clients)</option>
                            <option value="/call-logs">Calls (/call-logs)</option>
                            <option value="/deals">Deals (/deals)</option>
                            <option value="/process">Process (/process)</option>
                            <option value="/tasks">Tasks (/tasks)</option>
                            <option value="/automation">Automation (/automation)</option>
                            <option value="/knowledge-base">Knowledge Base (/knowledge-base)</option>
                            <option value="/web-forms">Web Forms (/web-forms)</option>
                            <option value="/organizations">Organizations (/organizations)</option>
                            <option value="/users">User Management (/users)</option>
                            <option value="/payments">Payments (/payments)</option>
                            <option value="/invoices">Invoices (/invoices)</option>
                            <option value="/claims">Claims (/claims)</option>
                            <option value="/reports">Reports (/reports)</option>
                            <option value="/transactions">Transactions (/transactions)</option>
                            <option value="/services">Services (/services)</option>
                            <option value="/appointments">Appointments (/appointments)</option>
                            <option value="/chats">Messenger (/chats)</option>
                            <option value="/settings">Settings (/settings)</option>
                            <option value="/billing">Billing (/billing)</option>
                            <option value="/profile">Profile (/profile)</option>
                          </>
                        )}
                      </select>
                    </div>
                  )}

                  {nurtureTriggerEvent === "scheduled" && (
                    <div>
                      <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                        Show starting at
                      </label>
                      <input
                        type="datetime-local"
                        value={nurtureScheduledAt}
                        onChange={(e) => setNurtureScheduledAt(e.target.value)}
                        className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        {/* Resources Accordion Section */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSettingsRow(openSettingsRow === "resources" ? null : "resources")}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${openSettingsRow === "resources" ? "rounded-t-lg" : "rounded-lg"}`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">Resources</span>
              <InfoTooltip content="Upload files or attach shared videos, documents, and links from the Resources library." />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {taskAttachments.length} {taskAttachments.length === 1 ? "Resource" : "Resources"}
              </span>
              {openSettingsRow === "resources" ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {openSettingsRow === "resources" && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3">
              <input
                ref={taskAttachmentInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleTaskAttachmentUpload}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => taskAttachmentInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-50 text-brand-fg hover:bg-primary-100 text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload file</span>
                </button>
                {libraryResources.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const res = libraryResources.find((r) => r.id === e.target.value);
                      if (!res) return;
                      if (!taskAttachments.some((a) => a.id === `lib-${res.id}`)) {
                        setTaskAttachments((prev) => [
                          ...prev,
                          {
                            id: `lib-${res.id}`,
                            name: res.title,
                            size: res.fileSize || res.type,
                            type: res.mimeType || res.type,
                            url: res.url,
                            uploadedAt: new Date().toISOString(),
                          },
                        ]);
                      }
                    }}
                    className="h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-secondary"
                  >
                    <option value="">Attach from Resources library...</option>
                    {libraryResources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.type})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {taskAttachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {taskAttachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface-subtle text-xs text-fg-secondary"
                    >
                      <Paperclip className="w-3 h-3 text-fg-subtle" />
                      <span className="truncate max-w-[200px]">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setTaskAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="text-fg-subtle hover:text-danger-fg-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Forms Accordion Section */}
      {/* Checklist Section */}

        {/* Checklists Accordion Section (with 3-dots menu per item for Description & Resources) */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSettingsRow(openSettingsRow === "checklists" ? null : "checklists")}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${openSettingsRow === "checklists" ? "rounded-t-lg" : "rounded-lg"}`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-fg">Checklists</span>
              <InfoTooltip content="Add checklist items. Click the 3-dots menu on any item to attach descriptions or resources." />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg-muted">
                {studioItems.length} {studioItems.length === 1 ? "Item" : "Items"}
              </span>
              {openSettingsRow === "checklists" ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {openSettingsRow === "checklists" && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3">
              {studioChecklists.map((chk) => {
                const chkItems = studioItems.filter(
                  (it) => (it.checklistId || studioChecklists[0]?.id) === chk.id
                );
                return (
                  <div
                    key={chk.id}
                    className="p-3 rounded-xl border border-line bg-surface-subtle/60 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <ListTodo className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                        <input
                          type="text"
                          value={chk.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStudioChecklists((prev) =>
                              prev.map((c) => (c.id === chk.id ? { ...c, title: val } : c))
                            );
                          }}
                          placeholder="Checklist name"
                          className="flex-1 min-w-0 text-xs font-semibold text-fg-soft bg-transparent border-b border-transparent focus:border-brand outline-none py-0.5"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteChecklist(chk.id)}
                        className="text-fg-subtle hover:text-danger-fg-500 p-1 rounded cursor-pointer"
                        title="Delete checklist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {chkItems.length > 0 && (
                      <div className="space-y-1.5">
                        {chkItems.map((item) => {
                          const isMenuOpen = openDrawerItemMenuId === item.id;
                          return (
                            <div
                              key={item.id}
                              className="rounded-lg bg-surface border border-line/80 text-xs text-fg-secondary"
                            >
                              <div className="flex items-center justify-between px-2.5 py-2 gap-2">
                                <div className="min-w-0 flex-1">
                                  <span className="truncate block font-medium">{item.title}</span>
                                  {(item.description || item.resourceType !== "none") && (
                                    <div className="flex items-center gap-2 text-[10px] text-fg-subtle mt-0.5">
                                      {item.description && <span>Has description</span>}
                                      {item.resourceType !== "none" && (
                                        <span className="text-brand-fg truncate">
                                          Resource: {item.resourceName || item.resourceType}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenDrawerItemMenuId(isMenuOpen ? null : item.id)
                                    }
                                    title="Add description or resource"
                                    className={`p-1 rounded cursor-pointer ${isMenuOpen ? "bg-primary-50 text-brand-fg" : "text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted"}`}
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteStudioItem(item.id)}
                                    className="p-1 text-fg-subtle hover:text-danger-fg-500 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isMenuOpen && (
                                <div className="px-2.5 pb-2.5 pt-2 border-t border-line-subtle space-y-2 bg-surface-subtle/50">
                                  <div>
                                    <label className="text-[11px] font-medium text-fg-tertiary block mb-1">
                                      Description
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={item.description}
                                      onChange={(e) =>
                                        handleUpdateStudioItem(item.id, {
                                          description: e.target.value,
                                        })
                                      }
                                      placeholder="Add instructions for this checklist item..."
                                      className="w-full p-2 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand resize-none"
                                    />
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-[11px] font-medium text-fg-tertiary block">
                                      Resource
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                      {(["none", "file", "image", "video", "url", "form"] as const).map((rType) => (
                                        <button
                                          key={rType}
                                          type="button"
                                          onClick={() =>
                                            handleUpdateStudioItem(item.id, {
                                              resourceType: rType,
                                              resourceSource: rType === "url" ? "url" : "upload",
                                            })
                                          }
                                          className={`px-2 py-1 rounded-md border text-[11px] font-medium capitalize cursor-pointer ${item.resourceType === rType ? "border-primary-300 bg-primary-50 text-brand-fg" : "border-line bg-surface text-fg-tertiary hover:bg-surface-subtle"}`}
                                        >
                                          {rType}
                                        </button>
                                      ))}
                                    </div>

                                    {item.resourceType === "form" && (
                                      <select
                                        value={item.resourceValue || ""}
                                        onChange={(e) => {
                                          const fid = e.target.value;
                                          const found = getStoredForms().find((f) => String(f.id) === fid);
                                          handleUpdateStudioItem(item.id, {
                                            resourceType: "form",
                                            resourceValue: found ? String(found.id) : "",
                                            resourceName: found ? found.name : "",
                                          });
                                        }}
                                        className="w-full h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand"
                                      >
                                        <option value="">Select a form...</option>
                                        {getStoredForms().map((f) => (
                                          <option key={f.id} value={String(f.id)}>
                                            {f.name}
                                          </option>
                                        ))}
                                      </select>
                                    )}

                                    {item.resourceType !== "none" && item.resourceType !== "form" && libraryResources.length > 0 && (
                                      <select
                                        value=""
                                        onChange={(e) => {
                                          const res = libraryResources.find((r) => r.id === e.target.value);
                                          if (!res) return;
                                          handleUpdateStudioItem(item.id, {
                                            resourceType:
                                              res.type === "url"
                                                ? "url"
                                                : res.type === "video"
                                                  ? "video"
                                                  : res.type === "image"
                                                    ? "image"
                                                    : "file",
                                            resourceSource: res.source,
                                            resourceValue: res.url,
                                            resourceName: res.title,
                                            resourceSize: res.fileSize || "",
                                          });
                                        }}
                                        className="w-full h-8 px-2 text-xs rounded-md border border-line bg-surface text-fg-secondary"
                                      >
                                        <option value="">Attach from Resources library...</option>
                                        {libraryResources.map((r) => (
                                          <option key={r.id} value={r.id}>
                                            {r.title} ({r.type})
                                          </option>
                                        ))}
                                      </select>
                                    )}

                                    {item.resourceType !== "none" && item.resourceType !== "url" && item.resourceType !== "form" && (
                                      <input
                                        type="file"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (!f) return;
                                          const reader = new FileReader();
                                          reader.onload = () => {
                                            handleUpdateStudioItem(item.id, {
                                              resourceValue:
                                                typeof reader.result === "string"
                                                  ? reader.result
                                                  : URL.createObjectURL(f),
                                              resourceName: f.name,
                                              resourceSize: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                                            });
                                          };
                                          reader.readAsDataURL(f);
                                        }}
                                        className="w-full text-[11px] text-fg-tertiary"
                                      />
                                    )}

                                    {item.resourceType === "url" && (
                                      <input
                                        type="url"
                                        value={item.resourceValue}
                                        onChange={(e) =>
                                          handleUpdateStudioItem(item.id, {
                                            resourceValue: e.target.value,
                                            resourceName: item.resourceName || "External Link",
                                          })
                                        }
                                        placeholder="https://..."
                                        className="w-full h-8 px-2.5 text-xs rounded-md border border-line bg-surface text-fg-soft"
                                      />
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newChecklistItemInputs[chk.id] || ""}
                        onChange={(e) =>
                          setNewChecklistItemInputs((prev) => ({
                            ...prev,
                            [chk.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const val = (newChecklistItemInputs[chk.id] || "").trim();
                            if (!val) return;
                            setStudioItems((prev) => [
                              ...prev,
                              {
                                id: `draft-item-${Date.now()}-${Math.random()}`,
                                checklistId: chk.id,
                                checklistTitle: chk.title,
                                title: val,
                                description: "",
                                isImportant: false,
                                resourceType: "none",
                                resourceSource: "upload",
                                resourceValue: "",
                                resourceName: "",
                                resourceSize: "",
                                isExpanded: false,
                              },
                            ]);
                            setNewChecklistItemInputs((prev) => ({ ...prev, [chk.id]: "" }));
                          }
                        }}
                        placeholder="Add checklist item..."
                        className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = (newChecklistItemInputs[chk.id] || "").trim();
                          if (!val) return;
                          setStudioItems((prev) => [
                            ...prev,
                            {
                              id: `draft-item-${Date.now()}-${Math.random()}`,
                              checklistId: chk.id,
                              checklistTitle: chk.title,
                              title: val,
                              description: "",
                              isImportant: false,
                              resourceType: "none",
                              resourceSource: "upload",
                              resourceValue: "",
                              resourceName: "",
                              resourceSize: "",
                              isExpanded: false,
                            },
                          ]);
                          setNewChecklistItemInputs((prev) => ({ ...prev, [chk.id]: "" }));
                        }}
                        className="h-8 px-3 rounded-lg bg-brand text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleAddChecklist}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-fg hover:text-primary-fg-700 px-1 py-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add checklist</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
