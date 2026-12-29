import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FlaskConical,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import { Modal } from "../ui/Modal";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent, type TableColumn } from "../ui/TableComponent";
import { Button } from "../ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  M3_EVENT,
  advanceM3ClockMinutes,
  checkAndExpireConsents,
  getHiuRequests,
  retryFacilityFetch,
  simulateHiuOutcome,
  type HiuConsentRequest,
  type HiuConsentStatus,
  type HiuSimAction,
} from "../../../lib/abdm/m3Hiu";

export interface HiuRequestLogsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  patientId?: string;
  canRequest?: boolean;
  requestDisabledReason?: string;
  onRequestDocuments?: () => void;
  onRequestAgain: (req: HiuConsentRequest) => void;
}

const STATUS_BADGE: Record<HiuConsentStatus, string> = {
  Requested: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Granted: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  Denied: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  Expired: "bg-surface-muted text-fg-muted border-line-alt",
  Revoked: "bg-rose-500/10 text-rose-600 border-rose-500/20",
};

const ALL_STATUSES: HiuConsentStatus[] = [
  "Requested",
  "Granted",
  "Denied",
  "Expired",
  "Revoked",
];

const fmtDateTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

const latestActivityMs = (req: HiuConsentRequest): number => {
  const last = req.timeline[req.timeline.length - 1];
  const ts = last?.at || req.statusUpdatedAt || req.requestedAt;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
};

