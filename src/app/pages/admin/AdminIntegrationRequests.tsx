import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, Plug, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { TableColumn } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import MetricCapsuleRow from "../../components/ui/MetricCapsuleRow";
import AdminOrgDetailDrawer from "../../components/admin/AdminOrgDetailDrawer";
import { useAuth } from "../../context/AuthContext";
import { getStoredAdminUsers } from "./AdminUserManagement";
import { addNotification } from "../../../lib/notificationsStore";
import { recordAuditLog } from "../../../lib/auditLogsStore";
import {
  INTEGRATION_REQUESTS_EVENT,
  REQUEST_STATUSES,
  STATUS_LABEL,
  adminListIntegrationRequests,
  adminUpdateIntegrationRequest,
  countOrgsRequestingIntegration,
  type IntegrationRequest,
  type RequestStatus,
} from "../../../lib/integrationRequestsStore";

const CHIP: Record<RequestStatus, string> = {
  new: "bg-surface-muted text-fg-secondary border-line",
  in_review: "bg-warning-50 text-warning-fg-700 border-warning-200/80",
  planned: "bg-primary-50 text-primary-fg-700 border-primary-200/80",
  live: "bg-success-50 text-success-fg-700 border-success-200/80",
  declined: "bg-accent-rose-50 text-accent-rose-fg-700 border-accent-rose-200/80",
};

