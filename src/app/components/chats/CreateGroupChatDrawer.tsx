import React, { useState, useMemo, useEffect } from "react";
import { Users, Shield, Check, UserPlus, Search, ChevronDown } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Tooltip } from "../ui/Tooltip";
import { InfoTooltip } from "../help/InfoTooltip";
import { GroupChatConfig, GroupChatPermissions, Conversation } from "../../../lib/useConversations";
import { getClientList } from "../../../lib/getClientList";
import { getStoredTeamMembers, cleanLegacyMembers, TEAM_STORE_EVENT } from "../../../lib/teamStore";
import { toast } from "sonner";

export interface CreateGroupChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  chatAudience?: "contact" | "team";
  onCreateGroup: (params: {
    name: string;
    chatType: "private" | "public";
    autoDelete: "never" | "24h" | "7d" | "30d";
    description?: string;
    memberIds: string[];
    moderatorIds: string[];
    ownerId: string;
    ownerName: string;
    permissions: GroupChatPermissions;
  }) => Conversation | void;
}

const DEFAULT_TEAM_MEMBERS = [
  { id: "usr-doc-1", name: "Dr. Alistair Mehta", role: "Lead Physician" },
  { id: "usr-doc-2", name: "Dr. Rachel Reynolds", role: "Clinical Director" },
  { id: "usr-coord-1", name: "Elena Rostova", role: "Care Coordinator" },
  { id: "usr-admin-1", name: "Clinic Admin", role: "Practice Admin" },
];

