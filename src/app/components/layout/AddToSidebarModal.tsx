import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Bookmark,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  Database,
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

export interface AddToSidebarModalProps {
  isOpen: boolean;
  onClose: () => void;
  sections: NavSectionConfig[];
  defaultSectionId?: string;
  onAdd: (
    sectionId: string,
    item: { id: string; label: string; iconName: string; path: string }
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
          { label: "Call Logs", path: "/calls", iconName: "Phone" },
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

  // Custom premium dropdown states
  const [isPageDropdownOpen, setIsPageDropdownOpen] = useState(false);
  const [pageSearchQuery, setPageSearchQuery] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [isSectionDropdownOpen, setIsSectionDropdownOpen] = useState(false);
  const pageDropdownRef = useRef<HTMLDivElement>(null);
  const sectionDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setItemName("");
      setSelectedPath("");
      setSelectedSectionId(defaultSectionId || sections[0]?.id || "workspace");
      setSelectedIcon("Bookmark");
      setIsPageDropdownOpen(false);
      setIsSectionDropdownOpen(false);
      setPageSearchQuery("");
      setExpandedGroup(null);
    }
  }, [isOpen, defaultSectionId, sections]);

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

  const selectedIconMeta =
    SIDEBAR_ICON_CHOICES.find((c) => c.name === selectedIcon) || SIDEBAR_ICON_CHOICES[14];

  const selectedPageOption = (() => {
    for (const grp of pageGroups) {
      const found = grp.options.find((o) => o.path === selectedPath);
      if (found) return found;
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !selectedPath) return;
    onAdd(selectedSectionId, {
      id: `custom-${Date.now()}`,
      label: itemName.trim(),
      iconName: selectedIcon,
      path: selectedPath,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px] animate-in fade-in duration-150">
      <div className="w-full max-w-[430px] bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-visible animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1456f0] flex items-center justify-center shrink-0">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                Add to Sidebar
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose a section and name
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 pt-2 space-y-4">
          {/* Item Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Item Name
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Enter item name"
              className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1456f0] focus:ring-2 focus:ring-[#1456f0]/15 transition-all"
              required
            />
          </div>

          {/* Premium Custom Page & Tab Dropdown */}
          <div className="space-y-1.5 relative" ref={pageDropdownRef}>
            <label className="block text-xs font-semibold text-slate-700">
              Page / Tab
            </label>
            <button
              type="button"
              onClick={() => {
                setIsPageDropdownOpen((v) => !v);
                setIsSectionDropdownOpen(false);
              }}
              className={`w-full h-10 px-3.5 rounded-xl border bg-white text-sm text-left flex items-center justify-between transition-all cursor-pointer ${
                isPageDropdownOpen
                  ? "border-[#1456f0] ring-2 ring-[#1456f0]/15"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className={selectedPageOption ? "text-slate-900 font-medium truncate" : "text-slate-400 truncate"}>
                {selectedPageOption ? selectedPageOption.label : "Select a page or tab..."}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                  isPageDropdownOpen ? "rotate-180 text-[#1456f0]" : ""
                }`}
              />
            </button>

            {isPageDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="p-2 border-b border-slate-100 bg-slate-50/70 flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                  <input
                    type="text"
                    value={pageSearchQuery}
                    onChange={(e) => setPageSearchQuery(e.target.value)}
                    placeholder="Search pages, categories, tabs..."
                    autoFocus
                    className="w-full text-xs bg-transparent border-none outline-none text-slate-800 placeholder:text-slate-400 py-1"
                  />
                  {pageSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setPageSearchQuery("")}
                      className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto p-1.5 space-y-1 scrollbar-thin-clean">
                  {filteredPageGroups.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No matching pages or tabs found.
                    </div>
                  ) : (
                    filteredPageGroups.map((grp) => {
                      const isGroupOpen = Boolean(pageSearchQuery.trim()) || expandedGroup === grp.group;
                      return (
                        <div key={grp.group} className="rounded-xl border border-slate-100 overflow-hidden bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGroup((prev) => (prev === grp.group ? null : grp.group))
                            }
                            className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                              isGroupOpen
                                ? "bg-slate-50 text-slate-900"
                                : "hover:bg-slate-50/70 text-slate-700"
                            }`}
                          >
                            <span className="text-xs font-semibold flex items-center gap-2">
                              <span>{grp.group}</span>
                              <span className="text-[10px] font-medium text-slate-400">
                                ({grp.options.length})
                              </span>
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                                isGroupOpen ? "rotate-180 text-[#1456f0]" : ""
                              }`}
                            />
                          </button>

                          {isGroupOpen && (
                            <div className="p-1 pt-0.5 space-y-0.5 border-t border-slate-100 bg-slate-50/30">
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
                                        ? "bg-blue-50 text-[#1456f0] font-semibold"
                                        : "text-slate-700 hover:bg-white font-medium"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                          isSelected
                                            ? "bg-[#1456f0] text-white"
                                            : "bg-slate-100 text-slate-500"
                                        }`}
                                      >
                                        <OptIcon className="w-3.5 h-3.5" />
                                      </span>
                                      <span className="truncate">{opt.label}</span>
                                    </span>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-[#1456f0] shrink-0" />}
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

          {/* Premium Custom Section Dropdown */}
          <div className="space-y-1.5 relative" ref={sectionDropdownRef}>
            <label className="block text-xs font-semibold text-slate-700">
              Section
            </label>
            <button
              type="button"
              onClick={() => {
                setIsSectionDropdownOpen((v) => !v);
                setIsPageDropdownOpen(false);
              }}
              className={`w-full h-10 px-3.5 rounded-xl border bg-white text-sm font-medium text-left flex items-center justify-between transition-all cursor-pointer ${
                isSectionDropdownOpen
                  ? "border-[#1456f0] ring-2 ring-[#1456f0]/15"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="text-slate-900 truncate">
                {selectedSectionObj?.title || "WORKSPACE"}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                  isSectionDropdownOpen ? "rotate-180 text-[#1456f0]" : ""
                }`}
              />
            </button>

            {isSectionDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 p-1.5 max-h-48 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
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
                          ? "bg-blue-50 text-[#1456f0] font-bold"
                          : "text-slate-700 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      <span className="truncate">{sec.title}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#1456f0] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Icon Grid */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Icon
              </label>
              <span className="text-xs font-medium text-slate-400">
                {selectedIconMeta.label}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/40 grid grid-cols-6 gap-2.5">
              {SIDEBAR_ICON_CHOICES.map(({ name, label, Icon }) => {
                const isSelected = selectedIcon === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedIcon(name)}
                    title={label}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer mx-auto ${
                      isSelected
                        ? "bg-blue-50 text-[#1456f0] ring-2 ring-[#1456f0] shadow-xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!itemName.trim() || !selectedPath}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1456f0] hover:bg-[#1046c8] disabled:opacity-45 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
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
