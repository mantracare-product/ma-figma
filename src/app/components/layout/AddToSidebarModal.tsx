import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Bookmark,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  Database,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  MessageCircle,
  Package,
  Phone,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Stethoscope,
  Users,
  X,
  Zap,
} from "lucide-react";
import { NavSectionConfig } from "../../context/SidebarMenuContext";
import { useContactCategories } from "../../../lib/contactCategoriesStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { normalizeExternalUrl, type SidebarLinkType } from "../../../lib/sidebarLinks";
import { ExternalUrlField, IconDropdown, LinkTypeSelect } from "./SidebarItemFields";

export interface AddToSidebarModalProps {
  isOpen: boolean;
  onClose: () => void;
  sections: NavSectionConfig[];
  defaultSectionId?: string;
  initialPath?: string;
  initialLabel?: string;
  initialIconName?: string;
  onAdd: (
    sectionId: string,
    item: { id: string; label: string; iconName: string; path: string; linkType: SidebarLinkType; url?: string; openInNewTab?: boolean }
  ) => void;
}

const SIDEBAR_ICON_CHOICES: Array<{
  name: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { name: "CheckSquare", label: "Tasks", Icon: CheckSquare },
  { name: "RefreshCw", label: "Process", Icon: RefreshCw },
  { name: "Calendar", label: "Calendar", Icon: Calendar },
  { name: "Receipt", label: "Billing", Icon: Receipt },
  { name: "ShieldCheck", label: "Shield", Icon: ShieldCheck },
  { name: "Package", label: "Services", Icon: Package },
  { name: "FileText", label: "Documents", Icon: FileText },
  { name: "BarChart3", label: "Analytics", Icon: BarChart3 },
  { name: "Users", label: "Contacts", Icon: Users },
  { name: "Phone", label: "Calls", Icon: Phone },
  { name: "MessageCircle", label: "Chat", Icon: MessageCircle },
  { name: "Stethoscope", label: "Clinical", Icon: Stethoscope },
  { name: "Zap", label: "Automation", Icon: Zap },
  { name: "Folder", label: "Folder", Icon: Folder },
  { name: "Bookmark", label: "Bookmark", Icon: Bookmark },
  { name: "Star", label: "Featured", Icon: Star },
  { name: "SlidersHorizontal", label: "Settings", Icon: SlidersHorizontal },
  { name: "Database", label: "Data", Icon: Database },
  { name: "ExternalLink", label: "External link", Icon: ExternalLink },
];

interface PageOption {
  label: string;
  path: string;
  iconName: string;
}

interface PageGroup {
  group: string;
  options: PageOption[];
}