export default function HiuRequestLogsDrawer({
  isOpen,
  onClose,
  orgId,
  patientId,
  canRequest = true,
  requestDisabledReason,
  onRequestDocuments,
  onRequestAgain,
}: HiuRequestLogsDrawerProps) {
  const [requests, setRequests] = useState<HiuConsentRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [simExpanded, setSimExpanded] = useState(false);
  const isDev = import.meta.env.DEV;

  const reload = () => {
    checkAndExpireConsents(orgId);
    setRequests(getHiuRequests(orgId, patientId));
  };

  useEffect(() => {
    if (!isOpen) return;
    reload();
    const onUpdate = () => setRequests(getHiuRequests(orgId, patientId));
    window.addEventListener(M3_EVENT, onUpdate);
    return () => window.removeEventListener(M3_EVENT, onUpdate);
  }, [isOpen, orgId, patientId]);

  const sortedFilteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...requests]
      .filter((req) => {
        if (statusFilter !== "All" && req.status !== statusFilter) return false;
        if (q) {
          return (
            req.patientName.toLowerCase().includes(q) ||
            req.abhaAddress.toLowerCase().includes(q) ||
            req.abhaNumber.toLowerCase().includes(q) ||
            req.purpose.toLowerCase().includes(q) ||
            req.requesterName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => latestActivityMs(b) - latestActivityMs(a));
  }, [requests, searchQuery, statusFilter]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) ?? null,
    [requests, selectedRequestId]
  );

  const handleRefreshStatus = (req: HiuConsentRequest) => {
    checkAndExpireConsents(orgId);
    const updated = getHiuRequests(orgId, patientId).find((r) => r.id === req.id);
    reload();
    if (updated?.status === "Expired") {
      toast.info("Consent status updated: expired.");
    } else {
      toast.info(
        `Status is still ${updated?.status ?? req.status}. Waiting for patient response in ABHA app.`
      );
    }
  };

  const handleSim = (req: HiuConsentRequest, action: HiuSimAction) => {
    simulateHiuOutcome(orgId, req.id, action);
    reload();
    toast.success(`Simulated "${action.replace(/_/g, " ")}"`);
  };

  const handleAdvanceClock = (minutes: number, label: string) => {
    advanceM3ClockMinutes(minutes);
    checkAndExpireConsents(orgId);
    reload();
    toast.info(`Simulated clock moved forward ${label}`);
  };

  const columns: TableColumn<HiuConsentRequest>[] = [
    {
      id: "requestedOn",
      key: "requestedOn",
      header: "Requested on",
      render: (req) => (
        <span className="text-xs font-medium text-fg whitespace-nowrap">
          {fmtDateTime(req.requestedAt)}
        </span>
      ),
    },
    {
      id: "patient",
      key: "patient",
      header: "Patient",
      render: (req) => (
        <span className="text-xs font-semibold text-fg whitespace-nowrap">
          {req.patientName}
        </span>
      ),
    },
    {
      id: "purpose",
      key: "purpose",
      header: "Purpose",
      accessorKey: "purpose",
      render: (req) => <span className="text-xs text-fg-secondary">{req.purpose}</span>,
    },
    {
      id: "recordTypes",
      key: "recordTypes",
      header: "Record types",
      render: (req) => {
        const firstTwo = req.recordTypes.slice(0, 2).join(", ");
        const extra = req.recordTypes.length - 2;
        return (
          <span
            className="text-xs text-fg-secondary whitespace-nowrap"
            title={req.recordTypes.join(", ")}
          >
            {firstTwo}
            {extra > 0 ? ` +${extra}` : ""}
          </span>
        );
      },
    },
    {
      id: "dateRange",
      key: "dateRange",
      header: "Records from–to",
      render: (req) => (
        <span className="text-xs font-mono text-fg-muted whitespace-nowrap">
          {req.fromDate} – {req.toDate}
        </span>
      ),
    },
    {
      id: "accessEnds",
      key: "accessEnds",
      header: "Consent expiry",
      accessorKey: "accessEnds",
      render: (req) => (
        <span className="text-xs font-mono text-fg-muted whitespace-nowrap">
          {req.accessEnds}
        </span>
      ),
    },
    {
      id: "status",
      key: "status",
      header: "Status",
      render: (req) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[req.status]}`}
        >
          {req.status}
        </span>
      ),
    },
    {
      id: "recentActivity",
      key: "recentActivity",
      header: "Recent activity",
      render: (req) => {
        const last = req.timeline[req.timeline.length - 1];
        if (!last) return <span className="text-xs text-fg-muted">—</span>;
        return (
          <span className="text-xs font-medium text-fg truncate block max-w-[180px]" title={last.event}>
            {last.event}
          </span>
        );
      },
    },
  ];

  const hasAllowedDiff = Boolean(
    selectedRequest &&
      (selectedRequest.allowedRecordTypes ||
        (selectedRequest.allowedFromDate &&
          selectedRequest.allowedFromDate !== selectedRequest.fromDate) ||
        (selectedRequest.allowedToDate &&
          selectedRequest.allowedToDate !== selectedRequest.toDate))
  );

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title={`Request logs (${requests.length})`}
        subtitle="ABHA consent requests & external record fetches"
        width="max-w-5xl"
        zIndex={700}
        bodyClassName="flex-1 overflow-y-auto p-5 space-y-4 bg-surface-subtle/50"
        footer={
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        }
      >
        <PageTopBar
          leftElement={
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 px-3 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{statusFilter === "All" ? "All statuses" : statusFilter}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-44 p-1 bg-surface border border-line rounded-xl shadow-lg z-[750]"
              >
                <DropdownMenuItem
                  onClick={() => setStatusFilter("All")}
                  className="text-xs cursor-pointer"
                >
                  All statuses
                </DropdownMenuItem>
                {ALL_STATUSES.map((st) => (
                  <DropdownMenuItem
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className="text-xs cursor-pointer"
                  >
                    {st}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search patient, ABHA, purpose..."
        />

        {sortedFilteredRequests.length === 0 ? (
          <div className="rounded-xl border border-line-alt bg-surface p-10 text-center">
            <ShieldAlert className="w-8 h-8 text-fg-muted mx-auto mb-2" />
            <div className="text-sm font-medium text-fg">
              {requests.length === 0
                ? "No ABHA document requests yet"
                : "No matching request logs"}
            </div>
            <div className="text-xs text-fg-muted mt-1">
              {requests.length === 0
                ? 'Use "Request documents" in the Documents tab to send a consent request.'
                : "Try adjusting your search or status filter."}
            </div>
          </div>
        ) : (
          <TableComponent
            columns={columns}
            data={sortedFilteredRequests}
            actionIcon="menu"
            rowActions={[
              {
                label: "View timeline",
                icon: <Clock className="w-3.5 h-3.5" />,
                onClick: (req) => {
                  setSimExpanded(false);
                  setSelectedRequestId(req.id);
                },
              },
            ]}
            enableColumnCustomization={true}
            pagination={true}
            defaultRowsPerPage={10}
            tableId="abdm-hiu-request-logs"
          />
        )}
      </DrawerShell>

      {/* Activity Timeline Modal (opens over Logs Drawer, timeline only) */}
      <Modal
        isOpen={Boolean(isOpen && selectedRequest)}
        onClose={() => setSelectedRequestId(null)}
        title="Activity Timeline"
        maxWidth="lg"
        footer={
          selectedRequest ? (
            <div className="flex items-center justify-between w-full gap-2">
              <div>
                {selectedRequest.status === "Requested" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRefreshStatus(selectedRequest)}
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Refresh status
                  </Button>
                )}
                {(selectedRequest.status === "Denied" ||
                  selectedRequest.status === "Expired" ||
                  selectedRequest.status === "Revoked") && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedRequestId(null);
                      onRequestAgain(selectedRequest);
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                    Request again
                  </Button>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => setSelectedRequestId(null)}>
                Close
              </Button>
            </div>
          ) : undefined
        }
      >
        {selectedRequest && (
          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
            {/* Activity Timeline (newest first) */}
            <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-line">
              {[...selectedRequest.timeline].reverse().map((t, idx) => (
                <div key={idx} className="relative flex items-start gap-3">
                  <div className="absolute -left-6 top-0.5 w-6 h-6 rounded-full bg-surface border border-line flex items-center justify-center shadow-2xs">
                    {t.event.toLowerCase().includes("grant") ||
                    t.event.toLowerCase().includes("complete") ||
                    t.event.toLowerCase().includes("received") ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : t.event.toLowerCase().includes("deny") ||
                      t.event.toLowerCase().includes("revok") ||
                      t.event.toLowerCase().includes("error") ? (
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-fg-muted" />
                    )}
                  </div>
                  <div className="flex-1 rounded-xl border border-line-alt bg-surface p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-fg">{t.event}</span>
                      <span className="text-[11px] text-fg-muted whitespace-nowrap">
                        {fmtDateTime(t.at)}
                      </span>
                    </div>
                    {t.detail && <p className="text-xs text-fg-muted">{t.detail}</p>}
                  </div>
                </div>
              ))}
            </div>

            {/* Dev-only collapsed Simulate (dev) section */}
            {isDev && (
              <div className="rounded-xl border border-dashed border-line bg-surface p-3">
                <button
                  type="button"
                  onClick={() => setSimExpanded((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-fg-muted hover:text-fg cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Simulate (dev)</span>
                  </span>
                  {simExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
                {simExpanded && (
                  <div className="pt-3 mt-2 border-t border-line-alt flex flex-wrap items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => handleSim(selectedRequest, "grant")}>
                      Grant
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "grant_with_changes")}
                    >
                      Grant w/ changes
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleSim(selectedRequest, "deny")}>
                      Deny
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleSim(selectedRequest, "expire")}>
                      Expire
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "revoke_all")}
                    >
                      Revoke all
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "revoke_one_facility")}
                    >
                      Revoke 1 facility
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "fetch_partial")}
                    >
                      Fetch partial
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "fetch_empty")}
                    >
                      Fetch empty
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "fetch_open_failure")}
                    >
                      Open fail
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSim(selectedRequest, "fetch_abdm_error")}
                    >
                      ABDM error
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAdvanceClock(60, "+1 hour")}
                    >
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      +1h
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAdvanceClock(60 * 24 * 8, "+8 days")}
                    >
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      +8d
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