const Chip = ({ status }: { status: RequestStatus }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${CHIP[status]}`}>{STATUS_LABEL[status]}</span>
);

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function AdminIntegrationRequests({
  embedded = false,
  supportSwitcher,
}: {
  embedded?: boolean;
  supportSwitcher?: React.ReactNode;
} = {}) {
  const { user } = useAuth();
  const adminName = user?.name || "Admin";
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "all">("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [openId, setOpenId] = useState<string | null>(null);
  const [orgDrawerTarget, setOrgDrawerTarget] = useState<{ orgId?: string; orgName?: string } | null>(null);

  // drawer form state
  const [status, setStatus] = useState<RequestStatus>("new");
  const [assignedTo, setAssignedTo] = useState("");
  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState("");

  useEffect(() => {
    const bump = () => setRevision((r) => r + 1);
    window.addEventListener(INTEGRATION_REQUESTS_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(INTEGRATION_REQUESTS_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  // Table does its own pagination, so load the full filtered set.
  const items = useMemo(
    () => adminListIntegrationRequests({ search, status: statusFilter, sort, page: 1, pageSize: 100000 }).items,
    [search, statusFilter, sort, revision]
  );
  const selected = useMemo(() => items.find((r) => r.id === openId) || adminListIntegrationRequests({ pageSize: 100000 }).items.find((r) => r.id === openId) || null, [items, openId, revision]);
  const admins = useMemo(() => getStoredAdminUsers().filter((u) => u.status !== "Suspended"), []);

  useEffect(() => {
    if (!selected) return;
    setStatus(selected.status);
    setAssignedTo(selected.assignedTo || "");
    setReply(selected.adminNote || "");
    setInternal(selected.internalNote || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  const save = () => {
    if (!selected) return;
    try {
      const { request, notifyClient } = adminUpdateIntegrationRequest(
        selected.id,
        { status, assignedTo, adminNote: reply, internalNote: internal },
        adminName
      );
      if (notifyClient) {
        // In-app notification to the requester (email delivery needs a backend mailer).
        addNotification({
          type: "system",
          title: `Update on your integration request: ${request.integrationName}`,
          message: `Status: ${STATUS_LABEL[request.status]}${request.adminNote ? ` · ${request.adminNote.slice(0, 120)}` : ""}`,
          link: "/settings/integrations",
          module: "integrations",
        });
      }
      recordAuditLog({
        actorId: user?.id || "admin",
        actorName: adminName,
        actorEmail: user?.email || "",
        actorRole: String(user?.role || "Admin"),
        action: "updated",
        module: "Integration Requests",
        entityType: "IntegrationRequest",
        entityId: request.id,
        targetName: request.integrationName,
        summary: `Updated integration request "${request.subject}" (${STATUS_LABEL[request.status]})`,
        before: { status: selected.status },
        after: { status: request.status, assignedTo: request.assignedTo || null },
      });
      toast.success(notifyClient ? "Saved. The client has been notified." : "Changes saved");
      setOpenId(null);
    } catch (e: any) {
      toast.error(e?.message || "Could not save changes");
    }
  };

  const columns: TableColumn<IntegrationRequest>[] = [
    { id: "subject", header: "SUBJECT", width: "24%", render: (r) => <span className="text-xs font-semibold text-fg truncate block max-w-[280px]">{r.subject}</span> },
    { id: "integration", header: "INTEGRATION", width: "14%", render: (r) => <span className="text-xs font-medium text-fg-secondary">{r.integrationName}</span> },
    {
      id: "org",
      header: "ORGANIZATION",
      width: "15%",
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOrgDrawerTarget({ orgId: r.orgId, orgName: r.orgName || r.orgId });
          }}
          className="text-xs font-semibold text-brand-fg hover:underline text-left cursor-pointer"
          title={`View ${r.orgName || r.orgId} details`}
        >
          {r.orgName || r.orgId}
        </button>
      ),
    },
    { id: "by", header: "REQUESTED BY", width: "15%", render: (r) => <span className="text-xs text-fg-secondary">{r.requestedBy.name}</span> },
    { id: "date", header: "DATE", width: "10%", render: (r) => <span className="text-xs tabular-nums text-fg-tertiary">{fmtDate(r.createdAt)}</span> },
    { id: "status", header: "STATUS", width: "10%", render: (r) => <Chip status={r.status} /> },
    { id: "assigned", header: "ASSIGNED TO", width: "12%", render: (r) => <span className="text-xs text-fg-tertiary">{admins.find((a) => a.id === r.assignedTo)?.name || "—"}</span> },
  ];

  const orgsCount = selected ? countOrgsRequestingIntegration(selected.integrationName) : 0;
  const sel = "appearance-none h-[34px] pl-3 pr-7 rounded-xl border border-line bg-surface text-xs font-semibold text-fg-secondary outline-none cursor-pointer hover:border-line-strong";
  const field = "w-full px-3 py-2 bg-surface border border-line rounded-xl text-sm outline-none focus:border-brand";

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <div className="w-full px-6 pt-5 space-y-5">
        {!embedded && (
          <PageHeader title="Integration Requests" subtitle="Integrations requested by organizations. Review, reply, and track status." />
        )}

        <PageTopBar
          searchQuery={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search subject, integration, or organization..."
          leftElement={
            <div className="flex items-center gap-2 flex-wrap">
              {supportSwitcher}
              <div className="relative">
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className={sel} style={{ fontFamily: "Outfit, sans-serif" }}>
                  <option value="all">Status: All</option>
                  {REQUEST_STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <div className="relative">
                <select value={sort} onChange={(e) => setSort(e.target.value as any)} className={sel} style={{ fontFamily: "Outfit, sans-serif" }}>
                  <option value="newest">Date: Newest</option>
                  <option value="oldest">Date: Oldest</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          }
          onClearAllFilters={() => {
            setSearch("");
            setStatusFilter("all");
            setSort("newest");
          }}
        />

        <MetricCapsuleRow
          items={[
            {
              label: "TOTAL REQUESTS",
              value: items.length,
              subLabel: "filtered",
              icon: <Plug className="w-3.5 h-3.5" />,
            },
            {
              label: "NEW",
              value: items.filter((r) => r.status === "new").length,
              subLabel: "pending review",
              icon: <Sparkles className="w-3.5 h-3.5" />,
              valueColor: "#2563EB",
            },
            {
              label: "IN REVIEW / PLANNED",
              value: items.filter((r) => r.status === "in_review" || r.status === "planned").length,
              subLabel: "active",
              icon: <Clock className="w-3.5 h-3.5" />,
              valueColor: "#B45309",
            },
            {
              label: "LIVE",
              value: items.filter((r) => r.status === "live").length,
              subLabel: "shipped",
              icon: <CheckCircle2 className="w-3.5 h-3.5" />,
              valueColor: "#15803D",
            },
          ]}
        />

        <TableComponent<IntegrationRequest>
          data={items}
          columns={columns}
          getRowId={(r) => r.id}
          onRowClick={(r) => setOpenId(r.id)}
          rowActions={[{ label: "Open", onClick: (r) => setOpenId(r.id) }]}
          enableSelection={false}
          defaultRowsPerPage={20}
          emptyMessage="No integration requests yet."
          tableId="admin-integration-requests-table"
        />
      </div>

      <DrawerShell
        isOpen={Boolean(selected)}
        onClose={() => setOpenId(null)}
        title={selected?.subject || "Integration request"}
        subtitle={selected ? `${selected.integrationName} · ${selected.orgName || selected.orgId}` : undefined}
        headerRight={selected ? <Chip status={selected.status} /> : undefined}
        icon={<Plug className="w-4 h-4 text-brand-fg" />}
        width="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button type="button" onClick={() => setOpenId(null)} className="px-4 py-2 border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt2 hover:bg-surface-subtle cursor-pointer">
              Close
            </button>
            <button type="button" onClick={save} className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold cursor-pointer">
              Save changes
            </button>
          </div>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="bg-surface rounded-lg border border-line p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3.5">
                <div><p className="m-0 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Integration</p><p className="m-0 mt-1 font-semibold text-fg-soft">{selected.integrationName}</p></div>
                <div><p className="m-0 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Organization</p><p className="m-0 mt-1 font-semibold text-fg-soft">{selected.orgName || selected.orgId}</p></div>
                <div><p className="m-0 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Requested by</p><p className="m-0 mt-1 font-semibold text-fg-soft">{selected.requestedBy.name}</p><p className="m-0 text-fg-muted">{selected.requestedBy.email}</p></div>
                <div><p className="m-0 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Submitted</p><p className="m-0 mt-1 font-semibold text-fg-soft tabular-nums">{fmtDate(selected.createdAt)}</p></div>
              </div>
              {orgsCount > 1 && (
                <p className="m-0 text-[11px] font-semibold text-primary-fg-700 bg-primary-50 border border-primary-100 rounded-lg px-3 py-1.5">Requested by {orgsCount} organizations</p>
              )}
              <div className="pt-2.5 border-t border-line-subtle">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Why they need it</p>
                <p className="m-0 mt-1.5 text-fg-secondary leading-relaxed whitespace-pre-wrap">{selected.reason}</p>
              </div>
              {selected.resources.length > 0 && (
                <div className="pt-2.5 border-t border-line-subtle">
                  <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">Resources</p>
                  <ul className="m-0 mt-1.5 pl-4">
                    {selected.resources.map((r, i) => (
                      <li key={i}>
                        <a href={r.url} target="_blank" rel="noopener noreferrer" {...(r.type === "file" ? { download: r.name } : {})} className="text-primary-fg-700-alt hover:underline break-all">{r.name}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="bg-surface rounded-lg border border-line p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-fg-secondary mb-1">Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as RequestStatus)} className={field}>
                    {REQUEST_STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-fg-secondary mb-1">Assign to</label>
                  <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className={field}>
                    <option value="">Unassigned</option>
                    {admins.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-fg-secondary mb-1">Reply to client (visible to them)</label>
                <textarea rows={3} value={reply} onChange={(e) => setReply(e.target.value)} className={field} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-fg-secondary mb-1">Internal note (admin only)</label>
                <textarea rows={3} value={internal} onChange={(e) => setInternal(e.target.value)} className={field} />
              </div>
            </div>

            <div className="bg-surface rounded-lg border border-line p-4">
              <p className="m-0 mb-2 text-[11px] font-bold uppercase tracking-wider text-fg-muted">History</p>
              <ol className="m-0 p-0 list-none space-y-1.5">
                {[...selected.statusHistory].reverse().map((h, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2"><Chip status={h.status} /><span className="text-fg-muted">by {h.by}</span></span>
                    <span className="tabular-nums text-fg-muted">{new Date(h.at).toLocaleString()}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </DrawerShell>

      <AdminOrgDetailDrawer
        isOpen={Boolean(orgDrawerTarget)}
        onClose={() => setOrgDrawerTarget(null)}
        orgId={orgDrawerTarget?.orgId}
        orgName={orgDrawerTarget?.orgName}
      />
    </div>
  );
}
