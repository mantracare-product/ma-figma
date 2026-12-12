import React, { useState, useEffect } from "react";
import { Drawer } from "../ui/drawer";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import {
  Shield, Plus, AlertCircle, Users, Trash2, Search, ChevronDown, Check, X, UserCheck
} from "lucide-react";
import { toast } from "sonner";
import type { Role, ItemPermissions } from "../../../types/permissions";
import { createDefaultPermissions } from "../../pages/settings-constants";
import { getStoredDepartments } from "../../../lib/departmentStore";

// ── Team Member Type & Default Seed Store ─────────────────────────────────────
export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
}

const TEAM_MEMBERS_KEY = "ma_team_members";

const DEFAULT_TEAM_MEMBERS: TeamMember[] = [
  { id: "tm_1", name: "Admin User", email: "admin@mantra.care", role: "Admin", department: "Administration" },
];

export function getStoredTeamMembersList(): TeamMember[] {
  return DEFAULT_TEAM_MEMBERS;
}

export function saveStoredTeamMembersList(members: TeamMember[]) {
  try {
    localStorage.setItem(TEAM_MEMBERS_KEY, JSON.stringify(members));
  } catch {}
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface CreateRoleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  roles: Role[];
  onSaveRoles: (roles: Role[]) => void;
  /** Pre-populate for editing */
  editingRole?: Role | null;
  /** Map of role ID → number of assigned team members */
  assignedUserCounts?: Record<string, number>;
  zIndex?: number;
}