export default function CreateGroupChatDrawer({
  isOpen,
  onClose,
  chatAudience,
  onCreateGroup,
}: CreateGroupChatDrawerProps) {
  const isTeamChat = chatAudience === "team";
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>(["usr-admin-1"]);
  const [selectedModerators, setSelectedModerators] = useState<string[]>(["usr-admin-1"]);
  const [whoCanAddMembers, setWhoCanAddMembers] = useState<"all" | "moderators">("moderators");
  const [whoCanPost, setWhoCanPost] = useState<"all" | "moderators">("all");
  const [memberTab, setMemberTab] = useState<"contacts" | "team">(isTeamChat ? "team" : "contacts");
  const [memberSearch, setMemberSearch] = useState("");

  useEffect(() => {
    if (isOpen && isTeamChat) {
      setMemberTab("team");
    }
  }, [isOpen, isTeamChat]);

  // Contacts
  const allClients = getClientList();
  const contactCandidates = useMemo(() => {
    if (isTeamChat) return [];
    return allClients.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.phoneNumber ? `${c.phoneNumber} • Contact` : "Patient / Contact",
    }));
  }, [allClients, isTeamChat]);

  // Team Members
  const [storedTeam, setStoredTeam] = useState(() => cleanLegacyMembers(getStoredTeamMembers()));

  useEffect(() => {
    if (isOpen) {
      setStoredTeam(cleanLegacyMembers(getStoredTeamMembers()));
    }
    const handleUpdate = () => setStoredTeam(cleanLegacyMembers(getStoredTeamMembers()));
    window.addEventListener(TEAM_STORE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(TEAM_STORE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [isOpen]);

  const teamCandidates = useMemo(() => {
    const list: Array<{ id: string; name: string; role: string }> = [];
    const cleaned = cleanLegacyMembers(storedTeam);
    cleaned.forEach((tm) => {
      const idStr = String(tm.id);
      if (!list.some((existing) => existing.id === idStr || existing.name.toLowerCase() === tm.name.toLowerCase())) {
        list.push({
          id: idStr.startsWith("usr-") ? idStr : `usr-${idStr}`,
          name: tm.name,
          role: tm.role || tm.department || "Staff",
        });
      }
    });
    if (list.length === 0) {
      return DEFAULT_TEAM_MEMBERS;
    }
    return list;
  }, [storedTeam]);

  // Filter candidates based on active toggle (if team chat, strictly team candidates)
  const activeCandidates = isTeamChat || memberTab === "team" ? teamCandidates : contactCandidates;
  const filteredCandidates = activeCandidates.filter(
    (c) =>
      c.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
      c.role.toLowerCase().includes(memberSearch.toLowerCase())
  );

  const selectedContactCount = selectedMembers.filter((id) =>
    contactCandidates.some((c) => c.id === id)
  ).length;

  const selectedTeamCount = selectedMembers.filter((id) =>
    teamCandidates.some((t) => t.id === id)
  ).length;

  const toggleMember = (id: string) => {
    if (selectedMembers.includes(id)) {
      if (id === "usr-admin-1") {
        toast.error("Owner cannot be removed from group");
        return;
      }
      setSelectedMembers((prev) => prev.filter((m) => m !== id));
      setSelectedModerators((prev) => prev.filter((m) => m !== id));
    } else {
      setSelectedMembers((prev) => [...prev, id]);
    }
  };

  const toggleModerator = (id: string) => {
    if (!selectedMembers.includes(id)) {
      setSelectedMembers((prev) => [...prev, id]);
    }
    if (selectedModerators.includes(id)) {
      if (id === "usr-admin-1") return;
      setSelectedModerators((prev) => prev.filter((m) => m !== id));
    } else {
      setSelectedModerators((prev) => [...prev, id]);
    }
  };

  const handleCreate = () => {
    if (!name.trim()) {
      toast.error("Chat name is required");
      return;
    }
    if (selectedMembers.length === 0) {
      toast.error("Please select at least one member");
      return;
    }

    onCreateGroup({
      name: name.trim(),
      chatType: "private",
      autoDelete: "never",
      description: description.trim() || undefined,
      memberIds: selectedMembers,
      moderatorIds: selectedModerators,
      ownerId: "usr-admin-1",
      ownerName: "Clinic Admin",
      permissions: {
        whoCanAddMembers,
        whoCanPost,
      },
    });

    toast.success(`Group "${name.trim()}" created`);
    setName("");
    setDescription("");
    setSelectedMembers(["usr-admin-1"]);
    setSelectedModerators(["usr-admin-1"]);
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Create Group"
      subtitle="New Group Collaboration"
      icon={<Users className="w-5 h-5 text-fg-secondary" />}
      width="max-w-[580px]"
      zIndex={650}
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-line-alt text-xs font-semibold text-fg-secondary-alt hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={!name.trim()}
            className="px-4 py-1.5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis-soft disabled:opacity-40 text-fg-on-emphasis text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            Create Group
          </button>
        </div>
      }
      bodyClassName="flex-1 overflow-y-auto p-5 space-y-5 bg-surface-subtle/50"
    >
      {/* ── Basic Info Card ── */}
      <div className="bg-surface border border-line-alt/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-1.5 border-b border-line-subtle-alt pb-3">
          <h3 className="text-xs font-bold text-fg uppercase tracking-wider">
            Group Information
          </h3>
          <InfoTooltip content="Basic identity and guidelines for this group conversation" />
        </div>

        {/* Chat Name */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-fg-secondary">
              Group Name <span className="text-danger-fg-500">*</span>
            </label>
            <InfoTooltip content="The visible display title for all team members and clients in this channel" />
          </div>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Oncology Clinical Pathway, Wellness Circle"
            className="w-full text-xs p-2.5 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand text-fg"
          />
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-fg-secondary">
              Description
            </label>
            <InfoTooltip content="State the objective, operating hours, and guidelines for participants" />
          </div>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="State the purpose and scope of this conversation group..."
            className="w-full text-xs p-2.5 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand text-fg resize-none"
          />
        </div>
      </div>

      {/* ── Access Permissions Card ── */}
      <div className="bg-surface border border-line-alt/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-1.5 border-b border-line-subtle-alt pb-3">
          <h3 className="text-xs font-bold text-fg uppercase tracking-wider">
            Access Permissions
          </h3>
          <InfoTooltip content="Role-based permissions governing member addition and message posting rights" />
        </div>

        {/* Who Can Add Members */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-fg-secondary">
              Who Can Add Members
            </label>
            <InfoTooltip content="Define whether any member can invite colleagues or only designated administrators" />
          </div>
          <div className="relative">
            <select
              value={whoCanAddMembers}
              onChange={(e) => setWhoCanAddMembers(e.target.value as any)}
              className="w-full text-xs p-2.5 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand text-fg cursor-pointer appearance-none pr-8 font-medium"
            >
              <option value="moderators">Group Admin</option>
              <option value="all">Anyone in the group</option>
            </select>
            <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Who Can Send Messages */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-fg-secondary">
              Who Can Send Messages
            </label>
            <InfoTooltip content="Define who has permission to post messages in this channel" />
          </div>
          <div className="relative">
            <select
              value={whoCanPost}
              onChange={(e) => setWhoCanPost(e.target.value as any)}
              className="w-full text-xs p-2.5 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand text-fg cursor-pointer appearance-none pr-8 font-medium"
            >
              <option value="moderators">Group Admin</option>
              <option value="all">Anyone in the group</option>
            </select>
            <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* ── Add Members Selection Card with Two Toggles: Contacts & Team Member ── */}
      <div className="bg-surface border border-line-alt/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-1.5 border-b border-line-subtle-alt pb-3">
          <h3 className="text-xs font-bold text-fg uppercase tracking-wider">
            {isTeamChat ? `Select Team Members (${selectedTeamCount})` : `Add Members (${selectedMembers.length})`}
          </h3>
          <InfoTooltip content={isTeamChat ? "Select team members to include in this internal team group channel." : "Select contacts and team members. Toggle moderator status for team members."} />
        </div>

        {/* Two Toggles: Contacts and Team Member (Hidden in Team Chat — internal members only) */}
        {!isTeamChat && (
          <div className="flex items-center p-1 bg-surface-muted rounded-xl">
            <button
              type="button"
              onClick={() => setMemberTab("contacts")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                memberTab === "contacts"
                  ? "bg-surface text-fg shadow-2xs"
                  : "text-fg-tertiary hover:text-fg"
              }`}
            >
              <span>Contacts</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  memberTab === "contacts" ? "bg-surface-muted text-fg-soft" : "bg-surface-strong/60 text-fg-muted"
                }`}
              >
                {selectedContactCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMemberTab("team")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                memberTab === "team"
                  ? "bg-surface text-fg shadow-2xs"
                  : "text-fg-tertiary hover:text-fg"
              }`}
            >
              <span>Team Member</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  memberTab === "team" ? "bg-surface-muted text-fg-soft" : "bg-surface-strong/60 text-fg-muted"
                }`}
              >
                {selectedTeamCount}
              </span>
            </button>
          </div>
        )}

        {/* Member Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            placeholder={
              memberTab === "contacts"
                ? "Search contacts by name or phone..."
                : "Search team members by name or role..."
            }
            className="w-full text-xs pl-8 pr-3 py-2 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand text-fg"
          />
        </div>

        {/* Candidate List */}
        <div className="max-h-60 overflow-y-auto divide-y divide-line-subtle-alt border border-line-subtle-alt rounded-xl">
          {filteredCandidates.map((cand) => {
            const isMember = selectedMembers.includes(cand.id);
            const isMod = selectedModerators.includes(cand.id);
            const isOwner = cand.id === "usr-admin-1";

            return (
              <div
                key={cand.id}
                className="p-2.5 px-3 flex items-center justify-between hover:bg-surface-subtle/70 transition-colors"
              >
                <div
                  onClick={() => toggleMember(cand.id)}
                  className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                >
                  <div
                    className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                      isMember
                        ? "bg-emphasis border-emphasis text-fg-on-emphasis"
                        : "border-line-strong-alt bg-surface"
                    }`}
                  >
                    {isMember && <Check className="w-3 h-3" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-fg truncate">
                      {cand.name} {isOwner && "(Owner)"}
                    </p>
                    <p className="text-[11px] text-fg-muted font-normal truncate">
                      {cand.role}
                    </p>
                  </div>
                </div>

                {memberTab === "team" && isMember && !isOwner && (
                  <Tooltip content={isMod ? "Revoke moderator rights" : "Promote to moderator"}>
                    <button
                      type="button"
                      onClick={() => toggleModerator(cand.id)}
                      className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                        isMod
                          ? "bg-surface-muted border-line-strong text-fg-soft"
                          : "border-line-alt text-fg-subtle hover:text-fg-secondary hover:bg-surface-subtle"
                      }`}
                    >
                      {isMod ? "Moderator" : "Make Moderator"}
                    </button>
                  </Tooltip>
                )}
              </div>
            );
          })}

          {filteredCandidates.length === 0 && (
            <div className="p-4 text-center text-xs text-fg-subtle">
              No {memberTab === "contacts" ? "contacts" : "team members"} match "{memberSearch}"
            </div>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
