import React, { useMemo, useRef, useState, useEffect } from "react";
import { Check, ChevronDown, Users, X } from "lucide-react";
import { getStoredClients } from "../../../lib/clientsStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { DEFAULT_ROLES } from "../settings/RolesPermissionsDrawer";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import type { ResourceAudience, ResourceAudienceMode } from "../../../lib/resourcesStore";
import { TaskAssigneePicker, type AssigneePickerMode } from "../tasks/TaskAssigneePicker";

const MODE_OPTIONS: Array<{ mode: ResourceAudienceMode; label: string }> = [
  { mode: "team", label: "Team Members" },
  { mode: "clients", label: "Clients" },
  { mode: "both", label: "Both" },
];

const CONTACT_CATEGORIES = ["Client", "Lead", "Supplier", "Vendor"];

/**
 * Audience picker matching the Task Assignee UI:
 * - Header with "Audience" on the left and mode dropdown ("Team Members" | "Clients" | "Both") on the right.
 * - Team Members: uses TaskAssigneePicker (Users | Department tabs, multi-select users & multi-select departments).
 * - Clients: multi-select Category dropdown + multi-select Contacts dropdown (filtered by selected categories).
 */
export default function AudiencePicker({
  value,
  onChange,
  isAdmin = false,
  scopingRules,
}: {
  value: ResourceAudience;
  onChange: (a: ResourceAudience) => void;
  isAdmin?: boolean;
  scopingRules?: ScopingRule[];
}) {
  const teamMembers = useMemo(() => (isAdmin ? [] : getStoredTeamMembers().filter((m) => m.status !== false)), [isAdmin]);
  const clients = useMemo(() => (isAdmin ? [] : getStoredClients()), [isAdmin]);

  const availableRoles = useMemo(() => {
    const map = new Map<string, { id: string; name: string; description?: string }>();
    DEFAULT_ROLES.forEach((r) => {
      map.set(r.name, { id: r.id, name: r.name, description: r.description });
    });
    try {
      const raw = localStorage.getItem("mantra_roles_v2");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((r: any) => {
            if (r?.name) map.set(r.name, { id: r.id || r.name, name: r.name, description: r.description });
          });
        }
      }
    } catch {
      // ignore
    }
    return Array.from(map.values());
  }, []);

  const [modeOpen, setModeOpen] = useState(false);
  const [teamPickerOpen, setTeamPickerOpen] = useState(false);
  const [teamPickerMode, setTeamPickerMode] = useState<AssigneePickerMode>("user");
  const [roleQuery, setRoleQuery] = useState("");
  const [catPickerOpen, setCatPickerOpen] = useState(false);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [clientQuery, setClientQuery] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setModeOpen(false);
        setTeamPickerOpen(false);
        setCatPickerOpen(false);
        setClientPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const showTeam = value.mode === "team" || value.mode === "both";
  const showClients = value.mode === "clients" || value.mode === "both";
  const currentModeLabel = MODE_OPTIONS.find((m) => m.mode === value.mode)?.label || "Team Members";

  const selectedUserIds = value.teamUserIds || [];
  const selectedDepartments = value.teamDepartments || [];
  const selectedRoles = value.teamRoles || [];
  const selectedCategories = value.clientCategories || [];
  const selectedClientIds = value.clientIds || [];

  const filteredRoles = useMemo(() => {
    const q = roleQuery.trim().toLowerCase();
    if (!q) return availableRoles;
    return availableRoles.filter((r) => r.name.toLowerCase().includes(q));
  }, [availableRoles, roleQuery]);

  const toggleRole = (roleName: string) => {
    const next = selectedRoles.includes(roleName)
      ? selectedRoles.filter((r) => r !== roleName)
      : [...selectedRoles, roleName];
    onChange({ ...value, teamRoles: next, teamUserIds: undefined, teamDepartments: undefined });
  };

  const availableCategories = useMemo(() => {
    const set = new Set<string>(CONTACT_CATEGORIES);
    clients.forEach((c: any) => {
      const cat = c.contactType || c.contact_type;
      if (cat) set.add(cat);
    });
    return Array.from(set);
  }, [clients]);

  const categoryFilteredClients = useMemo(() => {
    if (selectedCategories.length === 0) return clients;
    const lowered = selectedCategories.map((c) => c.toLowerCase());
    return clients.filter((c: any) =>
      lowered.includes((c.contactType || c.contact_type || "Client").toLowerCase())
    );
  }, [clients, selectedCategories]);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (!q) return categoryFilteredClients;
    return categoryFilteredClients.filter(
      (c: any) => (c.name || "").toLowerCase().includes(q) || (c.email || "").toLowerCase().includes(q)
    );
  }, [categoryFilteredClients, clientQuery]);

  const toggleCategory = (cat: string) => {
    const next = selectedCategories.includes(cat)
      ? selectedCategories.filter((c) => c !== cat)
      : [...selectedCategories, cat];
    onChange({ ...value, clientCategories: next });
  };

  const toggleClient = (id: string) => {
    const next = selectedClientIds.includes(id)
      ? selectedClientIds.filter((x) => x !== id)
      : [...selectedClientIds, id];
    onChange({ ...value, clientIds: next });
  };

  return (
    <div ref={containerRef} className="border border-line rounded-xl bg-surface p-4 space-y-3" data-testid="audience-picker">
      {/* Header Row: "Audience" + Mode Dropdown */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-fg">Audience</span>
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setModeOpen((v) => !v);
              setTeamPickerOpen(false);
              setCatPickerOpen(false);
              setClientPickerOpen(false);
            }}
            className="h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg flex items-center gap-2 cursor-pointer"
          >
            <span>{currentModeLabel}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-fg-muted transition-transform ${modeOpen ? "rotate-180" : ""}`} />
          </button>

          {modeOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-44 bg-surface border border-line rounded-xl shadow-xl p-1 z-50">
              {MODE_OPTIONS.map((opt) => {
                const active = opt.mode === value.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => {
                      onChange({ ...value, mode: opt.mode });
                      setModeOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                      active ? "bg-primary-50 text-brand-fg font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Team Members Picker (Admin: All Users / Roles; Client: Users | Department) */}
      {showTeam && (
        <div className="space-y-2 relative">
          <label className="text-xs font-medium text-fg-secondary block">
            {isAdmin ? "Choose roles" : "Choose users"}
          </label>
          <button
            type="button"
            onClick={() => {
              setTeamPickerOpen((v) => !v);
              setCatPickerOpen(false);
              setClientPickerOpen(false);
              setModeOpen(false);
            }}
            className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface hover:border-line-strong text-xs text-fg flex items-center justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Users className="w-4 h-4 text-fg-muted shrink-0" />
              {isAdmin ? (
                <span className={selectedRoles.length > 0 ? "text-fg font-medium" : "text-fg-muted"}>
                  {selectedRoles.length > 0 ? selectedRoles.join(", ") : "All Users"}
                </span>
              ) : (
                <span className={selectedUserIds.length > 0 || selectedDepartments.length > 0 ? "text-fg font-medium" : "text-fg-muted"}>
                  {selectedDepartments.length > 0 && selectedUserIds.length > 0
                    ? `${selectedDepartments.length} dept, ${selectedUserIds.length} user${selectedUserIds.length === 1 ? "" : "s"}`
                    : selectedDepartments.length > 0
                    ? selectedDepartments.join(", ")
                    : selectedUserIds.length > 0
                    ? `${selectedUserIds.length} user${selectedUserIds.length === 1 ? "" : "s"} selected`
                    : "All Team Members"}
                </span>
              )}
            </span>
            <ChevronDown className={`w-4 h-4 text-fg-muted transition-transform ${teamPickerOpen ? "rotate-180" : ""}`} />
          </button>

          {teamPickerOpen && isAdmin && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-xl shadow-xl p-2 z-50 space-y-1.5">
              <input
                type="text"
                value={roleQuery}
                onChange={(e) => setRoleQuery(e.target.value)}
                placeholder="Search roles..."
                className="w-full h-8 px-2.5 rounded-lg border border-line text-xs text-fg bg-surface-subtle/50 focus:outline-none focus:border-primary"
              />
              {scopingRules && scopingRules.length > 0 && (
                <div className="px-2 py-1 text-[10px] font-medium text-fg-muted bg-surface-subtle rounded-md">
                  Roles for selected scope
                </div>
              )}
              <div className="max-h-48 overflow-y-auto space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onChange({ ...value, teamRoles: [], teamUserIds: undefined, teamDepartments: undefined });
                    setTeamPickerOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                    selectedRoles.length === 0
                      ? "bg-primary-50 text-brand-fg font-semibold"
                      : "text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  <span>All Users</span>
                  {selectedRoles.length === 0 && <Check className="w-3.5 h-3.5" />}
                </button>
                {filteredRoles.map((role) => {
                  const checked = selectedRoles.includes(role.name);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => toggleRole(role.name)}
                      className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                        checked
                          ? "bg-primary-50 text-brand-fg font-semibold"
                          : "text-fg-secondary hover:bg-surface-subtle"
                      }`}
                    >
                      <span>{role.name}</span>
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {teamPickerOpen && !isAdmin && (
            <div className="absolute left-0 top-full mt-1.5 z-50">
              <TaskAssigneePicker
                mode={teamPickerMode}
                onModeChange={setTeamPickerMode}
                teamMembers={teamMembers}
                multiSelectMembers
                selectedMemberIds={selectedUserIds}
                onToggleMember={(member) => {
                  const idStr = String(member.id);
                  const next = selectedUserIds.includes(idStr)
                    ? selectedUserIds.filter((id) => id !== idStr)
                    : [...selectedUserIds, idStr];
                  onChange({ ...value, teamUserIds: next });
                }}
                selectedDepartment={selectedDepartments[0] || ""}
                selectedDepartments={selectedDepartments}
                onSelectDepartment={(deptName) => {
                  const exists = selectedDepartments.includes(deptName);
                  const nextDepts = exists
                    ? selectedDepartments.filter((d) => d !== deptName)
                    : [...selectedDepartments, deptName];
                  onChange({ ...value, teamDepartments: nextDepts });
                }}
              />
            </div>
          )}

          {isAdmin && selectedRoles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedRoles.map((roleName) => (
                <button
                  key={`role-${roleName}`}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...value,
                      teamRoles: selectedRoles.filter((r) => r !== roleName),
                    })
                  }
                  className="h-7 px-2.5 rounded-full border border-primary-200 bg-primary-50/70 text-brand-fg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-primary-100/70"
                >
                  <span>{roleName}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {!isAdmin && (selectedDepartments.length > 0 || selectedUserIds.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedDepartments.map((dept) => (
                <button
                  key={`dept-${dept}`}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...value,
                      teamDepartments: selectedDepartments.filter((d) => d !== dept),
                    })
                  }
                  className="h-7 px-2.5 rounded-full border border-line-strong bg-surface-subtle text-fg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-surface-muted"
                >
                  <span>Dept: {dept}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
              {selectedUserIds.map((id) => {
                const m = teamMembers.find((x) => String(x.id) === id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        teamUserIds: selectedUserIds.filter((x) => x !== id),
                      })
                    }
                    className="h-7 px-2.5 rounded-full border border-primary-200 bg-primary-50/70 text-brand-fg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-primary-100/70"
                  >
                    <span>{m?.name || id}</span>
                    <X className="w-3 h-3" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Clients Picker (Multi-select Category + Multi-select Contacts) */}
      {showClients && (
        <div className="space-y-3">
          {/* Category Multi-Select */}
          <div className="space-y-1.5 relative">
            <label className="text-xs font-medium text-fg-secondary block">Category</label>
            <button
              type="button"
              onClick={() => {
                setCatPickerOpen((v) => !v);
                setClientPickerOpen(false);
                setTeamPickerOpen(false);
                setModeOpen(false);
              }}
              className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface hover:border-line-strong text-xs text-fg flex items-center justify-between cursor-pointer"
            >
              <span className={selectedCategories.length > 0 ? "text-fg font-medium truncate" : "text-fg-muted truncate"}>
                {selectedCategories.length > 0 ? selectedCategories.join(", ") : "All Categories"}
              </span>
              <ChevronDown className={`w-4 h-4 text-fg-muted transition-transform ${catPickerOpen ? "rotate-180" : ""}`} />
            </button>

            {catPickerOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-xl shadow-xl p-1.5 z-50 space-y-0.5">
                {availableCategories.map((cat) => {
                  const checked = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                        checked ? "bg-primary-50 text-brand-fg font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                      }`}
                    >
                      <span>{cat}</span>
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Contacts Multi-Select (client workspace only, not admin templates) */}
          {!isAdmin && (
          <div className="space-y-1.5 relative">
            <label className="text-xs font-medium text-fg-secondary block">Select contacts</label>
            <button
              type="button"
              onClick={() => {
                setClientPickerOpen((v) => !v);
                setCatPickerOpen(false);
                setTeamPickerOpen(false);
                setModeOpen(false);
              }}
              className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface hover:border-line-strong text-xs text-fg flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Users className="w-4 h-4 text-fg-muted shrink-0" />
                <span className={selectedClientIds.length > 0 ? "text-fg font-medium" : "text-fg-muted"}>
                  {selectedClientIds.length > 0
                    ? `${selectedClientIds.length} selected`
                    : selectedCategories.length > 0
                    ? `All ${selectedCategories.join(", ")} contacts (${categoryFilteredClients.length})`
                    : "All Contacts"}
                </span>
              </span>
              <ChevronDown className={`w-4 h-4 text-fg-muted transition-transform ${clientPickerOpen ? "rotate-180" : ""}`} />
            </button>

            {clientPickerOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-xl shadow-xl p-2 z-50 space-y-1.5">
                <input
                  type="text"
                  value={clientQuery}
                  onChange={(e) => setClientQuery(e.target.value)}
                  placeholder="Search contacts..."
                  autoFocus
                  className="w-full h-8 px-2.5 text-xs rounded-lg border border-line bg-surface-subtle text-fg outline-none focus:bg-surface focus:border-brand"
                />
                <div className="max-h-44 overflow-y-auto space-y-0.5">
                  {filteredClients.map((c: any) => {
                    const id = String(c.id);
                    const checked = selectedClientIds.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleClient(id)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                          checked ? "bg-primary-50 text-brand-fg font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate">
                          {c.name}{" "}
                          <span className="text-fg-muted font-normal">· {c.contactType || c.contact_type || "Client"}</span>
                        </span>
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedClientIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedClientIds.map((id) => {
                  const c: any = clients.find((x: any) => String(x.id) === id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleClient(id)}
                      className="h-7 px-2.5 rounded-full border border-primary-200 bg-primary-50/70 text-brand-fg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-primary-100/70"
                    >
                      <span>{c?.name || id}</span>
                      <X className="w-3 h-3" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  );
}