// ── Component ─────────────────────────────────────────────────────────────────
export function CreateRoleDrawer({
  isOpen,
  onClose,
  roles,
  onSaveRoles,
  editingRole = null,
  assignedUserCounts = {},
  zIndex = 10050,
}: CreateRoleDrawerProps) {
  // Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [department, setDepartment] = useState("");
  const [nameError, setNameError] = useState("");
  const [currentEditingRole, setCurrentEditingRole] = useState<Role | null>(null);

  // Team Members Assignment State
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [assignDropdownOpen, setAssignDropdownOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");

  useEffect(() => {
    if (isOpen) {
      setNameError("");
      setAssignDropdownOpen(false);
      setMemberSearch("");

      // Load live team members from store
      const members = getStoredTeamMembersList();
      setTeamMembers(members);

      if (editingRole) {
        setCurrentEditingRole(editingRole);
        setName(editingRole.name);
        setDescription(editingRole.description || "");
        setDepartment(editingRole.department || "");
      } else {
        setCurrentEditingRole(null);
        setName("");
        setDescription("");
    setDepartment("");
      }
    }
  }, [isOpen, editingRole]);

  // Derived assigned and available members
  const assignedMembers = currentEditingRole
    ? teamMembers.filter((m) => m.role.toLowerCase() === currentEditingRole.name.toLowerCase())
    : [];

  const availableToAssign = currentEditingRole
    ? teamMembers.filter(
        (m) =>
          m.role.toLowerCase() !== currentEditingRole.name.toLowerCase() &&
          (m.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
            m.email.toLowerCase().includes(memberSearch.toLowerCase()))
      )
    : [];

  // Remove member from role
  const handleRemoveMember = (memberId: string) => {
    if (!currentEditingRole) return;
    const target = teamMembers.find((m) => m.id === memberId);
    if (!target) return;

    const updated = teamMembers.map((m) =>
      m.id === memberId ? { ...m, role: "Unassigned" } : m
    );
    setTeamMembers(updated);
    saveStoredTeamMembersList(updated);
    toast.success(`Removed ${target.name} from ${currentEditingRole.name} role.`);
  };

  // Assign member to role (Enforces SINGLE role per employee constraint)
  const handleAssignMember = (memberId: string) => {
    if (!currentEditingRole) return;
    const target = teamMembers.find((m) => m.id === memberId);
    if (!target) return;

    const oldRole = target.role;
    const updated = teamMembers.map((m) =>
      m.id === memberId ? { ...m, role: currentEditingRole.name } : m
    );
    setTeamMembers(updated);
    saveStoredTeamMembersList(updated);
    setAssignDropdownOpen(false);
    setMemberSearch("");
    toast.success(`Assigned ${target.name} to ${currentEditingRole.name} (reassigned from ${oldRole || "Unassigned"}).`);
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) { setNameError("Role name is required."); return; }

    const duplicate = roles.find(
      (r) => r.name.toLowerCase() === trimmed.toLowerCase() && r.id !== currentEditingRole?.id
    );
    if (duplicate) { setNameError("A role with this name already exists."); return; }

    let updatedRoles: Role[];
    if (currentEditingRole) {
      const oldRoleName = currentEditingRole.name;
      updatedRoles = roles.map((r) =>
        r.id === currentEditingRole.id
          ? { ...r, name: trimmed, description: description.trim(), department: department.trim() || undefined }
          : r
      );

      // If role name changed, update team members with old role name to new role name
      if (oldRoleName !== trimmed) {
        const updatedMembers = teamMembers.map((m) =>
          m.role.toLowerCase() === oldRoleName.toLowerCase() ? { ...m, role: trimmed } : m
        );
        setTeamMembers(updatedMembers);
        saveStoredTeamMembersList(updatedMembers);
      }

      toast.success(`Role "${trimmed}" updated.`);
    } else {
      const newRole: Role = {
        id: "custom_" + Date.now(),
        name: trimmed,
        description: description.trim(),
        department: department.trim() || undefined,
        isDefault: false,
        permissions: createDefaultPermissions() as unknown as ItemPermissions,
      };
      updatedRoles = [...roles, newRole];
      toast.success(`Role "${trimmed}" created.`);
    }
    onSaveRoles(updatedRoles);
    resetForm();
    onClose();
  };

  const resetForm = () => {
    setCurrentEditingRole(null);
    setName("");
    setDescription("");
    setDepartment("");
    setNameError("");
    setAssignDropdownOpen(false);
    setMemberSearch("");
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-[42vw] w-[42vw]"
      zIndex={zIndex}
      title={
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-surface-muted border border-line flex items-center justify-center">
            <Shield className="w-4 h-4 text-fg-soft" />
          </div>
          <div>
            <div className="text-base font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
              {currentEditingRole ? "Edit Role" : "Create Role"}
            </div>
            <div className="text-[11px] text-fg-subtle font-normal" style={{ fontFamily: "Outfit, sans-serif" }}>
              Configure role details and manage assigned team members
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-5 p-1 pb-32" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* ── ROLE EDIT / CREATE CARD ── */}
        <div className="bg-surface border border-line/90 rounded-2xl shadow-2xs">
          <div className="px-4 py-3 bg-surface-subtle flex items-center justify-between border-b border-line-subtle">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-lg bg-emphasis flex items-center justify-center">
                <Plus className="w-3.5 h-3.5 text-fg-on-emphasis" />
              </div>
              <span className="text-xs font-bold text-fg-soft uppercase tracking-wider">
                {currentEditingRole ? `Edit Role: ${currentEditingRole.name}` : "Create New Role"}
              </span>
            </div>
          </div>

          <div className="p-4 space-y-4 bg-surface">
            {/* Role Name */}
            <div>
              <label className="block text-xs font-semibold text-fg-secondary mb-1">
                Role Name <span className="text-danger-fg-500">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => { setName(e.target.value); setNameError(""); }}
                placeholder="e.g. Sales Manager, Reception"
                className="w-full text-xs bg-surface border-line"
              />
              {nameError && (
                <p className="text-xs text-danger-fg-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {nameError}
                </p>
              )}
            </div>

            {/* Role Description */}
            <div>
              <label className="block text-xs font-semibold text-fg-secondary mb-1">
                Description <span className="text-fg-subtle font-normal">(optional)</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe what this role is responsible for..."
                rows={2}
                className="w-full px-3 py-2 text-xs border border-line rounded-xl focus:outline-none focus:border-line-max bg-surface resize-none"
              />
            </div>

            {/* Role Department */}
            <div>
              <label className="block text-xs font-semibold text-fg-secondary mb-1">
                Department <span className="text-fg-subtle font-normal">(optional)</span>
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-line rounded-xl focus:outline-none focus:border-line-max bg-surface"
              >
                <option value="">No Department Assigned</option>
                {getStoredDepartments().map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* ── ASSIGNED TEAM MEMBERS SECTION (only when editing role) ── */}
            {currentEditingRole && (
              <div className="space-y-3 pt-3 border-t border-line-subtle">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-fg-secondary" />
                    <span className="text-xs font-bold text-fg-soft uppercase tracking-wider">
                      Assigned Team Members ({assignedMembers.length})
                    </span>
                  </div>
                  <span className="text-[10px] font-medium text-fg-subtle bg-surface-muted px-2 py-0.5 rounded-full">
                    Single role per employee
                  </span>
                </div>

                {/* List of assigned members */}
                {assignedMembers.length > 0 ? (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 divide-y divide-line-subtle border border-line/80 rounded-xl p-1.5 bg-surface-subtle/50">
                    {assignedMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-surface border border-line-subtle hover:border-line transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-emphasis text-fg-on-emphasis font-bold text-xs flex items-center justify-center shrink-0">
                            {member.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-fg-soft truncate">
                              {member.name}
                            </div>
                            <div className="text-[10px] text-fg-subtle truncate">
                              {member.email}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          className="p-1.5 rounded-lg text-fg-subtle hover:text-danger-fg-600 hover:bg-danger-50 transition-colors cursor-pointer flex items-center gap-1"
                          title={`Remove ${member.name} from ${currentEditingRole.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-3 py-3 text-center text-xs text-fg-subtle italic bg-surface-subtle border border-line/60 rounded-xl">
                    No team members assigned to this role yet.
                  </div>
                )}

                {/* Assign New Team Member Dropdown */}
                <div className="space-y-1.5 pt-1">
                  <label className="block text-xs font-semibold text-fg-secondary">
                    Assign Team Member to {currentEditingRole.name}
                  </label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAssignDropdownOpen((v) => !v)}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs bg-surface border border-line rounded-xl hover:border-line-stronger focus:outline-none transition-colors cursor-pointer"
                    >
                      <span className="text-fg-tertiary font-medium">
                        + Select team member to assign...
                      </span>
                      <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle transition-transform ${assignDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {assignDropdownOpen && (
                      <div className="absolute z-[9999] top-full mt-1.5 left-0 w-full bg-surface border border-line rounded-xl shadow-2xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
                        {/* Search Input */}
                        <div className="p-2 border-b border-line-subtle bg-surface-subtle/50 relative flex items-center">
                          <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-4" />
                          <input
                            type="text"
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            placeholder="Search team members..."
                            className="w-full pl-7 pr-3 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:border-line-max"
                            autoFocus
                          />
                        </div>

                        <div className="max-h-44 overflow-y-auto divide-y divide-line-subtle p-1">
                          {availableToAssign.length > 0 ? (
                            availableToAssign.map((member) => (
                              <button
                                key={member.id}
                                type="button"
                                onClick={() => handleAssignMember(member.id)}
                                className="w-full text-left p-2 rounded-lg hover:bg-surface-subtle flex items-center justify-between transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-6 h-6 rounded-md bg-surface-muted text-fg-secondary font-bold text-xs flex items-center justify-center shrink-0">
                                    {member.name.charAt(0)}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-fg-soft truncate">{member.name}</div>
                                    <div className="text-[10px] text-fg-subtle truncate">{member.email}</div>
                                  </div>
                                </div>
                                <div className="text-[10px] font-medium px-2 py-0.5 rounded bg-surface-muted text-fg-tertiary border border-line shrink-0 ml-2">
                                  Current: {member.role || "Unassigned"}
                                </div>
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-3 text-[11px] text-fg-subtle italic text-center">
                              No other team members available.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Form Buttons */}
            <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
              <Button variant="outline" onClick={onClose} className="text-xs flex-1 cursor-pointer">
                Cancel
              </Button>
              <Button variant="primary" onClick={handleSave} className="text-xs font-bold flex-1 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis cursor-pointer">
                {currentEditingRole ? "Save Changes" : "Create Role"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  );
}
