import React, { useState, useRef, useEffect } from "react";
import { User, ChevronDown, Check, Plus, UserCheck, UserPlus, ArrowLeft, Search } from "lucide-react";
import { TeamMember, useTeamMembers } from "../../../lib/teamStore";
import AddTeamMemberDrawer from "../team/AddTeamMemberDrawer";
import { toast } from "sonner";

export interface TargetUserDropdownProps {
  selectedUserId: string | number;
  onSelectUser: (userId: string | number) => void;
  className?: string;
}

export default function TargetUserDropdown({
  selectedUserId,
  onSelectUser,
  className = "",
}: TargetUserDropdownProps) {
  const {
    bookableMembers,
    nonBookableMembers,
    enableBooking,
    enableMultipleBooking,
  } = useTeamMembers();

  const [isOpen, setIsOpen] = useState(false);
  // view: "list" | "choose-existing"
  const [dropdownView, setDropdownView] = useState<"list" | "choose-existing">("list");
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<(string | number)[]>([]);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setDropdownView("list");
        setSearchQuery("");
        setSelectedMemberIds([]);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const selectedUser =
    bookableMembers.find((u) => String(u.id) === String(selectedUserId)) ||
    bookableMembers[0];

  const handleSelect = (userId: string | number) => {
    onSelectUser(userId);
    setIsOpen(false);
    setDropdownView("list");
    setSearchQuery("");
  };

  const handleEnableExisting = (member: TeamMember) => {
    enableBooking(member.id);
    onSelectUser(member.id);
    toast.success(`${member.name} is now enabled for appointments`);
    setIsOpen(false);
    setDropdownView("list");
    setSearchQuery("");
    setSelectedMemberIds([]);
  };

  const handleEnableSelected = () => {
    if (selectedMemberIds.length === 0) return;
    if (enableMultipleBooking) {
      enableMultipleBooking(selectedMemberIds);
    } else {
      selectedMemberIds.forEach((id) => enableBooking(id));
    }
    onSelectUser(selectedMemberIds[0]);
    toast.success(`${selectedMemberIds.length} team member(s) enabled for appointments`);
    setSelectedMemberIds([]);
    setIsOpen(false);
    setDropdownView("list");
    setSearchQuery("");
  };

  const toggleSelectMember = (id: string | number) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleNewMemberCreated = (newMember: TeamMember) => {
    onSelectUser(newMember.id);
    setIsOpen(false);
    setDropdownView("list");
  };

  const filteredBookable = bookableMembers.filter((m) =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredNonBookable = nonBookableMembers.filter((m) =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className={`relative ${className}`} ref={dropdownRef}>
        {/* Trigger Button */}
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen);
            setDropdownView("list");
            setSearchQuery("");
          }}
          className="w-full sm:w-auto min-w-[250px] max-w-[340px] flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold bg-surface border border-line rounded-xl hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-primary/20 text-fg-soft transition-all shadow-2xs cursor-pointer text-left"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-5 h-5 rounded-full bg-surface-muted flex items-center justify-center text-fg-muted shrink-0">
              <User className="w-3 h-3" />
            </div>
            <span className="truncate">
              {selectedUser ? selectedUser.name : "Select Team Member"}
            </span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform duration-150 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dropdown Menu */}
        {isOpen && (
          <div
            className="absolute left-0 top-full mt-1.5 w-full sm:w-[320px] bg-surface rounded-2xl border border-line/90 shadow-xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {/* VIEW 1: Available Team Members List */}
            {dropdownView === "list" && (
              <>
                <div className="p-2.5 border-b border-line-subtle bg-surface-subtle/50">
                  <div className="text-[11px] font-bold text-fg-muted uppercase tracking-wider px-1 mb-1.5">
                    Available Team Members
                  </div>
                  {bookableMembers.length > 5 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search team members..."
                        className="w-full pl-8 pr-2.5 py-1 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:border-primary text-fg-soft"
                      />
                    </div>
                  )}
                </div>

                <div className="max-h-[220px] overflow-y-auto p-1.5 space-y-0.5">
                  {filteredBookable.length === 0 ? (
                    <div className="p-3 text-center text-xs text-fg-subtle">
                      No matching team members
                    </div>
                  ) : (
                    filteredBookable.map((member) => {
                      const isSelected = String(member.id) === String(selectedUser?.id);
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => handleSelect(member.id)}
                          className={`w-full flex items-center justify-between p-2 rounded-xl text-left transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-primary-50/80 text-primary font-semibold"
                              : "hover:bg-surface-subtle text-fg-secondary"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-semibold truncate text-fg-soft">
                              {member.name}
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Bottom Action: Add Available Team Member */}
                <div className="p-2 border-t border-line-subtle bg-surface-subtle-alt space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-fg-subtle px-2 py-0.5">
                    Need more providers?
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {/* Option 1: Choose from existing team members */}
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownView("choose-existing");
                        setSearchQuery("");
                        setSelectedMemberIds([]);
                      }}
                      className="w-full px-2.5 py-1.5 text-[11px] font-medium text-fg-secondary hover:text-fg hover:bg-surface-muted rounded-lg transition-colors cursor-pointer text-left"
                    >
                      Choose from available team members
                    </button>

                    {/* Option 2: Add new team member */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddDrawer(true);
                      }}
                      className="w-full px-2.5 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/5 rounded-lg transition-colors cursor-pointer text-left"
                    >
                      + Add new team member
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* VIEW 2: Sub-dropdown of left available team members (who cannot book appointments yet) */}
            {dropdownView === "choose-existing" && (
              <>
                <div className="p-2.5 border-b border-line-subtle bg-surface-subtle/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownView("list");
                        setSearchQuery("");
                        setSelectedMemberIds([]);
                      }}
                      className="p-1 text-fg-muted hover:text-fg-soft hover:bg-surface-strong/60 rounded-lg transition-colors cursor-pointer"
                      title="Back to available list"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="text-xs font-bold text-fg">
                      Enable Existing Member
                    </div>
                  </div>
                  {filteredNonBookable.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedMemberIds.length === filteredNonBookable.length) {
                          setSelectedMemberIds([]);
                        } else {
                          setSelectedMemberIds(filteredNonBookable.map((m) => m.id));
                        }
                      }}
                      className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                    >
                      {selectedMemberIds.length === filteredNonBookable.length
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  )}
                </div>

                {nonBookableMembers.length > 4 && (
                  <div className="p-2 border-b border-line-subtle">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search existing members..."
                        className="w-full pl-8 pr-2.5 py-1 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:border-primary text-fg-soft"
                      />
                    </div>
                  </div>
                )}

                <div className="max-h-[220px] overflow-y-auto p-1.5 space-y-1">
                  {nonBookableMembers.length === 0 ? (
                    <div className="p-4 text-center">
                      <p className="text-xs font-medium text-fg-tertiary">
                        All team members are already enabled!
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAddDrawer(true)}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-fg-on-emphasis bg-primary rounded-xl hover:bg-primary/90 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add New Member
                      </button>
                    </div>
                  ) : filteredNonBookable.length === 0 ? (
                    <div className="p-3 text-center text-xs text-fg-subtle">
                      No matching team members found
                    </div>
                  ) : (
                    filteredNonBookable.map((member) => {
                      const isChecked = selectedMemberIds.includes(member.id);
                      return (
                        <div
                          key={member.id}
                          onClick={() => toggleSelectMember(member.id)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors text-left cursor-pointer border ${
                            isChecked
                              ? "bg-primary-50/60 border-primary-200 text-fg"
                              : "hover:bg-surface-subtle border-transparent text-fg-soft"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}} // handled by parent div onClick
                              className="w-3.5 h-3.5 rounded border-line-strong text-primary focus:ring-primary/20 cursor-pointer accent-primary-600 shrink-0"
                            />
                            {/* Show only name, nothing else */}
                            <span className="text-xs font-semibold text-fg-soft truncate">
                              {member.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEnableExisting(member);
                            }}
                            className="shrink-0 text-[10px] font-semibold text-primary px-2 py-0.5 rounded bg-primary-50 border border-primary-100 hover:bg-primary hover:text-fg-on-emphasis transition-colors cursor-pointer"
                          >
                            Enable
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {filteredNonBookable.length > 0 && (
                  <div className="p-2 border-t border-line-subtle bg-surface-subtle/50">
                    <button
                      type="button"
                      disabled={selectedMemberIds.length === 0}
                      onClick={handleEnableSelected}
                      className="w-full py-1.5 px-3 text-xs font-bold text-fg-on-emphasis bg-primary disabled:bg-surface-strong disabled:text-fg-subtle rounded-xl transition-all cursor-pointer shadow-xs"
                    >
                      Enable Selected {selectedMemberIds.length > 0 ? `(${selectedMemberIds.length})` : ""}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Add New Team Member Drawer with appointment booking pre-checked */}
      <AddTeamMemberDrawer
        isOpen={showAddDrawer}
        onClose={() => setShowAddDrawer(false)}
        initialCanBookAppointments={true}
        onSuccess={handleNewMemberCreated}
      />
    </>
  );
}
