import React, { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Search, UserCheck } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useAuth } from "../../context/AuthContext";
import { useTeamMembers } from "../../../lib/teamStore";
import { isAdminAssistedHprEnabled } from "../../../lib/abdm";
import { MemberHprTab } from "./MemberHprTab";

export interface MemberHprDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  initialMemberId?: string;
  selfOnly?: boolean;
  zIndex?: number;
}

export default function MemberHprDrawer({
  isOpen,
  onClose,
  orgId,
  initialMemberId,
  selfOnly = false,
  zIndex = 760,
}: MemberHprDrawerProps) {
  const { user } = useAuth();
  const { teamMembers, setTeamMembers } = useTeamMembers();
  const activeMembers = useMemo(
    () => teamMembers.filter((m) => m.status !== false),
    [teamMembers]
  );

  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [memberSearch, setMemberSearch] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setMemberSearch("");
    if (initialMemberId && activeMembers.some((m) => String(m.id) === String(initialMemberId))) {
      setSelectedMemberId(String(initialMemberId));
      return;
    }
    const selfMatch = activeMembers.find(
      (m) =>
        (user?.email && m.email?.toLowerCase() === user.email.toLowerCase()) ||
        (user?.name && m.name === user.name)
    );
    setSelectedMemberId(
      String(selfMatch?.id ?? activeMembers[0]?.id ?? "")
    );
  }, [isOpen, initialMemberId, activeMembers, user?.email, user?.name]);

  const selectedMember = useMemo(
    () => activeMembers.find((m) => String(m.id) === selectedMemberId) ?? null,
    [activeMembers, selectedMemberId]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return activeMembers;
    return activeMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.role || "").toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q)
    );
  }, [activeMembers, memberSearch]);

  const isSelf =
    selfOnly ||
    Boolean(
      selectedMember &&
        ((user?.email && selectedMember.email?.toLowerCase() === user.email.toLowerCase()) ||
          (user?.name && selectedMember.name === user.name))
    );
  const adminAssistEnabled = isAdminAssistedHprEnabled();

  const drawerTitle = selfOnly ? "My HPR" : "Link or Create HPR (HPID)";
  const drawerSubtitle = isSelf
    ? "Link or create your Healthcare Professionals ID and submit your HPR profile"
    : adminAssistEnabled
    ? "View HPR status or help this team member start their HPID and draft profile"
    : "View team member's HPR status";

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={drawerTitle}
      subtitle={drawerSubtitle}
      icon={<UserCheck className="w-5 h-5 text-fg-secondary" />}
      width="max-w-2xl"
      zIndex={zIndex}
      bodyClassName="flex-1 overflow-y-auto p-5 space-y-4 bg-surface-subtle/50"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {/* Team Member Selector (hidden in My HPR selfOnly mode) */}
      {!selfOnly && (
      <div className="border border-line rounded-xl bg-surface p-4 space-y-2">
        <label className="block text-xs font-semibold text-fg">
          Team Member
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="truncate">
                {selectedMember
                  ? `${selectedMember.name}${selectedMember.role ? ` (${selectedMember.role})` : ""}`
                  : "Select team member..."}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-80 p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
          >
            <div className="relative px-1 pb-1.5 mb-1 border-b border-line-subtle">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-fg-muted" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Search team member..."
                className="w-full h-8 pl-7 pr-2.5 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
              />
            </div>
            <div className="max-h-56 overflow-y-auto">
              {filteredMembers.length === 0 ? (
                <div className="px-3 py-2 text-xs text-fg-muted">No matching team members</div>
              ) : (
                filteredMembers.map((m) => (
                  <DropdownMenuItem
                    key={String(m.id)}
                    onClick={() => setSelectedMemberId(String(m.id))}
                    className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer rounded-lg"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-fg truncate">{m.name}</div>
                      <div className="text-[11px] text-fg-muted truncate">
                        {m.role || "Member"}
                        {m.registrationNumber?.trim() ? ` · ${m.registrationNumber}` : ""}
                      </div>
                    </div>
                    {selectedMemberId === String(m.id) && (
                      <Check className="w-3.5 h-3.5 text-primary shrink-0" />
                    )}
                  </DropdownMenuItem>
                ))
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      )}

      {/* Same HPR flow for selected team member */}
      {selectedMember && (
        <div className="border border-line rounded-xl bg-surface p-4">
          <MemberHprTab
            key={String(selectedMember.id)}
            orgId={orgId}
            memberId={String(selectedMember.id)}
            memberName={selectedMember.name}
            memberRole={selectedMember.role}
            memberCategory={selectedMember.role}
            registrationNumber={selectedMember.registrationNumber || ""}
            onRegistrationNumberChange={(val) => {
              setTeamMembers((prev) =>
                prev.map((m) =>
                  String(m.id) === String(selectedMember.id)
                    ? { ...m, registrationNumber: val }
                    : m
                )
              );
            }}
            isSelf={isSelf}
            adminActorName={user?.name || user?.email || "Admin"}
          />
        </div>
      )}
    </DrawerShell>
  );
}
