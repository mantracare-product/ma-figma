import React, { useEffect, useMemo, useState } from "react";
import { Edit2, Plus, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import PageTopBar from "../../../../components/layout/PageTopBar";
import { TableComponent, type TableColumn } from "../../../../components/ui/TableComponent";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import { useTeamMembers } from "../../../../../lib/teamStore";
import {
  M4_HPR_EVENT,
  deleteMemberHprRecord,
  formatHprStatusLabel,
  getAllMemberHprRecords,
  type MemberHprRecord,
} from "../../../../../lib/abdm/m4Registry";
import MemberHprDrawer from "../../../../components/abdm/MemberHprDrawer";

interface AbdmHprSectionProps {
  orgId: string;
}

interface HprRow {
  memberId: string;
  name: string;
  role: string;
  hprId: string;
  category: string;
  status: string;
  record: MemberHprRecord;
}

export default function AbdmHprSection({ orgId }: AbdmHprSectionProps) {
  const { teamMembers } = useTeamMembers();
  const [hprTick, setHprTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onUpdate = () => setHprTick((t) => t + 1);
    window.addEventListener(M4_HPR_EVENT, onUpdate);
    return () => window.removeEventListener(M4_HPR_EVENT, onUpdate);
  }, []);

  const rows = useMemo<HprRow[]>(() => {
    const map = getAllMemberHprRecords(orgId);
    const out: HprRow[] = [];
    for (const [memberId, rec] of Object.entries(map)) {
      if (!rec) continue;
      const member = teamMembers.find((m) => String(m.id) === String(memberId));
      if (member && member.status === false) continue;
      const hprId = rec.hprId || rec.hpid || "";
      if (!hprId && rec.hprStatus === "not_linked") continue;
      out.push({
        memberId,
        name: member?.name || memberId,
        role: member?.role || "Member",
        hprId: hprId || "Pending",
        category: rec.profile?.category || "Doctor",
        status: rec.hprStatus || (hprId ? "hpid_linked" : "not_linked"),
        record: rec,
      });
    }
    return out;
  }, [orgId, teamMembers, hprTick]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q) ||
        r.hprId.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const columns: TableColumn<HprRow>[] = [
    {
      id: "name",
      key: "name",
      header: "Name",
      accessorKey: "name",
      render: (r) => <span className="text-xs font-semibold text-fg">{r.name}</span>,
    },
    {
      id: "role",
      key: "role",
      header: "Role",
      accessorKey: "role",
      render: (r) => <span className="text-xs text-fg-secondary">{r.role}</span>,
    },
    {
      id: "hprId",
      key: "hprId",
      header: "HPR ID / HPID",
      accessorKey: "hprId",
      render: (r) => <span className="text-xs font-mono text-fg">{r.hprId}</span>,
    },
    {
      id: "category",
      key: "category",
      header: "Category",
      accessorKey: "category",
      render: (r) => <span className="text-xs text-fg-secondary">{r.category}</span>,
    },
    {
      id: "status",
      key: "status",
      header: "Status",
      accessorKey: "status",
      render: (r) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
          {formatHprStatusLabel(r.status)}
        </span>
      ),
    },
  ];

  return (
    <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
      <div className="flex items-center gap-1.5">
        <UserCheck className="w-4 h-4 text-fg-secondary" />
        <h4 className="text-xs font-bold uppercase tracking-wider text-fg">
          HPR (Healthcare Professionals)
        </h4>
        <InfoTooltip text="Link or create Healthcare Professionals Registry (HPR / HPID) IDs for team members." />
      </div>

      <PageTopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by name or HPR ID..."
        primaryAction={{
          label: "Add HPR",
          onClick: () => {
            setEditingMemberId(undefined);
            setDrawerOpen(true);
          },
          icon: <Plus className="w-3.5 h-3.5" />,
        }}
      />

      <TableComponent
        columns={columns}
        data={filteredRows}
        actionIcon="menu"
        rowActions={[
          {
            label: "Manage HPR",
            icon: <Edit2 className="w-3.5 h-3.5" />,
            onClick: (r) => {
              setEditingMemberId(r.memberId);
              setDrawerOpen(true);
            },
          },
          {
            label: "Unlink",
            icon: <Trash2 className="w-3.5 h-3.5" />,
            isDanger: true,
            onClick: (r) => {
              deleteMemberHprRecord(orgId, r.memberId);
              toast.success(`Unlinked HPR for ${r.name}.`);
            },
          },
        ]}
        pagination={true}
        defaultRowsPerPage={5}
        emptyMessage='No HPR profiles linked yet. Click "+ Add HPR" to link or create one.'
        tableId="abdm-hpr-table"
      />

      <MemberHprDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        orgId={orgId}
        initialMemberId={editingMemberId}
      />
    </div>
  );
}
