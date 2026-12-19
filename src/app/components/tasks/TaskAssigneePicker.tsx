import React, { useState, useMemo } from "react";
import { Check, Search, User, Users, Building2 } from "lucide-react";
import type { TeamMember } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import type { Client } from "../../../data/canonicalClients";

export type AssigneePickerMode = "user" | "department" | "contact";

export interface TaskAssigneePickerProps {
  mode: AssigneePickerMode;
  onModeChange: (mode: AssigneePickerMode) => void;
  teamMembers: TeamMember[];
  selectedMemberIds: string[];
  onToggleMember: (member: TeamMember) => void;
  selectedDepartment: string;
  selectedDepartments?: string[];
  onSelectDepartment: (deptName: string, membersInDept: TeamMember[]) => void;
  // Optional Contact mode (used in New Task popup)
  allowContact?: boolean;
  contacts?: Client[];
  selectedContactId?: string;
  selectedContactIds?: string[];
  onSelectContact?: (contact: Client) => void;
  multiSelectMembers?: boolean;
  className?: string;
}

export function getMembersForDepartment(
  teamMembers: TeamMember[],
  deptName: string
): TeamMember[] {
  const q = deptName.trim().toLowerCase();
  if (!q) return [];
  return teamMembers.filter((m) => {
    if (m.status === false) return false;
    if (m.department && m.department.trim().toLowerCase() === q) return true;
    if (m.departments?.some((d) => d.trim().toLowerCase() === q)) return true;
    if (m.assignedDepartments?.some((ad) => ad.department?.trim().toLowerCase() === q)) return true;
    return false;
  });
}

export function TaskAssigneePicker({
  mode,
  onModeChange,
  teamMembers,
  selectedMemberIds,
  onToggleMember,
  selectedDepartment,
  selectedDepartments,
  onSelectDepartment,
  allowContact = false,
  contacts = [],
  selectedContactId = "",
  selectedContactIds,
  onSelectContact,
  className = "",
}: TaskAssigneePickerProps) {
  const [search, setSearch] = useState("");

  const activeMembers = useMemo(
    () => teamMembers.filter((m) => m.status !== false),
    [teamMembers]
  );

  const departments = useMemo(() => {
    const stored = getStoredDepartments();
    const map = new Map<string, { name: string; count: number; members: TeamMember[] }>();
    stored.forEach((d) => {
      if (!d.name) return;
      const members = getMembersForDepartment(activeMembers, d.name);
      map.set(d.name.toLowerCase(), { name: d.name, count: members.length, members });
    });
    activeMembers.forEach((m) => {
      if (m.department && !map.has(m.department.toLowerCase())) {
        const members = getMembersForDepartment(activeMembers, m.department);
        map.set(m.department.toLowerCase(), {
          name: m.department,
          count: members.length,
          members,
        });
      }
    });
    return Array.from(map.values());
  }, [activeMembers]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeMembers;
    return activeMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.role || "").toLowerCase().includes(q) ||
        (m.department || "").toLowerCase().includes(q)
    );
  }, [activeMembers, search]);

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter((d) => d.name.toLowerCase().includes(q));
  }, [departments, search]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) => c.name.toLowerCase().includes(q));
  }, [contacts, search]);

  return (
    <div
      className={`w-72 bg-surface border border-line rounded-xl shadow-xl p-1.5 z-[140] ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Mode Switcher: By User / By Department (/ Contact) */}
      <div className="flex items-center gap-1 p-1 mb-1.5 rounded-lg bg-surface-muted border border-line/80">
        <button
          type="button"
          onClick={() => {
            onModeChange("user");
            setSearch("");
          }}
          className={`flex-1 py-1 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 ${
            mode === "user"
              ? "bg-surface text-brand-fg shadow-2xs"
              : "text-fg-tertiary hover:text-fg"
          }`}
        >
          <User className="w-3 h-3" />
          <span>Users</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onModeChange("department");
            setSearch("");
          }}
          className={`flex-1 py-1 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 ${
            mode === "department"
              ? "bg-surface text-brand-fg shadow-2xs"
              : "text-fg-tertiary hover:text-fg"
          }`}
        >
          <Building2 className="w-3 h-3" />
          <span>Department</span>
        </button>

        {allowContact && (
          <button
            type="button"
            onClick={() => {
              onModeChange("contact");
              setSearch("");
            }}
            className={`flex-1 py-1 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 ${
              mode === "contact"
                ? "bg-surface text-brand-fg shadow-2xs"
                : "text-fg-tertiary hover:text-fg"
            }`}
          >
            <Users className="w-3 h-3" />
            <span>Contact</span>
          </button>
        )}
      </div>

      {/* Search */}
      <div className="relative mb-1.5 px-0.5">
        <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            mode === "department"
              ? "Search departments..."
              : mode === "contact"
              ? "Search contacts..."
              : "Search team members..."
          }
          className="w-full h-7 pl-7 pr-2 text-xs rounded-lg border border-line bg-surface-subtle text-fg-soft outline-none focus:border-brand"
        />
      </div>

      {/* List */}
      <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent]">
        {mode === "user" &&
          (filteredMembers.length === 0 ? (
            <div className="py-3 text-center text-[11px] text-fg-subtle">
              No team members found
            </div>
          ) : (
            filteredMembers.map((m) => {
              const active = selectedMemberIds.includes(String(m.id));
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onToggleMember(m)}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? "bg-primary-50 text-brand-fg font-semibold"
                      : "text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  <div className="min-w-0 truncate">{m.name}</div>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })
          ))}

        {mode === "department" &&
          (filteredDepartments.length === 0 ? (
            <div className="py-3 text-center text-[11px] text-fg-subtle">
              No departments found
            </div>
          ) : (
            filteredDepartments.map((dept) => {
              const active = selectedDepartments
                ? selectedDepartments.some((d) => d.trim().toLowerCase() === dept.name.trim().toLowerCase())
                : selectedDepartment.trim().toLowerCase() === dept.name.trim().toLowerCase();
              return (
                <button
                  key={dept.name}
                  type="button"
                  onClick={() => onSelectDepartment(dept.name, dept.members)}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? "bg-primary-50 text-brand-fg font-semibold"
                      : "text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  <div className="min-w-0 truncate">
                    {dept.name} <span className="text-fg-subtle font-normal">({dept.count})</span>
                  </div>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })
          ))}

        {mode === "contact" &&
          allowContact &&
          (filteredContacts.length === 0 ? (
            <div className="py-3 text-center text-[11px] text-fg-subtle">
              No contacts found
            </div>
          ) : (
            filteredContacts.map((c) => {
              const active = selectedContactIds
                ? selectedContactIds.includes(c.id)
                : c.id === selectedContactId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectContact?.(c)}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? "bg-primary-50 text-brand-fg font-semibold"
                      : "text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{c.name}</div>
                    {c.contactType && (
                      <div className="text-[10px] text-fg-subtle font-normal">
                        {c.contactType}
                      </div>
                    )}
                  </div>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })
          ))}
      </div>
    </div>
  );
}
