import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, Edit2, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageTopBar from "../../../../components/layout/PageTopBar";
import { TableComponent, type TableColumn } from "../../../../components/ui/TableComponent";
import { Button } from "../../../../components/ui/Button";
import { Modal } from "../../../../components/ui/Modal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../../components/ui/dropdown-menu";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import { useOrganization } from "../../../../context/OrganizationContext";
import { useTeamMembers, type TeamMember } from "../../../../../lib/teamStore";
import {
  M3_EVENT,
  getHiuAllowedRequesterIds,
  setHiuAllowedRequesterIds,
} from "../../../../../lib/abdm/m3Hiu";

interface AbdmWhoCanRequestSectionProps {
  orgId: string;
  onDirtyChange?: (dirty: boolean) => void;
}

export default function AbdmWhoCanRequestSection({
  orgId,
  onDirtyChange,
}: AbdmWhoCanRequestSectionProps) {
  const { activeOrganization } = useOrganization();
  const { teamMembers, setTeamMembers } = useTeamMembers();
  const orgLocations = useMemo(() => {
    const locs = activeOrganization.locations?.length
      ? activeOrganization.locations
      : activeOrganization.location
      ? [activeOrganization.location]
      : [];
    return locs.filter((l) => l && l.toLowerCase() !== "online");
  }, [activeOrganization.locations, activeOrganization.location]);

  const getMemberOrgCenters = (m: TeamMember): string[] => {
    const raw = (m.locations || m.availableLocations || []).filter(
      (l) => l && l.toLowerCase() !== "online"
    );
    if (orgLocations.length === 0) return raw;
    const matched = raw.filter((l) => orgLocations.includes(l));
    return matched.length > 0 ? matched : orgLocations;
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [centerFilter, setCenterFilter] = useState<string>("All");
  const [roleFilter, setRoleFilter] = useState<string>("All");

  const [savedIds, setSavedIds] = useState<string[]>(() => getHiuAllowedRequesterIds(orgId));
  const [draftIds, setDraftIds] = useState<string[]>(() => getHiuAllowedRequesterIds(orgId));

  // Add HIU modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [regNumberInput, setRegNumberInput] = useState<string>("");
  const [addError, setAddError] = useState<string>("");

  useEffect(() => {
    const sync = () => {
      const next = getHiuAllowedRequesterIds(orgId);
      setSavedIds(next);
      setDraftIds(next);
    };
    sync();
    window.addEventListener(M3_EVENT, sync);
    return () => window.removeEventListener(M3_EVENT, sync);
  }, [orgId]);

  // Active team members only; removed or deactivated members are excluded automatically
  const activeMembers = useMemo(
    () => teamMembers.filter((m) => m.status !== false),
    [teamMembers]
  );

  // Prune any saved IDs whose member was removed, deactivated, or lost registration number
  const effectiveSavedSet = useMemo(() => {
    const validIds = new Set(
      activeMembers
        .filter((m) => Boolean(m.registrationNumber?.trim()))
        .map((m) => String(m.id))
    );
    return new Set(savedIds.filter((id) => validIds.has(String(id))));
  }, [savedIds, activeMembers]);

  const effectiveDraftSet = useMemo(() => {
    const validIds = new Set(
      activeMembers
        .filter((m) => Boolean(m.registrationNumber?.trim()))
        .map((m) => String(m.id))
    );
    return new Set(draftIds.filter((id) => validIds.has(String(id))));
  }, [draftIds, activeMembers]);

  const isDirty = useMemo(() => {
    if (effectiveDraftSet.size !== effectiveSavedSet.size) return true;
    for (const id of effectiveDraftSet) {
      if (!effectiveSavedSet.has(id)) return true;
    }
    return false;
  }, [effectiveDraftSet, effectiveSavedSet]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Show ONLY active team members who are enabled to request records
  const authorizedMembers = useMemo(
    () => activeMembers.filter((m) => effectiveDraftSet.has(String(m.id))),
    [activeMembers, effectiveDraftSet]
  );

  const allCenters = useMemo(() => {
    if (orgLocations.length > 0) return [...orgLocations].sort();
    const set = new Set<string>();
    authorizedMembers.forEach((m) => {
      getMemberOrgCenters(m).forEach((loc) => set.add(loc));
    });
    return Array.from(set).sort();
  }, [orgLocations, authorizedMembers]);

  const allRoles = useMemo(() => {
    const set = new Set<string>();
    authorizedMembers.forEach((m) => {
      if (m.role) set.add(m.role);
    });
    return Array.from(set).sort();
  }, [authorizedMembers]);

  const filteredMembers = useMemo(() => {
    return authorizedMembers.filter((m) => {
      if (searchQuery.trim() && !m.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
        return false;
      }
      if (centerFilter !== "All") {
        if (!getMemberOrgCenters(m).includes(centerFilter)) return false;
      }
      if (roleFilter !== "All" && (m.role || "") !== roleFilter) {
        return false;
      }
      return true;
    });
  }, [authorizedMembers, searchQuery, centerFilter, roleFilter]);

  const handleToggle = (member: TeamMember) => {
    if (!member.registrationNumber?.trim()) return;
    const id = String(member.id);
    setDraftIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    const validToSave = Array.from(effectiveDraftSet);
    setHiuAllowedRequesterIds(orgId, validToSave);
    setSavedIds(validToSave);
    setDraftIds(validToSave);
    toast.success('Saved "Who can request records" permissions.');
  };

  const handleCancel = () => {
    setDraftIds(Array.from(effectiveSavedSet));
  };

  const openAddHiuModal = () => {
    setSelectedMemberId("");
    setRegNumberInput("");
    setAddError("");
    setAddModalOpen(true);
  };

  const handleSelectMemberInModal = (m: TeamMember) => {
    setSelectedMemberId(String(m.id));
    setRegNumberInput(m.registrationNumber?.trim() || "");
    setAddError("");
  };

  const handleAddHiuSubmit = () => {
    if (!selectedMemberId) {
      setAddError("Please select a team member.");
      return;
    }
    const cleanReg = regNumberInput.trim();
    if (!cleanReg) {
      setAddError("Please enter the team member's registration number.");
      return;
    }
    setTeamMembers((prev) =>
      prev.map((m) =>
        String(m.id) === selectedMemberId ? { ...m, registrationNumber: cleanReg } : m
      )
    );
    const nextIds = Array.from(new Set([...savedIds, selectedMemberId]));
    setHiuAllowedRequesterIds(orgId, nextIds);
    setSavedIds(nextIds);
    setDraftIds(nextIds);
    setAddModalOpen(false);
    const picked = activeMembers.find((m) => String(m.id) === selectedMemberId);
    toast.success(`Added HIU access for ${picked?.name || "team member"}.`);
  };

  const columns: TableColumn<TeamMember>[] = [
    {
      id: "name",
      key: "name",
      header: "Name",
      accessorKey: "name",
      render: (m) => (
        <span className="text-xs font-semibold text-fg">{m.name}</span>
      ),
    },
    {
      id: "role",
      key: "role",
      header: "Role",
      accessorKey: "role",
      render: (m) => (
        <span className="text-xs text-fg-secondary">{m.role || "—"}</span>
      ),
    },
    {
      id: "center",
      key: "center",
      header: "Center",
      render: (m) => {
        const locs = getMemberOrgCenters(m);
        return (
          <span className="text-xs text-fg-secondary">
            {locs.length > 0 ? locs.join(", ") : "—"}
          </span>
        );
      },
    },
    {
      id: "registrationNumber",
      key: "registrationNumber",
      header: "Registration number",
      render: (m) => (
        <span className="text-xs font-mono text-fg-muted">
          {m.registrationNumber?.trim() || "—"}
        </span>
      ),
    },
    {
      id: "canRequest",
      key: "canRequest",
      header: "Can request",
      align: "right",
      render: (m) => {
        const hasReg = Boolean(m.registrationNumber?.trim());
        const checked = hasReg && effectiveDraftSet.has(String(m.id));
        return (
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              role="switch"
              aria-checked={checked}
              aria-label={`Allow ${m.name} to request ABHA records`}
              disabled={!hasReg}
              title={
                hasReg
                  ? undefined
                  : "Add registration number in the team member's profile"
              }
              onClick={() => handleToggle(m)}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                !hasReg
                  ? "bg-surface-muted border-line opacity-50 cursor-not-allowed"
                  : checked
                  ? "bg-primary border-primary cursor-pointer"
                  : "bg-surface-muted border-line cursor-pointer"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  checked ? "translate-x-4" : "translate-x-0.5"
                }`}
              />
            </button>
            {!hasReg && (
              <span className="text-[10px] text-fg-muted text-right">
                Add registration number in the team member&apos;s profile
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-fg-secondary" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-fg">
            Who can request records
          </h4>
          <InfoTooltip text="Choose which active team members with a professional registration number can request and view ABHA records from other providers." />
        </div>
      </div>

      {/* TopBar */}
      <PageTopBar
        leftElement={
          <div className="flex items-center gap-1.5 shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 px-3 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{centerFilter === "All" ? "All centers" : centerFilter}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 p-1 bg-surface border border-line rounded-xl shadow-lg z-[700]">
                <DropdownMenuItem onClick={() => setCenterFilter("All")} className="text-xs cursor-pointer">
                  All centers
                </DropdownMenuItem>
                {allCenters.map((c) => (
                  <DropdownMenuItem key={c} onClick={() => setCenterFilter(c)} className="text-xs cursor-pointer">
                    {c}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 px-3 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{roleFilter === "All" ? "All roles" : roleFilter}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 p-1 bg-surface border border-line rounded-xl shadow-lg z-[700]">
                <DropdownMenuItem onClick={() => setRoleFilter("All")} className="text-xs cursor-pointer">
                  All roles
                </DropdownMenuItem>
                {allRoles.map((r) => (
                  <DropdownMenuItem key={r} onClick={() => setRoleFilter(r)} className="text-xs cursor-pointer">
                    {r}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by name..."
        primaryAction={{
          label: "Add HIU",
          onClick: openAddHiuModal,
          icon: <Plus className="w-3.5 h-3.5" />,
        }}
      />

      <TableComponent
        columns={columns}
        data={filteredMembers}
        actionIcon="menu"
        rowActions={[
          {
            label: "Edit",
            icon: <Edit2 className="w-3.5 h-3.5" />,
            onClick: (m) => {
              setSelectedMemberId(String(m.id));
              setRegNumberInput(m.registrationNumber?.trim() || "");
              setAddError("");
              setAddModalOpen(true);
            },
          },
          {
            label: "Remove",
            icon: <Trash2 className="w-3.5 h-3.5" />,
            isDanger: true,
            onClick: (m) => {
              const nextIds = savedIds.filter((id) => String(id) !== String(m.id));
              setHiuAllowedRequesterIds(orgId, nextIds);
              setSavedIds(nextIds);
              setDraftIds(nextIds);
              toast.success(`Removed HIU access for ${m.name}.`);
            },
          },
        ]}
        pagination={true}
        defaultRowsPerPage={5}
        emptyMessage='No team members enabled yet. Click "+ Add HIU" to add one.'
        tableId="abdm-who-can-request"
      />

      {isDirty && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2">
          <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>You have unsaved changes to record-request permissions.</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave}>
              Save
            </Button>
          </div>
        </div>
      )}

      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add HIU"
        maxWidth="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleAddHiuSubmit}>
              Add HIU
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {addError && (
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-600">
              {addError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">
              Select Team Member *
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">
                    {selectedMemberId
                      ? (() => {
                          const found = activeMembers.find(
                            (m) => String(m.id) === selectedMemberId
                          );
                          return found
                            ? `${found.name}${found.role ? ` (${found.role})` : ""}`
                            : "Select team member...";
                        })()
                      : "Select team member..."}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-72 max-h-60 overflow-y-auto p-1 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
              >
                {activeMembers.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-fg-muted">No active team members</div>
                ) : (
                  activeMembers.map((m) => (
                    <DropdownMenuItem
                      key={String(m.id)}
                      onClick={() => handleSelectMemberInModal(m)}
                      className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer rounded-lg"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-fg truncate">{m.name}</div>
                        <div className="text-[11px] text-fg-muted truncate">
                          {m.role || "Member"}
                          {m.registrationNumber?.trim()
                            ? ` · ${m.registrationNumber}`
                            : ""}
                        </div>
                      </div>
                      {selectedMemberId === String(m.id) && (
                        <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                      )}
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">
              Registration Number *
            </label>
            <input
              type="text"
              value={regNumberInput}
              onChange={(e) => {
                setRegNumberInput(e.target.value);
                setAddError("");
              }}
              placeholder="e.g. MCI-12345"
              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
