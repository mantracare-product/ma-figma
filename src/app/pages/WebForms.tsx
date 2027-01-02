import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router";
import {
  Search, Plus, Eye, MoreVertical, Copy, FileText, X,
  Edit2, Share2, Trash2, ArrowLeft, ChevronRight, Type,
  Mail, Phone, AlignLeft, Hash, Link2, Info, GripVertical,
  ChevronUp, ChevronDown, Pencil, FlaskConical
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { toast } from "sonner";
import { FieldDef, Form, INITIAL_FORMS, getStoredForms, saveForm, WEB_FORMS_EVENT } from "../../data/forms";
import ClientProfile, { Client, initialClients } from "./ClientProfile";
import ShareFormDrawer from "../components/webform/ShareFormDrawer";
import { ShareClient, ShareLiteralRecipient, ShareChannel, ShareTarget, ShareTargetKind } from "../components/webform/shareTypes";
import { useClientFields } from "../context/ClientFieldsContext";
import { appendClientSubmission } from "../../data/submissionsStore";
import { getActiveAbdmOrgId, resolveMappedAbdmRecordType } from "../../lib/abdm/recordTypesMapping";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { InfoTooltip } from "../components/help/InfoTooltip";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { TableComponent, TableColumn, TableRowAction } from "../components/ui/TableComponent";
import MetricCapsuleRow from "../components/ui/MetricCapsuleRow";
import FormCreateDrawer from "../components/forms/FormCreateDrawer";

// ─── Data ────────────────────────────────────────────────────────────────────

export type Submission = {
  id: number;
  clientId: string;
  formId: number;
  name: string;
  email: string;
  date: string;
  status?: string;
  fields: Record<string, string>;
  metaLeadSource?: {
    campaign: string;
    adSet: string;
    adName: string;
    formName: string;
    submittedAt: string;
    metaLeadId: string;
  };
};

const DUMMY_SUBMISSIONS_SEED: Submission[] = [
  {
    id: 1, clientId: "CL-001", formId: 1, name: "Sarah Johnson", email: "sarah.j@email.com", date: "Jun 12, 2026", status: "completed",
    fields: { "Full Name": "Sarah Johnson", "Email": "sarah.j@email.com", "Phone": "+1 5551234567", "Message": "I'd like to learn more about your AI features." },
    metaLeadSource: {
      campaign: "Healthcare June Campaign",
      adSet: "Delhi 25-45",
      adName: "Video Ad 1",
      formName: "Healthcare Campaign Form",
      submittedAt: "Jun 12, 2026 2:34 PM",
      metaLeadId: "123456789101112",
    },
  },
  {
    id: 2, clientId: "CL-002", formId: 2, name: "Michael Chen", email: "mchen@email.com", date: "Jun 11, 2026", status: "sent",
    fields: { "First Name": "Michael", "Last Name": "Chen", "Work Email": "mchen@email.com", "Company": "Innovate Solutions", "Team Size": "51–100", "What are you looking for?": "We need an AI receptionist for our support team." },
  },
  {
    id: 3, clientId: "CL-003", formId: 4, name: "Emily Davis", email: "emily.d@email.com", date: "Jun 11, 2026", status: "completed",
    fields: { "Name": "Emily Davis", "Email": "emily.d@email.com" },
  },
  {
    id: 4, clientId: "CL-004", formId: 1, name: "Robert Wilson", email: "rwilson@email.com", date: "Jun 10, 2026", status: "pending",
    fields: { "Full Name": "Robert Wilson", "Email": "rwilson@email.com", "Phone": "+1 5554567890", "Message": "Can you integrate with HubSpot?" },
    metaLeadSource: {
      campaign: "Free Consultation Campaign",
      adSet: "Mumbai 30-50",
      adName: "Carousel Ad 2",
      formName: "Free Consultation Ad",
      submittedAt: "Jun 10, 2026 11:15 AM",
      metaLeadId: "987654321098765",
    },
  },
  {
    id: 5, clientId: "CL-005", formId: 2, name: "Jessica Brown", email: "jbrown@email.com", date: "Jun 9, 2026", status: "completed",
    fields: { "First Name": "Jessica", "Last Name": "Brown", "Work Email": "jbrown@email.com", "Company": "Jessica Brown Corp", "Team Size": "1–10", "What are you looking for?": "Interested in enterprise pricing." },
  },
  {
    id: 6, clientId: "CL-006", formId: 4, name: "David Martinez", email: "d.martinez@email.com", date: "Jun 8, 2026", status: "sent",
    fields: { "Name": "David Martinez", "Email": "d.martinez@email.com" },
  },
  {
    id: 7, clientId: "CL-007", formId: 1, name: "Lisa Anderson", email: "l.anderson@email.com", date: "Jun 7, 2026", status: "failed",
    fields: { "Full Name": "Lisa Anderson", "Email": "l.anderson@email.com", "Phone": "+1 5557890123", "Message": "Looking for a demo of your CRM tools." },
  },
  {
    id: 8, clientId: "CL-008", formId: 2, name: "James Taylor", email: "jtaylor@email.com", date: "Jun 5, 2026", status: "pending",
    fields: { "First Name": "James", "Last Name": "Taylor", "Work Email": "jtaylor@email.com", "Company": "James Taylor Corp", "Team Size": "1–10", "What are you looking for?": "Small agency needing AI scheduling." },
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatFormDate(dStr: string | undefined) {
  if (!dStr) return "";
  const t = Date.parse(dStr);
  if (isNaN(t)) return dStr;
  return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function fieldTypeLabel(type: FieldDef["type"]) {
  const map: Record<string, string> = {
    text: "Text", email: "Email", tel: "Phone", textarea: "Long text",
    number: "Number", url: "URL", select: "Dropdown",
  };
  return map[type] ?? type;
}

function fieldTypeIcon(type: FieldDef["type"]) {
  switch (type) {
    case "email": return <Mail className="w-3.5 h-3.5" />;
    case "tel": return <Phone className="w-3.5 h-3.5" />;
    case "textarea": return <AlignLeft className="w-3.5 h-3.5" />;
    case "number": return <Hash className="w-3.5 h-3.5" />;
    case "url": return <Link2 className="w-3.5 h-3.5" />;
    default: return <Type className="w-3.5 h-3.5" />;
  }
}

function ordinalSuffix(n: number): string {
  const suffixes = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

function getInitials(name: string): string {
  return name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
}

function StatusBadge({ status }: { status: "live" | "draft" }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-accent-green-100 text-accent-green-fg-700" style={{ fontFamily: "Outfit, sans-serif" }}>
        <span className="w-1.5 h-1.5 rounded-full bg-accent-green-600" />
        Live
      </span>
    );
  }
  return (
    <div className="inline-flex items-center gap-1">
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-surface-muted-alt text-fg-tertiary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
        Draft
      </span>
      <InfoTooltip text="Draft forms don't accept public submissions yet." />
    </div>
  );
}

// ─── Sub-views ───────────────────────────────────────────────────────────────

// Submission detail drawer
function SubmissionDrawer({ submission, formName, onClose }: {
  submission: Submission | null;
  formName: string;
  onClose: () => void;
}) {
  if (!submission) return null;
  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-scrim/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div data-drawer-panel className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[480px] bg-surface shadow-2xl flex flex-col">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border flex-wrap">
          <h2 className="text-base font-bold mr-1" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>
            {submission.name}
          </h2>
          <SubStatusBadge status={submission.status} />
          <span className="text-xs ml-1" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
            Submission #{submission.id} · {submission.date}
          </span>
          <button onClick={onClose} className="ml-auto p-1.5 rounded-lg hover:bg-surface-muted-alt transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <div className="px-6 py-3 bg-surface-subtle border-b border-border flex items-center gap-4 text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
          <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />{formName}</span>
          <span>·</span>
          <span>{submission.date}</span>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {submission.metaLeadSource && (
            <div className="bg-primary-50 border border-primary-200 rounded-xl p-4 space-y-3">
              {/* Header */}
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-[#1877F2] rounded-md flex items-center justify-center flex-shrink-0">
                  <svg viewBox="0 0 12 12" className="w-3.5 h-3.5" fill="white">
                    <path d="M12 6.073c0-3.315-2.686-6-6-6S0 2.758 0 6.073c0 2.995 2.194 5.477 5.063 5.927V7.77H3.54V6.073h1.523V4.734c0-1.503.896-2.334 2.267-2.334.656 0 1.343.117 1.343.117v1.476h-.756c-.745 0-.977.462-.977.937v1.143h1.664l-.266 1.697H6.94v4.23C9.806 11.55 12 9.068 12 6.073z" />
                  </svg>
                </div>
                <p className="text-xs font-semibold text-primary-fg-900" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  Meta Lead Source
                </p>
              </div>

              {/* Fields grid */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Campaign", value: submission.metaLeadSource.campaign },
                  { label: "Ad Set", value: submission.metaLeadSource.adSet },
                  { label: "Ad Name", value: submission.metaLeadSource.adName },
                  { label: "Form", value: submission.metaLeadSource.formName },
                  { label: "Submitted At", value: submission.metaLeadSource.submittedAt },
                  { label: "Meta Lead ID", value: submission.metaLeadSource.metaLeadId },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-surface rounded-lg p-2.5 border border-primary-100">
                    <p className="text-xs font-semibold uppercase tracking-wide mb-0.5" style={{ fontFamily: "Outfit, sans-serif", color: "var(--primary-fg-300-alt)" }}>
                      {label}
                    </p>
                    <p className="text-xs font-medium" style={{ fontFamily: "Outfit, sans-serif", color: "var(--primary-fg-800-alt)" }}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {Object.entries(submission.fields).map(([label, value]) => (
            <div key={label} className="bg-surface-subtle rounded-xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                {label}
              </p>
              {typeof value === "string" && value.startsWith("data:image") ? (
                <div className="border border-line rounded-lg p-2 bg-surface flex items-center justify-center max-w-xs">
                  <img src={value} alt={label} className="max-h-20 object-contain" />
                </div>
              ) : (
                <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>
                  {value}
                </p>
              )}
            </div>
          ))}
        </div>
        <div className="px-6 py-4 border-t border-border">
          <button
            className="w-full py-2.5 rounded-lg bg-scrim text-fg-on-emphasis text-sm font-semibold hover:bg-scrim/90 transition-colors"
            style={{ fontFamily: "DM Sans, sans-serif" }}
            onClick={() => { toast.success("Opened contact profile"); onClose(); }}
          >
            View Contact Profile
          </button>
        </div>
      </div>
    </>
  );
}

export const SELECT_STYLE = "px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer min-w-[140px]";
export const SELECT_INLINE = { fontFamily: "Outfit, sans-serif", color: "#64748B" };

function SubStatusBadge({ status }: { status?: string }) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    completed: { bg: "bg-accent-green-100", text: "text-accent-green-fg-700", label: "Completed" },
    sent: { bg: "bg-primary-100", text: "text-primary-fg-700", label: "Sent" },
    pending: { bg: "bg-warning-100", text: "text-warning-fg-700", label: "Pending" },
    failed: { bg: "bg-danger-100", text: "text-danger-fg-700", label: "Failed" },
  };
  const s = status && map[status] ? map[status] : { bg: "bg-surface-muted-alt", text: "text-fg-tertiary-alt", label: "—" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`} style={{ fontFamily: "Outfit, sans-serif" }}>
      {s.label}
    </span>
  );
}

// Submissions Tab
function SubmissionsTab({ submissions, forms, onViewSubmission, mainTab, setMainTab, onNewForm, kpiStrip }: {
  kpiStrip?: React.ReactNode;
  submissions: Submission[];
  forms: Form[];
  onViewSubmission: (sub: Submission) => void;
  mainTab: "submissions" | "forms";
  setMainTab: (tab: "submissions" | "forms") => void;
  onNewForm?: () => void;
}) {
  const navigate = useNavigate();
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [subSearch, setSubSearch] = useState("");
  const [subFormFilter, setSubFormFilter] = useState("all");
  const [subStatusFilter, setSubStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const formName = (id: number) => forms.find(f => f.id === id)?.name ?? "Unknown";

  const filteredSubs = submissions.filter(sub => {
    const matchesSearch = subSearch === "" ||
      sub.name.toLowerCase().includes(subSearch.toLowerCase()) ||
      sub.email.toLowerCase().includes(subSearch.toLowerCase());
    const matchesForm = subFormFilter === "all" || sub.formId === parseInt(subFormFilter);
    const matchesStatus = subStatusFilter === "all" || sub.status === subStatusFilter;
    return matchesSearch && matchesForm && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredSubs.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, filteredSubs.length);
  const paginatedSubs = filteredSubs.slice(startIndex, endIndex);

  return (
    <>
      {/* Unified Action / Filter Toolbar powered by PageTopBar */}
      <PageTopBar
        isBottomPanelAttached={false}
        modes={[
          { id: "submissions", label: "Submissions" },
          { id: "forms", label: "Forms" },
        ]}
        activeMode={mainTab}
        onModeChange={(m) => setMainTab(m as typeof mainTab)}
        searchQuery={subSearch}
        onSearchChange={(v) => {
          setSubSearch(v);
          setCurrentPage(1);
        }}
        searchPlaceholder="Search submissions..."
        filterPresets={[
          {
            id: "all",
            label: "All Submissions",
            count: submissions.length,
            isActive: subStatusFilter === "all" && subFormFilter === "all",
            onClick: () => {
              setSubStatusFilter("all");
              setSubFormFilter("all");
            },
          },
          {
            id: "completed",
            label: "Completed",
            count: submissions.filter((s) => s.status === "completed").length,
            isActive: subStatusFilter === "completed",
            onClick: () => setSubStatusFilter("completed"),
          },
          {
            id: "pending",
            label: "Pending Review",
            count: submissions.filter((s) => s.status === "pending").length,
            isActive: subStatusFilter === "pending",
            onClick: () => setSubStatusFilter("pending"),
          },
        ]}
        filterFields={[
          {
            id: "search",
            label: "Submitter / Email",
            type: "text",
            placeholder: "Search name or email...",
            value: subSearch,
            onChange: (val) => setSubSearch(val || ""),
          },
          {
            id: "status",
            label: "Submission Status",
            type: "select",
            value: subStatusFilter,
            onChange: (val) => setSubStatusFilter(val || "all"),
            options: [
              { label: "All Statuses", value: "all" },
              { label: "Completed", value: "completed" },
              { label: "Sent", value: "sent" },
              { label: "Pending", value: "pending" },
              { label: "Failed", value: "failed" },
            ],
          },
        ]}
        secondaryActions={
          <div className="flex items-center gap-2">
            <select
              value={subFormFilter}
              onChange={e => {
                setSubFormFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-[36px] px-2.5 bg-input-background border border-input rounded-lg text-xs font-medium text-foreground focus:outline-none cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <option value="all">All Forms</option>
              <optgroup label="Standard">
                <option value="1">Contact Us</option>
                <option value="2">Book a Demo</option>
                <option value="3">Support Request</option>
                <option value="4">Newsletter Signup</option>
              </optgroup>
              <optgroup label="Meta Ads">
                <option value="10">Healthcare Campaign Form</option>
                <option value="11">Free Consultation Ad</option>
              </optgroup>
            </select>

            <select
              value={subStatusFilter}
              onChange={e => {
                setSubStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-[36px] px-2.5 bg-input-background border border-input rounded-lg text-xs font-medium text-foreground focus:outline-none cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="sent">Sent</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        }
        primaryAction={{
          label: "New form",
          icon: <Plus className="w-4 h-4" />,
          onClick: () => (onNewForm ? onNewForm() : setMainTab("forms")),
        }}
      />

      {kpiStrip}

      {(() => {
        const subColumns: TableColumn<Submission>[] = [
          {
            id: "name",
            header: "Name",
            align: "left",
            render: (sub) => (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-medium" style={{ color: sub.status === "sent" ? "#94A3B8" : "#020817", fontFamily: "DM Sans, sans-serif" }}>
                  {sub.name}
                </span>
                {!sub.clientId && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-none bg-warning-50 border border-warning-200 text-[10px] font-medium text-warning-fg-700" style={{ fontFamily: "Outfit, sans-serif" }}>
                    No client
                  </span>
                )}
              </div>
            ),
          },
          {
            id: "email",
            header: "Email",
            align: "left",
            render: (sub) => (
              <span className="text-xs text-muted-foreground" style={{ fontFamily: "Outfit, sans-serif" }}>
                {sub.email}
              </span>
            ),
          },
          {
            id: "form",
            header: "Form",
            align: "left",
            render: (sub) => (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-surface-muted text-[11px] font-medium text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                {formName(sub.formId)}
              </span>
            ),
          },
          {
            id: "date",
            header: "Date submitted",
            align: "left",
            render: (sub) => (
              <span className="text-xs text-muted-foreground" style={{ fontFamily: "Outfit, sans-serif" }}>
                {sub.date}
              </span>
            ),
          },
          {
            id: "status",
            header: "Status",
            align: "center",
            render: (sub) => <SubStatusBadge status={sub.status} />,
          },
        ];

        const subRowActions: TableRowAction<Submission>[] = [
          {
            label: "View Contact Profile",
            icon: <ChevronRight className="w-3.5 h-3.5" />,
            onClick: (sub) => onViewSubmission(sub),
          },
          {
            label: "Submission Details",
            icon: <Eye className="w-3.5 h-3.5" />,
            onClick: (sub) => setSelectedSub(sub),
          },
        ];

        return (
          <TableComponent
            data={filteredSubs}
            columns={subColumns}
            getRowId={(sub) => sub.id}
            rowActions={subRowActions}
            defaultRowsPerPage={20}
            emptyMessage="No submissions found matching your filters."
          />
        );
      })()}

      <SubmissionDrawer
        submission={selectedSub}
        formName={selectedSub ? formName(selectedSub.formId) : ""}
        onClose={() => setSelectedSub(null)}
      />
    </>
  );
}



// ─── Form Detail Drawer ───────────────────────────────────────────────────────

function FormDetailDrawer({ form, onClose, onEdit, onShareClick, onSubmit }: { form: Form | null; onClose: () => void; onEdit: (f: Form) => void; onShareClick: (f: Form) => void; onSubmit?: (form: Form, vals: Record<string, string>) => void }) {
  const [tab, setTab] = useState<"overview" | "preview">("overview");
  const [previewVals, setPreviewVals] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  if (!form) return null;

  const formUrl = `https://app.myaifrontdesk.com/forms/form-${form.id}`;
  const embedCode = `<iframe src="${formUrl}" width="100%" height="600px" style="border: none; border-radius: 8px;"></iframe>`;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-scrim/40" onClick={onClose} />
      {/* Drawer */}
      <div data-drawer-panel className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[680px] bg-surface shadow-2xl flex flex-col">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border flex-wrap">
          <h2 className="text-base font-bold mr-1" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{form.name}</h2>
          <StatusBadge status={form.status} />
          <span className="text-xs ml-1" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>Last edited {formatFormDate(form.lastUpdated || form.createdAt)}</span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => onEdit(form)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-scrim text-fg-on-emphasis hover:bg-scrim/90 transition-colors"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              <Edit2 className="w-3 h-3" />Edit
            </button>
            <button
              onClick={() => { onShareClick(form); onClose(); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-border hover:bg-surface-subtle transition-colors"
              style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}
            >
              <Share2 className="w-3 h-3" />Share
            </button>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-surface-muted-alt transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-5 px-6 border-b border-border">
          {(["overview", "preview"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`pb-2 pt-2 px-1 text-xs font-medium transition-colors relative capitalize ${tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {t === "overview" ? "Overview" : "Preview"}
              {tab === t && <div className="absolute bottom-0 left-0 right-0 h-px bg-primary rounded-t" />}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {tab === "overview" ? (
            <div className="px-6 py-5 space-y-5">
              {/* Block 1 — Description */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>DESCRIPTION</p>
                <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>{form.description}</p>
              </div>

              <div className="h-px bg-border" />

              {/* Block 2 — Form Fields */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>FORM FIELDS</p>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface-muted-alt rounded-lg text-sm font-medium" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>
                  <FileText className="w-3.5 h-3.5" />
                  {form.fields.length}
                </div>
              </div>

              <div className="h-px bg-border" />

              {/* Block 3 — Created By */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>CREATED BY</p>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-surface-strong-alt flex items-center justify-center text-xs font-bold shrink-0" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                    {getInitials(form.createdBy)}
                  </div>
                  <span className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>{form.createdBy}</span>
                </div>
              </div>

              <div className="h-px bg-border" />

              {/* Block 4 — Created On */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>CREATED ON</p>
                <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>{form.createdAt}</p>
              </div>

              {form.status === "live" && (
                <>
                  <div className="h-px bg-border" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide"
                      style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                      LIVE LINK
                    </p>
                    <div className="flex items-center gap-3 px-3 py-2.5 bg-surface border border-border rounded-lg">
                      <Link2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span className="text-xs font-mono truncate flex-1" style={{ color: "var(--fg-muted-alt2)" }}>
                        {formUrl}
                      </span>
                      <button
                        onClick={() => { navigator.clipboard.writeText(formUrl); toast.success("Link copied to clipboard"); }}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary-50 rounded-lg border border-border shrink-0 transition-colors"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <Copy className="w-3 h-3" /> Copy link
                      </button>
                    </div>
                  </div>

                  <div className="h-px bg-border" />

                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide"
                      style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                      EMBED CODE
                    </p>
                    <div className="bg-surface-subtle border border-border rounded-lg p-3 space-y-3">
                      <code className="text-xs break-all leading-relaxed font-mono block"
                        style={{ color: "var(--fg-muted-alt2)" }}>
                        {embedCode}
                      </code>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => { navigator.clipboard.writeText(embedCode); toast.success("Embed code copied"); }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-scrim text-fg-on-emphasis rounded-lg hover:bg-scrim/90 transition-colors"
                          style={{ fontFamily: "DM Sans, sans-serif" }}
                        >
                          <Copy className="w-3 h-3" /> Copy embed code
                        </button>
                        <button
                          disabled
                          title="Coming soon"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-fg-subtle-alt bg-surface-subtle rounded-lg border border-line-alt cursor-not-allowed"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <Mail className="w-3.5 h-3.5" /> Email to developer (Coming soon)
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {form.status === "draft" && (
                <>
                  <div className="h-px bg-border" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide"
                      style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                      STATUS
                    </p>
                    <div className="flex items-center justify-between px-3 py-2.5 bg-warning-50 border border-warning-200 rounded-lg">
                      <span className="text-xs text-warning-fg-700" style={{ fontFamily: "Outfit, sans-serif" }}>
                        This form is a draft — publish it to get a live link.
                      </span>
                      <button
                        onClick={() => toast.success("Form published!")}
                        className="px-3 py-1.5 bg-scrim text-fg-on-emphasis text-xs font-semibold rounded-lg hover:bg-scrim/90 transition-colors shrink-0 ml-3"
                        style={{ fontFamily: "DM Sans, sans-serif" }}
                      >
                        Publish form
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Preview tab */
            <div className="px-6 py-5 space-y-5">
              <h3 className="text-base font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{form.name}</h3>
              <div className="space-y-4">
                {form.fields.map((field, idx) => {
                  const key = `drawer-${field.label}`;
                  const val = previewVals[key] || "";
                  return (
                    <div key={idx} className="space-y-1">
                      <label className="text-sm font-medium" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>
                        {field.label}{field.required && <span className="ml-1 text-danger-fg-400">*</span>}
                      </label>
                      {field.type === "textarea" ? (
                        <textarea
                          value={val}
                          onChange={e => setPreviewVals(prev => ({ ...prev, [key]: e.target.value }))}
                          placeholder={field.placeholder}
                          rows={3}
                          className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        />
                      ) : field.type === "select" ? (
                        <select
                          value={val}
                          onChange={e => setPreviewVals(prev => ({ ...prev, [key]: e.target.value }))}
                          className={SELECT_STYLE + " w-full"}
                          style={SELECT_INLINE}
                        >
                          <option value="">{field.placeholder || "Select…"}</option>
                        </select>
                      ) : (
                        <input
                          type={field.type}
                          value={val}
                          onChange={e => setPreviewVals(prev => ({ ...prev, [key]: e.target.value }))}
                          placeholder={field.placeholder}
                          className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              {submitted ? (
                <div className="w-full py-4 rounded-xl bg-accent-green-50 border border-accent-green-200 text-center">
                  <p className="text-sm font-semibold text-accent-green-fg-700" style={{ fontFamily: "DM Sans, sans-serif" }}>✓ Submitted!</p>
                  <p className="text-xs text-accent-green-fg-600 mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {form.autoCreateClient ? "Client record created/updated." : "Submission recorded."}
                  </p>
                </div>
              ) : (
                <button
                  onClick={() => {
                    if (onSubmit) {
                      const labelledVals: Record<string, string> = {};
                      form.fields.forEach(f => {
                        const key = `submit-${f.label}`;
                        labelledVals[key] = previewVals[`drawer-${f.label}`] ?? "";
                      });
                      onSubmit(form, labelledVals);
                    }
                    setSubmitted(true);
                    setTimeout(() => { setSubmitted(false); setPreviewVals({}); }, 3000);
                  }}
                  className="w-full py-2.5 rounded-lg bg-scrim text-fg-on-emphasis text-sm font-semibold hover:bg-scrim/90 transition-colors"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                >
                  {form.autoCreateClient ? "Submit & Create Client" : "Submit Form"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}


// ─── Main Component ───────────────────────────────────────────────────────────

export default function WebForms() {
  const navigate = useNavigate();
  const location = useLocation();
  const [clients, setClients] = useState<Client[]>(() => {
    const saved = sessionStorage.getItem("clients");
    return saved ? JSON.parse(saved) : initialClients;
  });
  const { customFieldsClients } = useClientFields();

  useEffect(() => {
    sessionStorage.setItem("clients", JSON.stringify(clients));
  }, [clients]);

  const [showHelp, setShowHelp] = useState(false);
  const [mainTab, setMainTab] = useState<"submissions" | "forms">("submissions");
  const [drawerForm, setDrawerForm] = useState<Form | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [forms, setForms] = useState<Form[]>(() => {
    const saved = sessionStorage.getItem("webForms");
    return saved ? JSON.parse(saved) : INITIAL_FORMS;
  });

  // Sync with storage changes
  useEffect(() => {
    const handleUpdate = () => {
      setForms(getStoredForms());
    };
    window.addEventListener(WEB_FORMS_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(WEB_FORMS_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  // Creation Drawer States
  const [isCreateFormDrawerOpen, setIsCreateFormDrawerOpen] = useState(false);

  const handleOpenNewFormBuilder = () => {
    setIsCreateFormDrawerOpen(true);
  };

  const [viewingClient, setViewingClient] = useState<{ clientId: string; formId: number; submissionDate: string } | null>(null);

  const [submissions, setSubmissions] = useState<Submission[]>(() => {
    const saved = sessionStorage.getItem("webFormSubmissions");
    return saved ? JSON.parse(saved) : DUMMY_SUBMISSIONS_SEED;
  });

  const [formSearch, setFormSearch] = useState("");
  const [sortCol, setSortCol] = useState<"name" | "submissions" | "lastUpdated">("lastUpdated");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    sessionStorage.setItem("webForms", JSON.stringify(forms));
  }, [forms]);

  useEffect(() => {
    sessionStorage.setItem("webFormSubmissions", JSON.stringify(submissions));
  }, [submissions]);

  const handleShareSend = ({
    formId,
    clients = [],
    literals = [],
    channel,
    kind,
  }: {
    formId: number;
    clients?: ShareClient[];
    literals?: ShareLiteralRecipient[];
    channel: ShareChannel;
    kind: ShareTargetKind;
  }) => {
    const today = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const clientRecords: Submission[] = clients.map((client, i) => ({
      id: Date.now() + i,
      clientId: client.id,
      formId,
      name: client.name,
      email: client.email,
      date: today,
      status: "sent",
      fields: {
        "Full Name": client.name,
        "Email": client.email,
        "Phone": client.phone,
        "Channel": channel === "patient_app" ? "Patient Companion App" : channel.toUpperCase(),
      },
    }));

    const literalRecords: Submission[] = literals.map((rec, i) => ({
      id: Date.now() + 1000 + i,
      clientId: rec.id,
      formId,
      name: rec.value,
      email: channel === "email" ? rec.value : "",
      date: today,
      status: "sent",
      fields: {
        "Recipient": rec.value,
        "Channel": channel === "patient_app" ? "Patient Companion App" : channel.toUpperCase(),
      },
    }));

    const newRecords = [...clientRecords, ...literalRecords];
    setSubmissions((prev) => [...newRecords, ...prev]);

    // Cross-write into the shared clientFormSubmissions store so the client's
    // Forms tab shows sent-form entries immediately.
    clients.forEach((client) => {
      appendClientSubmission({
        clientId: client.id,
        formId,
        sentAt: new Date().toISOString().split("T")[0],
        submittedAt: today,
        status: "pending",
        fields: {
          "Full Name": client.name,
          "Email": client.email,
          "Phone": client.phone,
          "Channel": channel === "patient_app" ? "Patient Companion App" : channel.toUpperCase(),
        },
      });
    });

    if (kind === "form") {
      setForms((prevForms) =>
        prevForms.map((f) =>
          f.id === formId ? { ...f, submissions: f.submissions + clients.length } : f
        )
      );
    }

    if (channel === "patient_app") {
      toast.success(
        `Shared to Patient Companion App for ${clients.length + literals.length} recipient${clients.length + literals.length === 1 ? "" : "s"}!`
      );
    }
  };

  const stats = {
    submissions7d: 47,
    submissionsPrior7d: 31,
    activeForms: { total: 3, live: 3, draft: 1 },
    topPerformer: { name: "Newsletter Signup", total: 89 },
    submissionUsage: { current: 135, limit: 300, status: "On track" },
  };

  /**
   * handlePreviewSubmit — called when a real (non-preview-only) form submission fires.
   * 1. Collects submitted field values
   * 2. If form.autoCreateClient is true:
   *    a. Tries to find an existing client by email or phone
   *    b. Creates a new Client record if no match is found
   * 3. Appends a Submission record with the resolved clientId
   */
  const handlePreviewSubmit = (form: Form, fieldValues: Record<string, string>) => {
    const today = new Date().toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });

    // Resolve the submitter's key fields strictly from explicitly linked registry fields.
    // Form Elements carry no sourceFieldKey/module and must NOT drive client record creation.
    const getVal = (key: string) => {
      const field = form.fields.find(f => f.sourceFieldKey === key && f.module === "client");
      return field ? fieldValues[`submit-${field.label}`] ?? "" : "";
    };

    const submittedEmail = getVal("email");
    const submittedName = getVal("name");
    const submittedPhone = getVal("phone");

    let resolvedClientId = "";

    // Contact Settings: legacy forms (no explicit flag) keep creating contacts when autoCreateClient is on
    const canCreateContact = form.createContactIfMissing ?? Boolean(form.autoCreateClient);
    const assignProcessEachSubmission = Boolean(form.autoCreateClient) && Boolean(form.autoCreateProcessId);
    const newProcessRecordId = `PRC-${Date.now().toString(36).toUpperCase()}`;
    const processStage = form.autoCreateStageId || "Initial Contact";

    if (canCreateContact || assignProcessEachSubmission) {
      // Try to find matching client by email
      const existing = clients.find(c =>
        (submittedEmail && c.email.toLowerCase() === submittedEmail.toLowerCase()) ||
        (submittedPhone && c.phone === submittedPhone.replace(/\D/g, ""))
      );

      if (existing) {
        resolvedClientId = existing.id;

        // Map submitted system/custom fields onto existing client
        const updated = { ...existing };
        let updatedAny = false;
        form.fields.forEach((f) => {
          const val = fieldValues[`submit-${f.label}`];
          if (!val || !f.sourceFieldKey) return;
          const key = f.sourceFieldKey;
          if (key === "email" && !updated.email) { updated.email = val; updatedAny = true; }
          else if (key === "phone" && !updated.phone) { updated.phone = val.replace(/\D/g, ""); updatedAny = true; }
          else if (key === "company") { (updated as any).companyName = val; updatedAny = true; }
          else if (key === "role") { (updated as any).jobPosition = val; updatedAny = true; }
          else if (key === "country" && !updated.country) { updated.country = val; updatedAny = true; }
          else if (key === "name" && !updated.name) { updated.name = val; updatedAny = true; }
          else if (!["processes", "email", "phone", "country", "name", "company", "role"].includes(key)) {
            if ((updated as any)[key] !== val) {
              (updated as any)[key] = val;
              updatedAny = true;
            }
          }

          // Also make sure it's in visibleFieldKeys if it's a client-module field
          if (f.module === "client") {
            const visible = (updated as any).visibleFieldKeys || [];
            if (!visible.includes(key)) {
              (updated as any).visibleFieldKeys = [...visible, key];
              updatedAny = true;
            }
          }
        });

        // Assign a brand-new process record to the contact on every submission
        if (assignProcessEachSubmission) {
          const procName = form.autoCreateProcessId as string;
          const records = Array.isArray((updated as any).processRecords) ? (updated as any).processRecords : [];
          (updated as any).processRecords = [
            ...records,
            {
              id: newProcessRecordId,
              process: procName,
              stage: processStage,
              formId: form.id,
              createdAt: new Date().toISOString(),
              fields: Object.fromEntries(
                Object.entries(fieldValues).map(([k, v]) => [k.startsWith("submit-") ? k.slice(7) : k, v])
              ),
            },
          ];
          updated.processes = Array.from(new Set([...(updated.processes || []), procName]));
          updated.stage = `${procName}: ${processStage}`;
          updatedAny = true;
        }

        if (updatedAny) {
          setClients(prev => prev.map(c => c.id === existing.id ? updated : c));
        }
      } else if (canCreateContact) {
        // Auto-create a new Client
        const newId = `CL-${String(Date.now()).slice(-6)}`;

        // Resolve process and country strictly from explicitly linked registry fields.
        // Label-matching fallbacks are intentionally removed to prevent Form Elements
        // (e.g. a Short Text labeled "Country") from accidentally routing data into
        // client/process records.
        const processField = form.fields.find(
          f => f.sourceFieldKey === "processes" && f.module === "client"
        );
        const submittedProcess = processField
          ? (fieldValues[`submit-${processField.label}`] ?? "").trim()
          : "";
        const processName = submittedProcess || form.autoCreateProcessId || "";
        const stageName = form.autoCreateStageId || "Initial Contact";

        const countryField = form.fields.find(
          f => f.sourceFieldKey === "country" && f.module === "client"
        );
        const resolvedCountry = countryField
          ? (fieldValues[`submit-${countryField.label}`] || "US")
          : "US";

        const newClient: Client = {
          id: newId,
          name: submittedName || submittedEmail || "New Contact",
          email: submittedEmail,
          phone: submittedPhone.replace(/\D/g, ""),
          country: resolvedCountry,
          countryCode: "+1",
          countryFlag: "🇺🇸",
          processes: processName ? [processName] : [],
          stage: processName ? `${processName}: ${stageName}` : stageName,
          lastContact: new Date().toISOString().split("T")[0],
          status: "Active",
        };

        const visibleKeys: string[] = [];

        // Map all submitted system and custom field values via sourceFieldKey
        // onto the persisted client record (company, role, patient_id, etc.)
        form.fields.forEach(f => {
          const val = fieldValues[`submit-${f.label}`];
          if (!val || !f.sourceFieldKey) return;
          const key = f.sourceFieldKey;

          if (f.module === "client") {
            visibleKeys.push(key);
          }

          if (["email", "phone", "processes", "country", "name"].includes(key)) return;
          if (key === "company") { (newClient as any).companyName = val; return; }
          if (key === "role") { (newClient as any).jobPosition = val; return; }
          (newClient as any)[key] = val;
        });

        (newClient as any).visibleFieldKeys = visibleKeys;
        if (form.contactCategory) (newClient as any).contactCategory = form.contactCategory;
        if (assignProcessEachSubmission) {
          (newClient as any).processRecords = [
            {
              id: newProcessRecordId,
              process: form.autoCreateProcessId,
              stage: processStage,
              formId: form.id,
              createdAt: new Date().toISOString(),
              fields: Object.fromEntries(
                Object.entries(fieldValues).map(([k, v]) => [k.startsWith("submit-") ? k.slice(7) : k, v])
              ),
            },
          ];
        }

        setClients(prev => [newClient, ...prev]);
        resolvedClientId = newId;
        toast.success(`New client created: ${newClient.name}`);
      }
    }

    // Build the clean fields map (strip the "submit-" prefix used internally)
    const cleanFields: Record<string, string> = {};
    for (const [rawKey, val] of Object.entries(fieldValues)) {
      const label = rawKey.startsWith("submit-") ? rawKey.slice(7) : rawKey;
      cleanFields[label] = val;
    }

    // Build submission record for the WebForms submissions table
    const newSub: Submission = {
      id: Date.now(),
      clientId: resolvedClientId,
      formId: form.id,
      name: submittedName || submittedEmail || "Anonymous",
      email: submittedEmail,
      date: today,
      status: "completed",
      fields: cleanFields,
    };

    setSubmissions(prev => [newSub, ...prev]);
    setForms(prev => prev.map(f => f.id === form.id ? { ...f, submissions: f.submissions + 1 } : f));

    // Cross-write into the shared clientFormSubmissions store so the client's
    // Forms tab reflects this submission immediately.
    if (resolvedClientId) {
      appendClientSubmission({
        clientId: resolvedClientId,
        formId: form.id,
        sentAt: new Date().toISOString().split("T")[0],
        submittedAt: today,
        status: "completed",
        fields: cleanFields,
        submittedByRole: "staff",
        abdmRecordType: resolveMappedAbdmRecordType(getActiveAbdmOrgId(), `form:${form.id}`),
      });
    }

    toast.success("Form submitted successfully!");
  };


  // Forms table filtered+sorted
  const displayForms = forms
    .filter(f =>
      f.name.toLowerCase().includes(formSearch.toLowerCase())
    )
    .sort((a, b) => {
      let aVal: any;
      let bVal: any;
      if (sortCol === "name") {
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
      } else if (sortCol === "submissions") {
        aVal = a.submissions;
        bVal = b.submissions;
      } else {
        const parseDate = (dStr: string | undefined) => {
          if (!dStr) return 0;
          const t = Date.parse(dStr);
          return isNaN(t) ? 0 : t;
        };
        aVal = parseDate(a.lastUpdated || a.createdAt);
        bVal = parseDate(b.lastUpdated || b.createdAt);
      }
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

  // Temporary console check to verify sorted forms order
  const handleSortCol = (col: "name" | "submissions" | "lastUpdated") => {
    if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(col); setSortDir("desc"); }
  };

  const handlePreviewClick = (form: Form) => {
    setDrawerForm(form);
    setOpenDropdownId(null);
  };

  const handleDelete = (formId: number) => {
    setForms(forms.filter(f => f.id !== formId));
    setOpenDropdownId(null);
    toast.success("Form deleted");
  };

  const handleToggle = (formId: number) => {
    const form = forms.find(f => f.id === formId);
    setForms(forms.map(f => f.id === formId ? { ...f, enabled: !f.enabled } : f));
    toast.success(`${form?.name} ${form?.enabled ? "disabled" : "enabled"}`);
  };

  const handleEdit = (form: Form) => {
    navigate(`/web-forms/${form.id}`);
  };

  // KPI capsules sit below the page top bar of each tab
  const kpiStrip = (
    <MetricCapsuleRow
      items={[
        {
          id: "submissions-7d",
          label: "SUBMISSIONS 7D",
          value: stats.submissions7d,
          subLabel: `vs prior: ${stats.submissionsPrior7d}`,
        },
        {
          id: "active-forms",
          label: "ACTIVE FORMS",
          value: stats.activeForms.total,
          subLabel: `${stats.activeForms.live} live`,
        },
        {
          id: "top-performer",
          label: "TOP PERFORMER",
          value: stats.topPerformer.name,
          subLabel: `${stats.topPerformer.total} subs`,
        },
        {
          id: "usage",
          label: "USAGE",
          value: `${stats.submissionUsage.current}/${stats.submissionUsage.limit}`,
          subLabel: stats.submissionUsage.status,
        },
      ]}
    />
  );

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        {/* Top Header */}
        <PageHeader
          title="Web Forms"
          subtitle="Collect leads from your website and turn every submission into a client automatically"
        >
          <div className="flex items-center gap-2 shrink-0">
            <HowItWorksButton onClick={() => setShowHelp(true)} label="How Web Forms Works" />
          </div>
        </PageHeader>

        {/* Tab Content */}
        {mainTab === "submissions" && (
          <SubmissionsTab
            submissions={submissions}
            forms={forms}
            onViewSubmission={sub => setViewingClient({ clientId: sub.clientId, formId: sub.formId, submissionDate: sub.date })}
            mainTab={mainTab}
            setMainTab={setMainTab}
            onNewForm={handleOpenNewFormBuilder}
            kpiStrip={kpiStrip}
          />
        )}

        {mainTab === "forms" && (
          <div className="space-y-4">
                {/* Unified Filter bar powered by PageTopBar */}
                <PageTopBar
                  isBottomPanelAttached={false}
                  modes={[
                    { id: "submissions", label: "Submissions" },
                    { id: "forms", label: "Forms" },
                  ]}
                  activeMode={mainTab}
                  onModeChange={(m) => setMainTab(m as typeof mainTab)}
                  searchQuery={formSearch}
                  onSearchChange={setFormSearch}
                  searchPlaceholder="Search forms..."
                  filterFields={[
                    {
                      id: "title",
                      label: "Form Title",
                      type: "text",
                      placeholder: "Filter by title...",
                      value: formSearch,
                      onChange: (val) => setFormSearch(val || ""),
                    },
                  ]}
                  primaryAction={{
                    label: "New form",
                    icon: <Plus className="w-4 h-4" />,
                    onClick: handleOpenNewFormBuilder,
                  }}
                />

                {kpiStrip}

                {/* Forms Table View Connected with TableComponent */}
                {(() => {
                  const formColumns: TableColumn<Form>[] = [
                    {
                      id: "name",
                      header: "Title",
                      align: "left",
                      render: (form) => (
                        <button
                          type="button"
                          className="text-xs font-semibold cursor-pointer hover:underline text-fg-max-alt text-left"
                          style={{ fontFamily: "DM Sans, sans-serif" }}
                          onClick={() => handleEdit(form)}
                        >
                          {form.name}
                        </button>
                      ),
                    },
                    {
                      id: "status",
                      header: "Status",
                      align: "center",
                      render: (form) => <StatusBadge status={form.status} />,
                    },
                    {
                      id: "submissions",
                      header: "Submissions",
                      align: "center",
                      render: (form) => (
                        <span className="text-xs font-semibold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {form.submissions}
                        </span>
                      ),
                    },
                    {
                      id: "createdBy",
                      header: "Created By",
                      align: "center",
                      render: (form) => (
                        <div className="flex items-center justify-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-surface-strong-alt text-[10px] flex items-center justify-center font-medium shrink-0" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                            {getInitials(form.createdBy)}
                          </div>
                          <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>{form.createdBy}</span>
                        </div>
                      ),
                    },
                    {
                      id: "lastUpdated",
                      header: "Last Updated",
                      align: "center",
                      render: (form) => (
                        <span className="text-xs text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {formatFormDate(form.lastUpdated || form.createdAt)}
                        </span>
                      ),
                    },
                    {
                      id: "enabled",
                      header: "Enabled",
                      align: "center",
                      render: (form) => (
                        <label className="inline-flex items-center cursor-pointer" onClick={(e) => e.stopPropagation()}>
                          <div className="relative">
                            <input type="checkbox" checked={form.enabled} onChange={() => handleToggle(form.id)} className="sr-only peer" />
                            <div className="w-8 h-4 bg-surface-strong-alt peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-surface after:border-line-strong-alt after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-primary" />
                          </div>
                        </label>
                      ),
                    },
                  ];

                  const formRowActions: TableRowAction<Form>[] = [
                    {
                      label: "Edit",
                      icon: <Edit2 className="w-3.5 h-3.5" />,
                      onClick: (form) => handleEdit(form),
                    },
                    {
                      label: "Share",
                      icon: <Share2 className="w-3.5 h-3.5" />,
                      onClick: (form) => setShareTarget({ id: form.id, name: form.name, kind: "form", status: form.status }),
                    },
                    {
                      label: "Test",
                      icon: <FlaskConical className="w-3.5 h-3.5 text-primary-fg-600" />,
                      onClick: (form) => navigate(`/web-forms/test/${form.id}`),
                    },
                    {
                      label: "Delete",
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      isDanger: true,
                      onClick: (form) => handleDelete(form.id),
                    },
                  ];

                  return (
                    <TableComponent
                      data={displayForms}
                      columns={formColumns}
                      getRowId={(form) => form.id}
                      rowActions={formRowActions}
                      defaultRowsPerPage={20}
                      emptyMessage="No forms found matching your filters."
                    />
                  );
                })()}
          </div>
        )}
      </div>

      {/* ─── Create Form Popup ─── */}
      <FormCreateDrawer
        isOpen={isCreateFormDrawerOpen}
        onClose={() => setIsCreateFormDrawerOpen(false)}
        onContinueToBuilder={(createdForm) => {
          setForms(getStoredForms());
          navigate(`/web-forms/${createdForm.id}`);
        }}
      />

      {/* Form detail drawer */}
      <FormDetailDrawer
        form={drawerForm}
        onClose={() => setDrawerForm(null)}
        onEdit={f => { setDrawerForm(null); handleEdit(f); }}
        onShareClick={f => setShareTarget({ id: f.id, name: f.name, kind: "form", status: f.status })}
        onSubmit={handlePreviewSubmit}
      />


      {/* Share form drawer */}
      <ShareFormDrawer
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onSend={handleShareSend}
      />

      {viewingClient && (
        <ClientProfile
          clientIdProp={viewingClient.clientId}
          onCloseOverride={() => setViewingClient(null)}
          initialOpenState={{
            openFormsTab: true,
            formId: viewingClient.formId,
            submissionDate: viewingClient.submissionDate,
          }}
        />
      )}

      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Web Forms Works"
        summary="Web Forms are embeddable forms you can drop on any page. Every submission can automatically create a client and enroll them in a process."
        bullets={[
          "Start from a template or build a form from scratch",
          "Turn on 'Auto-create client' to skip manual data entry",
          "Track submissions and which ones became clients",
          "Test a form end-to-end before publishing (via the test harness)",
        ]}
        guideUrl="/guide/web-forms"
      />
    </div>
  );
}