export default function AddToSidebarModal({
  isOpen,
  onClose,
  sections,
  defaultSectionId,
  initialPath,
  initialLabel,
  initialIconName,
  onAdd,
}: AddToSidebarModalProps) {
  const contactCategories = useContactCategories();

  const pageGroups: PageGroup[] = useMemo(() => {
    const allProcs = getStoredProcesses();

    const workflowOptions: PageOption[] = [
      { label: "All Processes", path: "/processes", iconName: "RefreshCw" },
      { label: "Workflow Designer", path: "/workflows", iconName: "Zap" },
      ...allProcs.map((p) => {
        const pType = (p.entityType || "client").toLowerCase();
        let path = `/deals?process=${encodeURIComponent(p.name)}`;
        if (pType === "insurance" || pType === "claim") {
          path = `/claims?process=${encodeURIComponent(p.name)}&processId=${encodeURIComponent(p.id)}`;
        } else if (pType === "appointment") {
          path = `/appointments?process=${encodeURIComponent(p.name)}&processId=${encodeURIComponent(p.id)}`;
        } else if (pType === "invoice") {
          path = `/invoices?process=${encodeURIComponent(p.name)}&processId=${encodeURIComponent(p.id)}`;
        }
        return {
          label: `Workflows > ${p.name}`,
          path,
          iconName: "RefreshCw",
        };
      }),
    ];

    const contactOptions: PageOption[] = [
      { label: "Contacts (All)", path: "/clients", iconName: "Users" },
      ...contactCategories.map((cat) => ({
        label: `Contacts > ${cat}`,
        path: `/clients?category=${encodeURIComponent(cat)}`,
        iconName: "Users",
      })),
    ];

    return [
      {
        group: "Contacts",
        options: contactOptions,
      },
      {
        group: "Workflows & Processes",
        options: workflowOptions,
      },
      {
        group: "Appointments",
        options: [
          { label: "Appointments", path: "/appointments", iconName: "Calendar" },
          { label: "Appointments > Calendar View", path: "/appointments?tab=calendar", iconName: "Calendar" },
          { label: "Appointments > List View", path: "/appointments?tab=list", iconName: "Calendar" },
          { label: "Appointments > Availability", path: "/appointments?tab=availability", iconName: "Calendar" },
        ],
      },
      {
        group: "Chats",
        options: [
          { label: "Chats > All Inbox", path: "/chats", iconName: "MessageCircle" },
          { label: "Chats > Website", path: "/chats?channel=website", iconName: "MessageCircle" },
          { label: "Chats > WhatsApp", path: "/chats?channel=whatsapp", iconName: "MessageCircle" },
          { label: "Chats > SMS", path: "/chats?channel=sms", iconName: "MessageCircle" },
          { label: "Chats > Email", path: "/chats?channel=email", iconName: "MessageCircle" },
          { label: "Chats > Companion", path: "/chats?channel=companion", iconName: "MessageCircle" },
        ],
      },
      {
        group: "Tasks",
        options: [
          { label: "Tasks", path: "/tasks", iconName: "CheckSquare" },
          { label: "Tasks > My Tasks", path: "/tasks?tab=my-tasks", iconName: "CheckSquare" },
          { label: "Tasks > Tasks by Me", path: "/tasks?tab=tasks-by-me", iconName: "CheckSquare" },
        ],
      },
      {
        group: "Workspace & Revenue",
        options: [
          { label: "Dashboard / Overview", path: "/", iconName: "BarChart3" },
          { label: "Calls", path: "/calls", iconName: "Phone" },
          { label: "AI Scribe", path: "/scribe", iconName: "Stethoscope" },
          { label: "Web Forms", path: "/webforms", iconName: "FileText" },
          { label: "Invoices", path: "/invoices", iconName: "Receipt" },
          { label: "Claims", path: "/claims", iconName: "ShieldCheck" },
          { label: "Products & Services", path: "/services", iconName: "Package" },
          { label: "Reports", path: "/reports", iconName: "BarChart3" },
          { label: "Knowledge Base", path: "/knowledge-base", iconName: "Database" },
          { label: "Automation", path: "/automation", iconName: "Zap" },
          { label: "Team Chats", path: "/team-chats", iconName: "MessageCircle" },
        ],
      },
      {
        group: "Support",
        options: [
          { label: "Support > Tickets", path: "/admin/support/tickets", iconName: "FileText" },
          { label: "Support > Chats", path: "/admin/support/chats", iconName: "MessageCircle" },
        ],
      },
      {
        group: "Settings",
        options: [
          { label: "Settings > Organization", path: "/settings/organization", iconName: "SlidersHorizontal" },
          { label: "Settings > Team", path: "/settings/team", iconName: "Users" },
          { label: "Settings > Billing", path: "/settings/billing", iconName: "Receipt" },
          { label: "Settings > AI Receptionist", path: "/settings/reception", iconName: "Stethoscope" },
          { label: "Settings > AI Voices / Models", path: "/settings/voices", iconName: "SlidersHorizontal" },
          { label: "Settings > Sections / Fields", path: "/settings/sections", iconName: "Database" },
          { label: "Settings > Integrations", path: "/settings/integrations", iconName: "Zap" },
          { label: "Settings > Audit Logs", path: "/settings/audit-logs", iconName: "FileText" },
          { label: "Settings > Notifications", path: "/settings/notifications", iconName: "Bookmark" },
          { label: "Settings > Roles & Permissions", path: "/settings/roles", iconName: "ShieldCheck" },
        ],
      },
    ];
  }, [contactCategories]);

  const [itemName, setItemName] = useState("");
  const [selectedPath, setSelectedPath] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState(
    defaultSectionId || sections[0]?.id || "workspace"
  );
  const [selectedIcon, setSelectedIcon] = useState("Bookmark");
  const [linkType, setLinkType] = useState<SidebarLinkType>("internal");
  const [externalUrl, setExternalUrl] = useState("");

  // Custom premium dropdown states
  const [isPageDropdownOpen, setIsPageDropdownOpen] = useState(false);
  const [pageSearchQuery, setPageSearchQuery] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [isSectionDropdownOpen, setIsSectionDropdownOpen] = useState(false);
  const pageDropdownRef = useRef<HTMLDivElement>(null);
  const sectionDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setItemName(initialLabel || "");
      setSelectedPath(initialPath || "");
      setSelectedSectionId(defaultSectionId || sections[0]?.id || "workspace");
      setSelectedIcon(initialIconName || "Bookmark");
      setLinkType("internal");
      setExternalUrl("");
      setIsPageDropdownOpen(false);
      setIsSectionDropdownOpen(false);
      setPageSearchQuery("");
      setExpandedGroup(null);
    }
  }, [isOpen, defaultSectionId, sections, initialPath, initialLabel, initialIconName]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (pageDropdownRef.current && !pageDropdownRef.current.contains(e.target as Node)) {
        setIsPageDropdownOpen(false);
      }
      if (sectionDropdownRef.current && !sectionDropdownRef.current.contains(e.target as Node)) {
        setIsSectionDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!isOpen) return null;


  const selectedPageOption = (() => {
    for (const grp of pageGroups) {
      const found = grp.options.find((o) => o.path === selectedPath);
      if (found) return found;
    }
    if (selectedPath) {
      return {
        label: itemName || selectedPath,
        path: selectedPath,
        iconName: selectedIcon || "Bookmark",
      };
    }
    return null;
  })();

  const selectedSectionObj =
    sections.find((s) => s.id === selectedSectionId) || sections[0];

  const filteredPageGroups = pageGroups
    .map((grp) => ({
      ...grp,
      options: grp.options.filter(
        (opt) =>
          !pageSearchQuery.trim() ||
          opt.label.toLowerCase().includes(pageSearchQuery.toLowerCase()) ||
          grp.group.toLowerCase().includes(pageSearchQuery.toLowerCase())
      ),
    }))
    .filter((grp) => grp.options.length > 0);

  const handleSelectPage = (opt: PageOption) => {
    setSelectedPath(opt.path);
    if (!itemName.trim()) {
      const cleanLabel = opt.label.includes(" > ")
        ? opt.label.split(" > ").pop() || opt.label
        : opt.label;
      setItemName(cleanLabel);
    }
    setSelectedIcon(opt.iconName);
    setIsPageDropdownOpen(false);
    setPageSearchQuery("");
  };

  const normalizedUrl = linkType === "external" ? normalizeExternalUrl(externalUrl) : null;
  const canSubmit =
    Boolean(itemName.trim()) &&
    Boolean(selectedSectionId) &&
    (linkType === "external" ? Boolean(normalizedUrl) : Boolean(selectedPath));

  // Switching type clears the other type's value (the typed name is kept).
  const handleLinkTypeChange = (next: SidebarLinkType) => {
    if (next === linkType) return;
    setLinkType(next);
    setIsPageDropdownOpen(false);
    if (next === "external") {
      setSelectedPath("");
      setSelectedIcon("ExternalLink");
    } else {
      setExternalUrl("");
      setSelectedIcon("Bookmark");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const base = { id: `custom-${Date.now()}`, label: itemName.trim(), iconName: selectedIcon };
    onAdd(
      selectedSectionId,
      linkType === "external"
        ? { ...base, path: "", linkType, url: normalizedUrl!, openInNewTab: true }
        : { ...base, path: selectedPath, linkType }
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-emphasis/40 backdrop-blur-[2px] animate-in fade-in duration-150"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add to Sidebar"
        className="w-full max-w-[430px] max-h-[calc(100vh-32px)] overflow-y-auto bg-surface rounded-2xl shadow-2xl border border-line/80 animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center shrink-0">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-fg leading-tight">
                Add to Sidebar
              </h2>
              <p className="text-xs text-fg-muted mt-0.5">
                Choose a section and name
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-tertiary hover:bg-surface-muted transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 pt-2 space-y-4">
          {/* Item Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">
              Item Name
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Enter item name"
              className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-sm text-fg placeholder:text-fg-subtle focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition-all"
              required
            />
          </div>

          <LinkTypeSelect value={linkType} onChange={handleLinkTypeChange} />

          {linkType === "external" && <ExternalUrlField value={externalUrl} onChange={setExternalUrl} />}

          {/* Premium Custom Page & Tab Dropdown (internal pages only) */}
          {linkType === "internal" && (
          <div className="space-y-1.5 relative" ref={pageDropdownRef}>
            <label className="block text-xs font-semibold text-fg-secondary">
              Page / Tab
            </label>
            <button
              type="button"
              onClick={() => {
                setIsPageDropdownOpen((v) => !v);
                setIsSectionDropdownOpen(false);
              }}
              className={`w-full h-11 px-3.5 rounded-xl border bg-surface text-sm text-left flex items-center justify-between transition-all cursor-pointer ${
                isPageDropdownOpen
                  ? "border-brand ring-2 ring-brand/15"
                  : "border-line hover:border-line-strong"
              }`}
            >
              <span className={selectedPageOption ? "text-fg font-medium truncate" : "text-fg-subtle truncate"}>
                {selectedPageOption ? selectedPageOption.label : "Select a page or tab..."}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${
                  isPageDropdownOpen ? "rotate-180 text-brand-fg" : ""
                }`}
              />
            </button>

            {isPageDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface rounded-2xl border border-line shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="p-2 border-b border-line-subtle bg-surface-subtle/70 flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-fg-subtle shrink-0 ml-1" />
                  <input
                    type="text"
                    value={pageSearchQuery}
                    onChange={(e) => setPageSearchQuery(e.target.value)}
                    placeholder="Search pages, categories, tabs..."
                    autoFocus
                    className="w-full text-xs bg-transparent border-none outline-none text-fg-soft placeholder:text-fg-subtle py-1"
                  />
                  {pageSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setPageSearchQuery("")}
                      className="text-fg-subtle hover:text-fg-tertiary p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto p-1.5 space-y-1 scrollbar-thin-clean">
                  {filteredPageGroups.length === 0 ? (
                    <div className="py-6 text-center text-xs text-fg-subtle">
                      No matching pages or tabs found.
                    </div>
                  ) : (
                    filteredPageGroups.map((grp) => {
                      const isGroupOpen = Boolean(pageSearchQuery.trim()) || expandedGroup === grp.group;
                      return (
                        <div key={grp.group} className="rounded-xl border border-line-subtle overflow-hidden bg-surface">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGroup((prev) => (prev === grp.group ? null : grp.group))
                            }
                            className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                              isGroupOpen
                                ? "bg-surface-subtle text-fg"
                                : "hover:bg-surface-subtle/70 text-fg-secondary"
                            }`}
                          >
                            <span className="text-xs font-semibold flex items-center gap-2">
                              <span>{grp.group}</span>
                              <span className="text-[10px] font-medium text-fg-subtle">
                                ({grp.options.length})
                              </span>
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-fg-subtle transition-transform ${
                                isGroupOpen ? "rotate-180 text-brand-fg" : ""
                              }`}
                            />
                          </button>

                          {isGroupOpen && (
                            <div className="p-1 pt-0.5 space-y-0.5 border-t border-line-subtle bg-surface-subtle/30">
                              {grp.options.map((opt) => {
                                const isSelected = selectedPath === opt.path;
                                const IconMeta =
                                  SIDEBAR_ICON_CHOICES.find((c) => c.name === opt.iconName) ||
                                  SIDEBAR_ICON_CHOICES[14];
                                const OptIcon = IconMeta.Icon;
                                return (
                                  <button
                                    key={`${grp.group}-${opt.path}`}
                                    type="button"
                                    onClick={() => handleSelectPage(opt)}
                                    className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                      isSelected
                                        ? "bg-primary-50 text-brand-fg font-semibold"
                                        : "text-fg-secondary hover:bg-surface font-medium"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                          isSelected
                                            ? "bg-brand text-fg-on-emphasis"
                                            : "bg-surface-muted text-fg-muted"
                                        }`}
                                      >
                                        <OptIcon className="w-3.5 h-3.5" />
                                      </span>
                                      <span className="truncate">{opt.label}</span>
                                    </span>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
          )}

          {/* Premium Custom Section Dropdown */}
          <div className="space-y-1.5 relative" ref={sectionDropdownRef}>
            <label className="block text-xs font-semibold text-fg-secondary">
              Section
            </label>
            <button
              type="button"
              onClick={() => {
                setIsSectionDropdownOpen((v) => !v);
                setIsPageDropdownOpen(false);
              }}
              className={`w-full h-11 px-3.5 rounded-xl border bg-surface text-sm font-medium text-left flex items-center justify-between transition-all cursor-pointer ${
                isSectionDropdownOpen
                  ? "border-brand ring-2 ring-brand/15"
                  : "border-line hover:border-line-strong"
              }`}
            >
              <span className="text-fg truncate">
                {selectedSectionObj?.title || "WORKSPACE"}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${
                  isSectionDropdownOpen ? "rotate-180 text-brand-fg" : ""
                }`}
              />
            </button>

            {isSectionDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface rounded-2xl border border-line shadow-2xl z-50 p-1.5 max-h-48 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
                {sections.map((sec) => {
                  const isSelected = sec.id === selectedSectionId;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setSelectedSectionId(sec.id);
                        setIsSectionDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-primary-50 text-brand-fg font-bold"
                          : "text-fg-secondary hover:bg-surface-subtle font-medium"
                      }`}
                    >
                      <span className="truncate">{sec.title}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <IconDropdown icons={SIDEBAR_ICON_CHOICES} value={selectedIcon} onChange={setSelectedIcon} />

          {/* Footer */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-brand hover:bg-primary-800-alt disabled:opacity-45 text-fg-on-emphasis text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Add to Sidebar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
