import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Pencil,
  Plus,
  Search,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import {
  LayoutAudienceMode,
  LayoutEntity,
  OrgLayoutTemplate,
  deleteOrgLayoutTemplate,
  isOrgAdminRole,
  saveOrgLayoutTemplate,
  saveUserLayoutPreference,
  useOrgLayouts,
} from "../../../lib/layoutTemplatesStore";

export interface ChooseLayoutControlProps<T = any> {
  entity: LayoutEntity;
  currentPayload: T;
  onApplyPayload: (payload: T) => void;
  /** Optional default/Standard payload to restore when selecting "Standard Layout" */
  onResetToStandard?: () => void;
  /** Optional alignment of upward dropdown */
  align?: "left" | "right";
  /** Compact variant for narrow containers like Sidebar */
  compact?: boolean;
}

export default function ChooseLayoutControl<T = any>({
  entity,
  currentPayload,
  onApplyPayload,
  onResetToStandard,
  align = "right",
  compact = false,
}: ChooseLayoutControlProps<T>) {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const orgId = activeOrganization?.id || "org-default";
  const userId = String(user?.id || user?.email || "admin-1");
  const userName = user?.name || "User";
  const userDept = (user as any)?.department || "";
  const isAdmin = isOrgAdminRole(user?.role);

  const { layouts, userPref } = useOrgLayouts<T>(entity, orgId, userId, userDept, isAdmin);

  const [isOpen, setIsOpen] = useState(false);

  // Step 1: In-place layout editing mode inside the same drawer / sidebar
  const [isEditingLayout, setIsEditingLayout] = useState(false);
  const [editingLayoutId, setEditingLayoutId] = useState<string | null>(null);
  const [snapshotBeforeEdit, setSnapshotBeforeEdit] = useState<T | null>(null);

  // Step 2: Save & Assign popup (opened when clicking "Save Layout")
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [layoutName, setLayoutName] = useState("");
  const [audienceMode, setAudienceMode] = useState<LayoutAudienceMode>("all");
  const [isSaveForDropdownOpen, setIsSaveForDropdownOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [isAudiencePickerOpen, setIsAudiencePickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<"users" | "departments">("users");
  const [pickerSearch, setPickerSearch] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const portalMenuRef = useRef<HTMLDivElement>(null);
  const [menuCoords, setMenuCoords] = useState<{
    bottom: number;
    left?: number;
    right?: number;
  } | null>(null);

  const teamMembers = useMemo(() => getStoredTeamMembers(), [isSaveModalOpen]);
  const departments = useMemo(() => getStoredDepartments(), [isSaveModalOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const updatePosition = () => {
      const rect = triggerBtnRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (align === "left") {
        setMenuCoords({
          bottom: window.innerHeight - rect.top + 8,
          left: Math.max(8, rect.left),
        });
      } else {
        setMenuCoords({
          bottom: window.innerHeight - rect.top + 8,
          right: Math.max(8, window.innerWidth - rect.right),
        });
      }
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, align]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inPortal = portalMenuRef.current?.contains(target);
      if (!inTrigger && !inPortal) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const startCreatingOrEditingLayout = (existing?: OrgLayoutTemplate<T>) => {
    setIsOpen(false);
    setSnapshotBeforeEdit(JSON.parse(JSON.stringify(currentPayload)));
    if (existing) {
      setEditingLayoutId(existing.id);
      setLayoutName(existing.name);
      setAudienceMode(existing.audienceMode);
      setSelectedUserIds(existing.userIds || []);
      setSelectedDepartments(existing.departmentNames || []);
      onApplyPayload(JSON.parse(JSON.stringify(existing.payload)));
    } else {
      setEditingLayoutId(null);
      setLayoutName("");
      setAudienceMode("all");
      setSelectedUserIds([]);
      setSelectedDepartments([]);
    }
    setIsEditingLayout(true);
    toast.info("Edit sections & fields, then click Save Layout when ready");
  };

  const handleCancelLayoutEdit = () => {
    if (snapshotBeforeEdit !== null) {
      onApplyPayload(snapshotBeforeEdit);
    }
    setIsEditingLayout(false);
    setEditingLayoutId(null);
    setSnapshotBeforeEdit(null);
  };

  const handleOpenSavePopup = () => {
    setPickerSearch("");
    setPickerTab("users");
    setIsAudiencePickerOpen(false);
    setIsSaveForDropdownOpen(false);
    setIsSaveModalOpen(true);
  };

  const handleSaveAdminLayout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!layoutName.trim()) {
      toast.error("Please enter a layout name");
      return;
    }
    if (
      audienceMode === "specific" &&
      selectedUserIds.length === 0 &&
      selectedDepartments.length === 0
    ) {
      toast.error("Select at least one user or department");
      return;
    }

    const template: OrgLayoutTemplate<T> = {
      id: editingLayoutId || `layout-${entity}-${Date.now()}`,
      entity,
      orgId,
      name: layoutName.trim(),
      audienceMode,
      userIds: audienceMode === "specific" ? selectedUserIds : [],
      departmentNames: audienceMode === "specific" ? selectedDepartments : [],
      createdByUserId: userId,
      createdByName: userName,
      payload: JSON.parse(JSON.stringify(currentPayload)),
      updatedAt: new Date().toISOString(),
    };

    saveOrgLayoutTemplate(template);
    saveUserLayoutPreference(entity, orgId, userId, {
      selectedLayoutId: template.id,
      updatedAt: new Date().toISOString(),
    });
    setIsSaveModalOpen(false);
    setIsEditingLayout(false);
    setEditingLayoutId(null);
    setSnapshotBeforeEdit(null);
    toast.success(`Saved layout "${template.name}"`);
  };

  const handleSelectAdminLayout = (layout: OrgLayoutTemplate<T>) => {
    onApplyPayload(JSON.parse(JSON.stringify(layout.payload)));
    saveUserLayoutPreference(entity, orgId, userId, {
      selectedLayoutId: layout.id,
      updatedAt: new Date().toISOString(),
    });
    setIsOpen(false);
    toast.success(`Applied "${layout.name}"`);
  };

  const handleSavePersonalLayout = () => {
    saveUserLayoutPreference(entity, orgId, userId, {
      personalPayload: JSON.parse(JSON.stringify(currentPayload)),
      updatedAt: new Date().toISOString(),
    });
    setIsOpen(false);
    toast.success("Saved layout for yourself");
  };

  const handleApplyPersonalLayout = () => {
    if (!userPref?.personalPayload) return;
    onApplyPayload(JSON.parse(JSON.stringify(userPref.personalPayload)));
    setIsOpen(false);
    toast.success("Applied your personal layout");
  };

  const getAudienceLabel = (l: OrgLayoutTemplate) => {
    if (l.audienceMode === "me") return "Saved for Me";
    if (l.audienceMode === "all") return "Organization (All Users)";
    const parts: string[] = [];
    if (l.userIds.length > 0) parts.push(`${l.userIds.length} user${l.userIds.length > 1 ? "s" : ""}`);
    if (l.departmentNames.length > 0) parts.push(`${l.departmentNames.length} dept${l.departmentNames.length > 1 ? "s" : ""}`);
    return parts.join(" · ") || "Selected Users";
  };

  const filteredMembers = teamMembers.filter((m) => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      (m.role || "").toLowerCase().includes(q) ||
      (m.department || "").toLowerCase().includes(q)
    );
  });

  const filteredDepartments = departments.filter((d) => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return d.name.toLowerCase().includes(q);
  });

  const activeLayoutName = useMemo(() => {
    if (userPref?.personalPayload) return "My Saved Layout";
    if (userPref?.selectedLayoutId === "__standard__") return "Standard Layout";
    if (userPref?.selectedLayoutId) {
      const found = layouts.find((l) => l.id === userPref.selectedLayoutId);
      if (found) return found.name;
    }
    const autoMatched =
      layouts.find((l) => l.audienceMode === "specific") ||
      layouts.find((l) => l.audienceMode === "all") ||
      layouts.find((l) => l.audienceMode === "me" && l.createdByUserId === userId);
    return autoMatched?.name || "Standard Layout";
  }, [layouts, userPref, userId]);

  const isStandardActive =
    userPref?.selectedLayoutId === "__standard__" ||
    (!userPref?.personalPayload &&
      (!userPref?.selectedLayoutId || !layouts.some((l) => l.id === userPref.selectedLayoutId)) &&
      activeLayoutName === "Standard Layout");

  const handleSelectStandard = () => {
    saveUserLayoutPreference(entity, orgId, userId, {
      selectedLayoutId: "__standard__",
      personalPayload: undefined,
      updatedAt: new Date().toISOString(),
    });
    onResetToStandard?.();
    setIsOpen(false);
    toast.success('Switched to "Standard Layout"');
  };

  return (
    <div className="relative inline-flex items-center gap-2" ref={containerRef}>
      {isEditingLayout ? (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCancelLayoutEdit}
            className="text-xs font-medium text-fg-muted hover:text-fg-soft px-2 py-1 rounded-lg hover:bg-surface-muted transition-colors cursor-pointer focus:outline-none"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleOpenSavePopup}
            className="text-xs font-semibold text-fg-on-emphasis bg-brand hover:bg-primary-800-alt px-3 py-1 rounded-lg shadow-2xs transition-colors flex items-center gap-1 cursor-pointer focus:outline-none"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Layout</span>
          </button>
        </div>
      ) : (
        <button
          ref={triggerBtnRef}
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className={
            compact
              ? "py-1.5 px-2.5 text-[11px] font-semibold text-fg-tertiary hover:text-brand-fg hover:underline transition-colors flex items-center justify-center gap-1 cursor-pointer w-full bg-transparent focus:outline-none"
              : "text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 transition-colors cursor-pointer bg-transparent p-0 focus:outline-none"
          }
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <span>{activeLayoutName}</span>
          <ChevronUp className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>
      )}

      {/* Clean Upward Popup Dropdown (Portaled to body so it is never clipped) */}
      {isOpen &&
        menuCoords &&
        createPortal(
          <div
            ref={portalMenuRef}
            style={{
              position: "fixed",
              bottom: menuCoords.bottom,
              left: menuCoords.left,
              right: menuCoords.right,
              zIndex: 9999,
            }}
            className="w-64 bg-surface rounded-2xl border border-line/90 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-150"
          >
          <div className="px-3.5 py-2.5 border-b border-line-subtle">
            <span className="text-xs font-semibold text-fg-secondary">
              Choose Layouts
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5 scrollbar-thin-clean">
            {/* Default Product Admin / Standard Layout */}
            <button
              type="button"
              onClick={handleSelectStandard}
              className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer focus:outline-none ${
                isStandardActive
                  ? "bg-surface-muted text-fg font-semibold"
                  : "hover:bg-surface-subtle text-fg-secondary font-medium"
              }`}
            >
              <span className="truncate">Standard Layout</span>
              {isStandardActive && <Check className="w-3.5 h-3.5 text-fg-secondary shrink-0" />}
            </button>

            {/* User's own saved override */}
            {userPref?.personalPayload && (
              <button
                type="button"
                onClick={handleApplyPersonalLayout}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 bg-surface-muted text-fg font-semibold transition-colors cursor-pointer focus:outline-none"
              >
                <span className="truncate">My Saved Layout</span>
                <Check className="w-3.5 h-3.5 text-fg-secondary shrink-0" />
              </button>
            )}

            {layouts.map((layout) => {
              const isActive =
                !userPref?.personalPayload && userPref?.selectedLayoutId === layout.id;
              return (
                <div
                  key={layout.id}
                  className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl transition-colors ${
                    isActive
                      ? "bg-surface-muted text-fg font-semibold"
                      : "hover:bg-surface-subtle text-fg-secondary font-medium"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectAdminLayout(layout)}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 cursor-pointer focus:outline-none"
                  >
                    <span className="text-xs truncate">{layout.name}</span>
                    {isActive && <Check className="w-3.5 h-3.5 text-fg-secondary shrink-0" />}
                  </button>

                  {isAdmin && (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startCreatingOrEditingLayout(layout);
                        }}
                        className="p-1 rounded-md text-fg-subtle hover:text-fg-secondary hover:bg-surface cursor-pointer"
                        title="Edit layout"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteOrgLayoutTemplate(layout.id);
                          toast.success(`Deleted "${layout.name}"`);
                        }}
                        className="p-1 rounded-md text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-surface cursor-pointer"
                        title="Delete layout"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-1.5 border-t border-line-subtle">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => startCreatingOrEditingLayout()}
                className="w-full py-2 px-2.5 rounded-xl text-fg-secondary hover:bg-surface-muted text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer focus:outline-none"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Layout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSavePersonalLayout}
                className="w-full py-2 px-2.5 rounded-xl text-fg-secondary hover:bg-surface-muted text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer focus:outline-none"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Current for Myself</span>
              </button>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Step 2: Save & Assign Layout Modal (Opened on "Save Layout") */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-emphasis/45 backdrop-blur-[2px] animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-surface rounded-3xl shadow-2xl border border-line overflow-visible animate-in zoom-in-95 duration-150">
            <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-3 border-b border-line-subtle">
              <div>
                <h3 className="text-base font-bold text-fg">
                  {editingLayoutId ? "Save Layout Changes" : "Save New Layout"}
                </h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  Name this layout and choose who it applies to.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-tertiary hover:bg-surface-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdminLayout} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-fg-secondary">
                  Layout Name <span className="text-accent-rose-fg-500">*</span>
                </label>
                <input
                  type="text"
                  value={layoutName}
                  onChange={(e) => setLayoutName(e.target.value)}
                  placeholder="e.g. Clinical Intake View"
                  autoFocus
                  className="w-full h-10 px-3.5 rounded-xl border border-line text-sm focus:outline-none focus:border-brand"
                  required
                />
              </div>

              <div className="space-y-1.5 relative">
                <label className="block text-xs font-semibold text-fg-secondary">
                  Save For
                </label>
                {(() => {
                  const SAVE_FOR_OPTIONS = [
                    { id: "me" as const, label: "Only for Me", desc: "Visible only to you", Icon: User },
                    { id: "all" as const, label: "Organization", desc: "Applies to all users", Icon: Globe },
                    { id: "specific" as const, label: "Choose Users", desc: "Select specific users or departments", Icon: Users },
                  ];
                  const activeOpt = SAVE_FOR_OPTIONS.find((o) => o.id === audienceMode) || SAVE_FOR_OPTIONS[1];
                  const ActiveIcon = activeOpt.Icon;
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsSaveForDropdownOpen((v) => !v)}
                        className={`w-full h-10 px-3.5 rounded-xl border bg-surface text-xs font-semibold text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSaveForDropdownOpen
                            ? "border-brand ring-2 ring-brand/15"
                            : "border-line hover:border-line-strong"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-fg-soft">
                          <ActiveIcon className="w-4 h-4 text-fg-muted" />
                          <span>{activeOpt.label}</span>
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-fg-subtle transition-transform ${
                            isSaveForDropdownOpen ? "rotate-180 text-brand-fg" : ""
                          }`}
                        />
                      </button>

                      {isSaveForDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface rounded-2xl border border-line shadow-2xl z-50 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                          {SAVE_FOR_OPTIONS.map(({ id, label, desc, Icon }) => {
                            const selected = audienceMode === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  setAudienceMode(id);
                                  setIsSaveForDropdownOpen(false);
                                  if (id === "specific") setIsAudiencePickerOpen(true);
                                }}
                                className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  selected
                                    ? "bg-surface-muted text-fg"
                                    : "hover:bg-surface-subtle text-fg-secondary"
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                      selected
                                        ? "bg-emphasis text-fg-on-emphasis"
                                        : "bg-surface-muted text-fg-muted"
                                    }`}
                                  >
                                    <Icon className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-xs font-semibold truncate">
                                      {label}
                                    </span>
                                    <span className="block text-[10px] text-fg-subtle truncate">
                                      {desc}
                                    </span>
                                  </span>
                                </span>
                                {selected && <Check className="w-3.5 h-3.5 text-fg-secondary shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {audienceMode === "specific" && (
                <div className="space-y-1.5 relative">
                  <label className="block text-xs font-semibold text-fg-secondary">
                    Select Users &amp; Departments
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAudiencePickerOpen((v) => !v)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-line bg-surface text-xs text-left flex items-center justify-between gap-2 cursor-pointer hover:border-line-strong"
                  >
                    <span className="truncate text-fg-secondary font-medium">
                      {selectedUserIds.length === 0 && selectedDepartments.length === 0
                        ? "Choose users or departments..."
                        : `${selectedUserIds.length} user(s), ${selectedDepartments.length} department(s) selected`}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${
                        isAudiencePickerOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isAudiencePickerOpen && (
                    <div className="rounded-2xl border border-line overflow-hidden bg-surface shadow-lg">
                      <div className="p-2 border-b border-line-subtle flex items-center justify-between gap-2">
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-surface-muted">
                          <button
                            type="button"
                            onClick={() => setPickerTab("users")}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                              pickerTab === "users"
                                ? "bg-surface text-fg shadow-2xs"
                                : "text-fg-muted"
                            }`}
                          >
                            <User className="w-3 h-3" />
                            Users ({selectedUserIds.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setPickerTab("departments")}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                              pickerTab === "departments"
                                ? "bg-surface text-fg shadow-2xs"
                                : "text-fg-muted"
                            }`}
                          >
                            <Building2 className="w-3 h-3" />
                            Departments ({selectedDepartments.length})
                          </button>
                        </div>
                      </div>

                      <div className="p-2 border-b border-line-subtle flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-fg-subtle shrink-0 ml-1" />
                        <input
                          type="text"
                          value={pickerSearch}
                          onChange={(e) => setPickerSearch(e.target.value)}
                          placeholder={
                            pickerTab === "users" ? "Search users..." : "Search departments..."
                          }
                          className="w-full text-xs bg-transparent outline-none text-fg-soft"
                        />
                      </div>

                      <div className="max-h-40 overflow-y-auto p-1.5 space-y-0.5">
                        {pickerTab === "users" ? (
                          filteredMembers.map((m) => {
                            const mid = String(m.id);
                            const checked = selectedUserIds.includes(mid);
                            return (
                              <button
                                key={mid}
                                type="button"
                                onClick={() =>
                                  setSelectedUserIds((prev) =>
                                    prev.includes(mid)
                                      ? prev.filter((id) => id !== mid)
                                      : [...prev, mid]
                                  )
                                }
                                className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                  checked
                                    ? "bg-primary-50 text-brand-fg font-semibold"
                                    : "hover:bg-surface-subtle text-fg-secondary"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate">{m.name}</p>
                                  <p className="text-[10px] text-fg-subtle truncate font-normal">
                                    {m.role || m.department || m.email}
                                  </p>
                                </div>
                                {checked && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                              </button>
                            );
                          })
                        ) : (
                          filteredDepartments.map((d) => {
                            const checked = selectedDepartments.includes(d.name);
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() =>
                                  setSelectedDepartments((prev) =>
                                    prev.includes(d.name)
                                      ? prev.filter((name) => name !== d.name)
                                      : [...prev, d.name]
                                  )
                                }
                                className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                  checked
                                    ? "bg-primary-50 text-brand-fg font-semibold"
                                    : "hover:bg-surface-subtle text-fg-secondary"
                                }`}
                              >
                                <span className="truncate">{d.name}</span>
                                {checked && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
                >
                  Save Layout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
