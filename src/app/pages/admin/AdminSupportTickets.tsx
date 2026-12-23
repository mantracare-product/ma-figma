import React, { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, Clock, Eye, Inbox, Send, Ticket } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import AdminOrgDetailDrawer from "../../components/admin/AdminOrgDetailDrawer";
import MetricCapsuleRow from "../../components/ui/MetricCapsuleRow";
import { useAuth } from "../../context/AuthContext";
import {
  useSupportTickets,
  type SupportTicket,
  type SupportTicketStatus,
  type SupportTicketType,
} from "../../../lib/supportStore";

const STATUS_BADGE_STYLES: Record<SupportTicketStatus, string> = {
  Open: "bg-primary-50 text-primary-fg-700 border-primary-200/80",
  "In Progress": "bg-warning-50 text-warning-fg-700 border-warning-200/80",
  Resolved: "bg-success-50 text-success-fg-700 border-success-200/80",
};

export default function AdminSupportTickets({
  embedded = false,
  supportSwitcher,
}: {
  embedded?: boolean;
  supportSwitcher?: React.ReactNode;
} = {}) {
  const { user } = useAuth();
  const { tickets, setStatus, addReply } = useSupportTickets();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | SupportTicketStatus>("All");
  const [typeFilter, setTypeFilter] = useState<"All" | SupportTicketType>("All");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [orgDrawerTarget, setOrgDrawerTarget] = useState<{ orgId?: string; orgName?: string } | null>(null);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  const ticketMetrics = useMemo(() => {
    const total = tickets.length;
    const open = tickets.filter((t) => t.status === "Open").length;
    const inProgress = tickets.filter((t) => t.status === "In Progress").length;
    const resolved = tickets.filter((t) => t.status === "Resolved").length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return { total, open, inProgress, resolved, resolutionRate };
  }, [tickets]);

  const rowActions: TableRowAction<SupportTicket>[] = [
    {
      label: "View & Reply",
      icon: <Eye className="w-3.5 h-3.5" />,
      onClick: (t) => setSelectedTicketId(t.id),
    },
    {
      label: "Mark Open",
      icon: <Inbox className="w-3.5 h-3.5" />,
      disabled: (t) => t.status === "Open" || t.status === "Resolved",
      onClick: (t) => {
        setStatus(t.id, "Open");
        toast.success(`${t.ticketCode} marked as Open`);
      },
    },
    {
      label: "Mark In Progress",
      icon: <Clock className="w-3.5 h-3.5" />,
      disabled: (t) => t.status === "In Progress" || t.status === "Resolved",
      onClick: (t) => {
        setStatus(t.id, "In Progress");
        toast.success(`${t.ticketCode} marked as In Progress`);
      },
    },
  ];

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (typeFilter !== "All" && t.type !== typeFilter) return false;
      if (!q) return true;
      return (
        t.ticketCode.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.organizationName.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, typeFilter, searchQuery]);

  const columns: TableColumn<SupportTicket>[] = [
    {
      id: "ticketCode",
      header: "Ticket ID",
      width: "120px",
      render: (t) => (
        <span className="font-mono text-xs font-bold text-fg-soft">{t.ticketCode}</span>
      ),
    },
    {
      id: "subject",
      header: "Subject",
      width: "28%",
      render: (t) => (
        <span className="text-xs font-semibold text-fg truncate block max-w-[300px]">
          {t.subject}
        </span>
      ),
    },
    {
      id: "type",
      header: "Type",
      width: "140px",
      render: (t) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted text-fg-secondary border border-line/80 whitespace-nowrap">
          {t.type}
        </span>
      ),
    },
    {
      id: "organizationName",
      header: "Organization",
      width: "180px",
      render: (t) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOrgDrawerTarget({ orgId: t.organizationId, orgName: t.organizationName });
          }}
          className="text-xs font-semibold text-brand-fg hover:underline truncate block text-left cursor-pointer"
          title={`View ${t.organizationName} details`}
        >
          {t.organizationName}
        </button>
      ),
    },
    {
      id: "raisedByName",
      header: "Raised By",
      width: "150px",
      render: (t) => (
        <span className="text-xs text-fg-tertiary truncate block">{t.raisedByName}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      width: "120px",
      render: (t) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
            STATUS_BADGE_STYLES[t.status]
          }`}
        >
          {t.status}
        </span>
      ),
    },
    {
      id: "createdAt",
      header: "Created",
      width: "130px",
      render: (t) => (
        <span className="text-xs font-medium text-fg-tertiary-alt tabular-nums whitespace-nowrap">
          {new Date(t.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
          })}
        </span>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <div className="w-full px-6 pt-5 space-y-5">
        {!embedded && (
          <PageHeader
            title="Support Tickets"
            subtitle="Manage support tickets raised from the AI Assistant across all organizations."
          />
        )}

        <PageTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by Ticket ID, subject, or organization..."
          leftElement={
            <div className="flex items-center gap-2 flex-wrap">
              {supportSwitcher}
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="appearance-none h-[34px] pl-3 pr-7 rounded-xl border border-line bg-surface text-xs font-semibold text-fg-secondary outline-none cursor-pointer hover:border-line-strong"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="All">Status: All</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="appearance-none h-[34px] pl-3 pr-7 rounded-xl border border-line bg-surface text-xs font-semibold text-fg-secondary outline-none cursor-pointer hover:border-line-strong"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="All">Type: All</option>
                  <option value="Feature Request">Feature Request</option>
                  <option value="Complaint">Complaint</option>
                  <option value="Enquiry">Enquiry</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          }
          onClearAllFilters={() => {
            setStatusFilter("All");
            setTypeFilter("All");
            setSearchQuery("");
          }}
        />

        {/* KPI Capsules (after PageTopBar) */}
        <MetricCapsuleRow
          items={[
            {
              label: "TOTAL TICKETS",
              value: ticketMetrics.total,
              subLabel: "all time",
              icon: <Ticket className="w-3.5 h-3.5" />,
            },
            {
              label: "OPEN",
              value: ticketMetrics.open,
              subLabel: "awaiting action",
              icon: <Inbox className="w-3.5 h-3.5" />,
              valueColor: ticketMetrics.open > 0 ? "#2563EB" : undefined,
            },
            {
              label: "IN PROGRESS",
              value: ticketMetrics.inProgress,
              subLabel: "being handled",
              icon: <Clock className="w-3.5 h-3.5" />,
              valueColor: ticketMetrics.inProgress > 0 ? "#B45309" : undefined,
            },
            {
              label: "RESOLVED",
              value: ticketMetrics.resolved,
              subLabel: `${ticketMetrics.resolutionRate}% rate`,
              icon: <CheckCircle2 className="w-3.5 h-3.5" />,
              valueColor: "#15803D",
            },
          ]}
        />

        <TableComponent<SupportTicket>
          data={filteredTickets}
          columns={columns}
          getRowId={(t) => t.id}
          onRowClick={(t) => setSelectedTicketId(t.id)}
          rowActions={rowActions}
          enableSelection={false}
          defaultRowsPerPage={20}
          emptyMessage="No support tickets found."
          tableId="admin-support-tickets-table"
        />
      </div>

      {/* Ticket Detail Right-Side Drawer */}
      <DrawerShell
        isOpen={Boolean(selectedTicket)}
        onClose={() => {
          setSelectedTicketId(null);
          setReplyText("");
        }}
        title={selectedTicket ? `${selectedTicket.ticketCode}: ${selectedTicket.subject}` : "Ticket"}
        subtitle={
          selectedTicket
            ? `${selectedTicket.organizationName} · Raised by ${selectedTicket.raisedByName}`
            : undefined
        }
        icon={<Ticket className="w-4 h-4 text-brand-fg" />}
        width="max-w-lg"
      >
        {selectedTicket && (
          <div className="space-y-3.5">
            <div className="bg-surface rounded-lg border border-line p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                  Ticket Status
                </span>
                {selectedTicket.status === "Resolved" ? (
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border ${STATUS_BADGE_STYLES.Resolved}`}
                  >
                    Resolved
                  </span>
                ) : (
                  <select
                    value={selectedTicket.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as "Open" | "In Progress";
                      setStatus(selectedTicket.id, nextStatus);
                      toast.success(`${selectedTicket.ticketCode} marked as ${nextStatus}`);
                    }}
                    className="h-9 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-soft outline-none focus:border-brand cursor-pointer"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                  </select>
                )}
              </div>

              {selectedTicket.resolutionFeedback && (
                <div className="pt-2 border-t border-line-subtle flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-fg-secondary">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        selectedTicket.resolutionFeedback.decision === "resolved"
                          ? "text-success-fg-600"
                          : "text-warning-fg-600"
                      }`}
                    />
                    {selectedTicket.resolutionFeedback.decision === "resolved"
                      ? "Marked resolved by user"
                      : "User said the issue is not resolved"}
                  </span>
                  <span className="text-[11px] text-fg-muted tabular-nums shrink-0">
                    {new Date(selectedTicket.resolutionFeedback.respondedAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-surface rounded-lg border border-line p-4 space-y-3.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                  Subject
                </p>
                <p className="text-sm font-bold text-fg mt-1">{selectedTicket.subject}</p>
              </div>

              <div className="grid grid-cols-2 gap-3.5 text-xs">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                    Type
                  </p>
                  <p className="font-semibold text-fg-soft mt-1">{selectedTicket.type}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                    Organization
                  </p>
                  <p className="font-semibold text-fg-soft mt-1">
                    {selectedTicket.organizationName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                    Raised By
                  </p>
                  <p className="font-semibold text-fg-soft mt-1">
                    {selectedTicket.raisedByName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                    Created
                  </p>
                  <p className="font-mono font-medium text-fg-secondary mt-1 tabular-nums">
                    {new Date(selectedTicket.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-line-subtle">
                <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                  Issue Raised
                </p>
                <p className="text-xs text-fg-secondary leading-relaxed whitespace-pre-wrap mt-1.5">
                  {selectedTicket.body}
                </p>
              </div>
            </div>

            {/* Reply Section */}
            <div className="bg-surface rounded-lg border border-line p-4 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                Conversation &amp; Reply
              </p>

              {selectedTicket.replies && selectedTicket.replies.length > 0 && (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {selectedTicket.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        reply.senderType === "team"
                          ? "bg-surface-subtle border-line/90"
                          : "bg-primary-50/50 border-primary-200/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-fg">
                          {reply.senderType === "team" ? "Support Desk" : reply.senderName}
                        </span>
                        <span className="text-[11px] text-fg-subtle tabular-nums">
                          {new Date(reply.createdAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-fg-secondary leading-relaxed whitespace-pre-wrap">
                        {reply.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  addReply(selectedTicket.id, {
                    senderType: "team",
                    senderId: user?.id || "support-desk",
                    senderName: "Support Desk",
                    message: replyText,
                  });
                  setReplyText("");
                  toast.success("Reply sent to user");
                }}
                className="space-y-2.5"
              >
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply as Support Desk..."
                  className="w-full p-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-brand resize-y"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!replyText.trim()}
                    className="px-4 py-2 rounded-lg bg-emphasis-soft-alt3 hover:bg-emphasis-soft disabled:opacity-40 text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Reply</span>
                  </button>
                </div>
              </form>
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
