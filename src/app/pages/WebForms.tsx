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
import { FieldDef, Form, INITIAL_FORMS, getStoredForms, WEB_FORMS_EVENT } from "../../data/forms";
import { FlowStep, IntakeFlow, FormFlow, INITIAL_FLOWS, getStoredFlows, saveStoredFlows, FORM_FLOWS_EVENT } from "../../data/intakeFlows";
import ClientProfile, { Client, initialClients } from "./ClientProfile";
import ShareFormDrawer from "../components/webform/ShareFormDrawer";
import { ShareClient, ShareLiteralRecipient, ShareChannel, ShareTarget, ShareTargetKind } from "../components/webform/shareTypes";
import { useClientFields } from "../context/ClientFieldsContext";
import { appendClientSubmission } from "../../data/submissionsStore";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { InfoTooltip } from "../components/help/InfoTooltip";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { TableComponent, TableColumn, TableRowAction } from "../components/ui/TableComponent";
import FormBuilderDrawer from "../components/form-builder/FormBuilderDrawer";
import FormFlowDrawer from "../components/forms/FormFlowDrawer";
import FormFlowCreateDrawer from "../components/forms/FormFlowCreateDrawer";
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
function SubmissionsTab({ submissions, forms, onViewSubmission, mainTab, setMainTab, onNewForm }: {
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
        isBottomPanelAttached={true}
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

const IntakeFlowDrawer = FormFlowDrawer;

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
  const [drawerFlow, setDrawerFlow] = useState<IntakeFlow | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [forms, setForms] = useState<Form[]>(() => {
    const saved = sessionStorage.getItem("webForms");
    return saved ? JSON.parse(saved) : INITIAL_FORMS;
  });
  // Form Builder Drawer State
  const [isBuilderDrawerOpen, setIsBuilderDrawerOpen] = useState(false);
  const [activeBuilderForm, setActiveBuilderForm] = useState<Form | null>(null);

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
  const [isCreateFlowDrawerOpen, setIsCreateFlowDrawerOpen] = useState(false);

  const handleOpenNewFormBuilder = () => {
    setIsCreateFormDrawerOpen(true);
  };

  // Forms sub-tab
  const [formsSubTab, setFormsSubTab] = useState<"forms" | "flows">("forms");
  const [viewingClient, setViewingClient] = useState<{ clientId: string; formId: number; submissionDate: string } | null>(null);

  const [submissions, setSubmissions] = useState<Submission[]>(() => {
    const saved = sessionStorage.getItem("webFormSubmissions");
    return saved ? JSON.parse(saved) : DUMMY_SUBMISSIONS_SEED;
  });

  const [formSearch, setFormSearch] = useState("");
  const [sortCol, setSortCol] = useState<"name" | "submissions" | "lastUpdated">("lastUpdated");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  // Flows state
  const [flows, setFlows] = useState<FormFlow[]>(getStoredFlows);

  // Sync flows with storage changes across tabs/admin
  useEffect(() => {
    const handleFlowsUpdate = () => {
      setFlows(getStoredFlows());
    };
    window.addEventListener(FORM_FLOWS_EVENT, handleFlowsUpdate);
    window.addEventListener("storage", handleFlowsUpdate);
    return () => {
      window.removeEventListener(FORM_FLOWS_EVENT, handleFlowsUpdate);
      window.removeEventListener("storage", handleFlowsUpdate);
    };
  }, []);

  const [flowSearch, setFlowSearch] = useState("");
  const [selectedFlows, setSelectedFlows] = useState<Set<number>>(new Set());
  const [createFlowOpen, setCreateFlowOpen] = useState(false);
  const [activeFlow, setActiveFlow] = useState<FormFlow | null>(null);
  const [expandedFlowId, setExpandedFlowId] = useState<number | null>(null);
  const [flowDropdownId, setFlowDropdownId] = useState<number | null>(null);

  // Create flow modal state
  const [newFlowName, setNewFlowName] = useState("");
  const [newFlowNameError, setNewFlowNameError] = useState(false);

  // Flow detail state
  const [editingFlowName, setEditingFlowName] = useState(false);
  const [flowNameDraft, setFlowNameDraft] = useState("");
  const [flowNameError, setFlowNameError] = useState(false);

  // Add form to flow state
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<"existing" | "new">("existing");
  const [addFormId, setAddFormId] = useState<number | null>(null);
  const [addRequired, setAddRequired] = useState(true);
  const [addNewTitle, setAddNewTitle] = useState("");
  const [addConfirmOpen, setAddConfirmOpen] = useState(false);

  // Preview state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewStep, setPreviewStep] = useState(0);
  const [previewValues, setPreviewValues] = useState<Record<string, string>>({});
  const [editingWelcome, setEditingWelcome] = useState(false);
  const [welcomeDraft, setWelcomeDraft] = useState("");
  const [editingThankYou, setEditingThankYou] = useState(false);
  const [thankYouDraft, setThankYouDraft] = useState("");

  // Drag state for flow steps
  const dragStepIndex = useRef<number | null>(null);

  // Restore active flow when returning from FormBuilder
  useEffect(() => {
    const state = location.state as { returnToTab?: string; returnToFlowId?: number } | null;
    if (state?.returnToTab === "flows" && state?.returnToFlowId) {
      setMainTab("forms");
      setFormsSubTab("flows");
      const flow = flows.find(fl => fl.id === state.returnToFlowId);
      if (flow) setActiveFlow(flow);
      window.history.replaceState({}, "");
    }
  }, [location.state]);

  // Persist flows and forms to sessionStorage so state survives navigation
  useEffect(() => {
    sessionStorage.setItem("intakeFlows", JSON.stringify(flows));
  }, [flows]);

  useEffect(() => {
    sessionStorage.setItem("webForms", JSON.stringify(forms));
  }, [forms]);

  useEffect(() => {
    sessionStorage.setItem("webFormSubmissions", JSON.stringify(submissions));
  }, [submissions]);

  // Reset search when switching sub-tabs
  useEffect(() => {
    if (formsSubTab === "forms") setFlowSearch("");
    if (formsSubTab === "flows") setFormSearch("");
  }, [formsSubTab]);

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
    const usedInFlows = flows.filter(fl => fl.steps.some(s => s.formId === formId));
    if (usedInFlows.length > 0) {
      const confirmed = window.confirm(
        `This form is used in ${usedInFlows.length} form flow(s). Deleting it will remove it from those flows too. Continue?`
      );
      if (!confirmed) return;
      setFlows(flows.map(fl => ({ ...fl, steps: fl.steps.filter(s => s.formId !== formId) })));
    }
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
    setActiveBuilderForm(form);
    setIsBuilderDrawerOpen(true);
  };

  // Drag handlers for flow steps
  const handleStepDragStart = (idx: number) => {
    dragStepIndex.current = idx;
  };

  const handleStepDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragStepIndex.current === null || dragStepIndex.current === idx) return;
  };

  const handleStepDrop = (idx: number) => {
    if (dragStepIndex.current === null || !activeFlow) return;
    const from = dragStepIndex.current;
    if (from === idx) return;
    const newSteps = [...activeFlow.steps];
    const [moved] = newSteps.splice(from, 1);
    newSteps.splice(idx, 0, moved);
    setActiveFlow({ ...activeFlow, steps: newSteps });
    dragStepIndex.current = null;
  };

  // Create flow handler
  const handleCreateFlow = () => {
    if (!newFlowName.trim()) { setNewFlowNameError(true); return; }
    const newFlow: IntakeFlow = {
      id: Date.now(),
      name: newFlowName.trim(),
      groups: [],
      steps: [],
      welcomeMessage: "Welcome! Please complete the following forms at your convenience.",
      thankYouMessage: "Thank you for submitting! We'll be in touch shortly.",
      senderName: "Admin User",
      hasActiveClients: false,
      createdAt: "Jun 16, 2026",
    };
    setFlows(prev => [...prev, newFlow]);
    setCreateFlowOpen(false);
    setNewFlowName("");
    setNewFlowNameError(false);
    setActiveFlow(newFlow);
  };

  // Save flow name
  const handleFlowNameSave = () => {
    if (!activeFlow) return;
    if (!flowNameDraft.trim()) { setFlowNameError(true); return; }
    setActiveFlow({ ...activeFlow, name: flowNameDraft.trim() });
    setFlows(flows.map(fl => fl.id === activeFlow.id ? { ...fl, name: flowNameDraft.trim() } : fl));
    setEditingFlowName(false);
    setFlowNameError(false);
  };

  // Add form to flow
  const doAddFormToFlow = () => {
    if (!activeFlow) return;
    if (addMode === "existing" && addFormId !== null) {
      const updated = { ...activeFlow, steps: [...activeFlow.steps, { formId: addFormId, required: addRequired }] };
      setActiveFlow(updated);
      setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
      toast.success("Form added to flow");
      setAddOpen(false);
      setAddFormId(null);
      setAddRequired(true);
      setAddConfirmOpen(false);
    } else if (addMode === "new" && addNewTitle.trim()) {
      const newForm: Form = {
        id: Date.now(),
        name: addNewTitle.trim(),
        formType: "standard",
        createdBy: "Admin User",
        fieldCount: 0,
        fields: [],
        status: "draft",
        submissions: 0,
        enabled: true,
        description: "",
        createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        lastUpdated: new Date().toISOString(),
      };
      setForms(prev => [...prev, newForm]);
      const updated = { ...activeFlow, steps: [...activeFlow.steps, { formId: newForm.id, required: addRequired }] };
      setActiveFlow(updated);
      setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
      setAddOpen(false);
      setAddNewTitle("");
      setAddRequired(true);
      setAddConfirmOpen(false);
      setActiveBuilderForm(newForm);
      setIsBuilderDrawerOpen(true);
    }
  };

  const handleAddFormClick = () => {
    if (activeFlow?.hasActiveClients) {
      setAddConfirmOpen(true);
    } else {
      doAddFormToFlow();
    }
  };


  // Preview: build ordered list of screens based on which steps are enabled
  const previewForms = activeFlow ? activeFlow.steps.map(s => forms.find(f => f.id === s.formId)).filter(Boolean) as Form[] : [];
  const previewScreens: { type: "welcome" | "form" | "thankYou"; formIndex?: number }[] = [];
  if (activeFlow && activeFlow.showWelcomeStep !== false) previewScreens.push({ type: "welcome" });
  previewForms.forEach((_, i) => previewScreens.push({ type: "form", formIndex: i }));
  if (activeFlow && activeFlow.showThankYouStep !== false) previewScreens.push({ type: "thankYou" });
  const currentScreen = previewScreens[previewStep] ?? null;
  const isThankYouStep = currentScreen?.type === "thankYou";
  const isWelcomeScreen = currentScreen?.type === "welcome";
  const currentPreviewForm = currentScreen?.type === "form" ? previewForms[currentScreen.formIndex!] : null;
  const currentStepConfig = currentScreen?.type === "form" ? activeFlow?.steps[currentScreen.formIndex!] : null;
  const totalPreviewSteps = previewForms.length + 1; // kept for legacy disabled check

  const isPreviewStepValid = () => true;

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

        {/* Stats Cards — thin capsule style */}
        <div className="mtb-kpi-strip grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="bg-surface border border-border shadow-xs rounded-xl px-3 py-1.5 flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide shrink-0 whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>SUBMISSIONS 7D</span>
            <span className="text-base font-bold flex-1 text-center" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{stats.submissions7d}</span>
            <span className="text-[10px] shrink-0 whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>vs prior: {stats.submissionsPrior7d}</span>
          </div>
          <div className="bg-surface border border-border shadow-xs rounded-xl px-3 py-1.5 flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide shrink-0" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>ACTIVE FORMS</span>
            <span className="text-base font-bold flex-1 text-center" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{stats.activeForms.total}</span>
            <span className="text-[10px] shrink-0 whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>{stats.activeForms.live} live</span>
          </div>
          <div className="bg-surface border border-border shadow-xs rounded-xl px-3 py-1.5 flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide shrink-0" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>TOP PERFORMER</span>
            <span className="text-xs font-bold flex-1 text-center truncate" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{stats.topPerformer.name}</span>
            <span className="text-[10px] shrink-0 whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>{stats.topPerformer.total} subs</span>
          </div>
          <div className="bg-surface border border-border shadow-xs rounded-xl px-3 py-1.5 flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide shrink-0" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>USAGE</span>
            <span className="text-base font-bold flex-1 text-center" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{stats.submissionUsage.current}<span className="text-xs font-normal text-muted-foreground">/{stats.submissionUsage.limit}</span></span>
            <span className="text-[10px] shrink-0" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>{stats.submissionUsage.status}</span>
          </div>
        </div>

        {/* Tab Content */}
        {mainTab === "submissions" && (
          <SubmissionsTab
            submissions={submissions}
            forms={forms}
            onViewSubmission={sub => setViewingClient({ clientId: sub.clientId, formId: sub.formId, submissionDate: sub.date })}
            mainTab={mainTab}
            setMainTab={setMainTab}
            onNewForm={handleOpenNewFormBuilder}
          />
        )}

        {mainTab === "forms" && (
          <>
            {/* ── Forms sub-tab ── */}
            {formsSubTab === "forms" && (
              <div className="space-y-4">
                {/* Unified Filter bar powered by PageTopBar */}
                <PageTopBar
                  isBottomPanelAttached={true}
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
                  leftElement={
                    <div className="inline-flex items-center p-1 bg-muted/60 border border-border rounded-xl gap-0.5 shrink-0 ml-1">
                      {(["forms", "flows"] as const).map(sub => (
                        <button
                          key={sub}
                          onClick={() => setFormsSubTab(sub)}
                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            formsSubTab === sub
                              ? "bg-surface text-foreground shadow-2xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {sub === "forms" ? "All Forms" : "Form Flows"}
                        </button>
                      ))}
                    </div>
                  }
                  primaryAction={{
                    label: "New form",
                    icon: <Plus className="w-4 h-4" />,
                    onClick: handleOpenNewFormBuilder,
                  }}
                />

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

            {/* ── Form Flows sub-tab ── */}
            {formsSubTab === "flows" && (
              <div className="space-y-4">
                {/* Flow detail view */}
                {activeFlow !== null ? (
                  <div className="space-y-6">
                    {/* Header row */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={() => { setActiveFlow(null); setEditingFlowName(false); setAddOpen(false); }}
                          className="flex items-center gap-1.5 text-sm shrink-0 hover:text-foreground transition-colors"
                          style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                        >
                          <ArrowLeft className="w-4 h-4" />
                          Back to Form Flows
                        </button>
                        <span style={{ color: "var(--fg-subtle-alt4)" }}>·</span>
                        {editingFlowName ? (
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="flex-1 min-w-0">
                              <input
                                autoFocus
                                value={flowNameDraft}
                                onChange={e => { setFlowNameDraft(e.target.value); setFlowNameError(false); }}
                                onBlur={handleFlowNameSave}
                                onKeyDown={e => {
                                  if (e.key === "Enter") handleFlowNameSave();
                                  if (e.key === "Escape") { setEditingFlowName(false); setFlowNameError(false); }
                                }}
                                className="px-2 py-1 border border-border rounded-lg text-base font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 w-full"
                                style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}
                              />
                              {flowNameError && <p className="text-xs text-danger-fg-500 mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>Flow name can't be empty</p>}
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditingFlowName(true); setFlowNameDraft(activeFlow.name); setFlowNameError(false); }}
                            className="flex items-center gap-2 group hover:text-fg-max-alt transition-colors"
                          >
                            <h2 className="text-lg font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>{activeFlow.name}</h2>
                            <Pencil className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--fg-muted-alt2)" }} />
                          </button>
                        )}
                      </div>
                      <button
                        onClick={() => { setPreviewOpen(true); setPreviewStep(0); setPreviewValues({}); }}
                        className="shrink-0 flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-scrim text-fg-on-emphasis hover:bg-scrim/90 transition-colors"
                        style={{ fontFamily: "DM Sans, sans-serif" }}
                      >
                        <Eye className="w-4 h-4" />
                        Preview
                      </button>
                    </div>

                    {/* Welcome Step - always first, editable */}
                    {activeFlow.showWelcomeStep === false ? (
                      <div className="bg-surface-subtle rounded-xl border border-dashed border-border p-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-surface-strong-alt flex items-center justify-center text-xs font-bold text-fg-subtle-alt">W</div>
                          <span className="text-sm text-muted-foreground" style={{ fontFamily: "DM Sans, sans-serif" }}>Welcome Message</span>
                          <span className="text-xs text-muted-foreground italic">(removed)</span>
                        </div>
                        <button
                          onClick={() => {
                            const updated = { ...activeFlow, showWelcomeStep: true };
                            setActiveFlow(updated);
                            setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                          }}
                          className="text-xs font-medium hover:underline"
                          style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                        >
                          Restore
                        </button>
                      </div>
                    ) : (
                      <div className="bg-surface rounded-xl border border-border shadow-sm p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-accent-green-100 flex items-center justify-center text-xs font-bold text-accent-green-fg-700">W</div>
                            <span className="text-sm font-semibold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>Welcome Message</span>
                            <span className="text-xs text-muted-foreground">(always first)</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => { setEditingWelcome(true); setWelcomeDraft(activeFlow.welcomeMessage); }}
                              className="text-xs text-primary hover:underline"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                const welcomeIndex = previewScreens.findIndex(s => s.type === "welcome");
                                setPreviewStep(welcomeIndex >= 0 ? welcomeIndex : 0);
                                setPreviewValues({});
                                setPreviewOpen(true);
                              }}
                              className="text-xs font-medium hover:underline"
                              style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                            >
                              View
                            </button>
                            <button
                              onClick={() => {
                                const updated = { ...activeFlow, showWelcomeStep: false };
                                setActiveFlow(updated);
                                setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                              }}
                              className="text-xs font-medium hover:underline"
                              style={{ fontFamily: "Outfit, sans-serif", color: "var(--danger-fg-500-alt)" }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        {editingWelcome ? (
                          <textarea
                            autoFocus
                            value={welcomeDraft}
                            onChange={e => setWelcomeDraft(e.target.value)}
                            onBlur={() => {
                              const updated = { ...activeFlow, welcomeMessage: welcomeDraft };
                              setActiveFlow(updated);
                              setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                              setEditingWelcome(false);
                            }}
                            rows={3}
                            className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground italic" style={{ fontFamily: "Outfit, sans-serif" }}>
                            "{activeFlow.welcomeMessage}"
                          </p>
                        )}
                      </div>
                    )}

                    {/* Order of Forms */}
                    <div className="bg-surface rounded-xl border border-border shadow-sm p-5 space-y-4">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>Order of Forms</h3>
                        <span className="px-2 py-0.5 rounded-full bg-surface-muted-alt text-xs font-medium" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>{activeFlow.steps.length}</span>
                      </div>

                      {activeFlow.steps.length === 0 ? (
                        <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>This flow has no forms yet.</p>
                      ) : (
                        <div className="space-y-0">
                          {activeFlow.steps.map((step, idx) => {
                            const stepForm = forms.find(f => f.id === step.formId);
                            return (
                              <div key={`${step.formId}-${idx}`} className="flex gap-3">
                                {/* Left connector line */}
                                <div className="flex flex-col items-center w-6 shrink-0">
                                  <div className="w-6 h-6 rounded-full bg-surface-muted-alt flex items-center justify-center text-xs font-bold shrink-0 mt-3" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-muted-alt2)" }}>
                                    {idx + 1}
                                  </div>
                                  {idx < activeFlow.steps.length - 1 && (
                                    <div className="w-px flex-1 bg-surface-strong-alt mt-1 mb-1" />
                                  )}
                                </div>
                                {/* Step card */}
                                <div
                                  className="flex-1 flex items-center justify-between gap-3 py-3 px-4 mb-2 bg-surface-subtle rounded-xl border border-border"
                                  draggable
                                  onDragStart={() => handleStepDragStart(idx)}
                                  onDragOver={e => handleStepDragOver(e, idx)}
                                  onDrop={() => handleStepDrop(idx)}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <GripVertical className="w-4 h-4 shrink-0 cursor-grab" style={{ color: "var(--fg-subtle-alt4)" }} />
                                    <div>
                                      <p className="text-xs font-medium mb-0.5" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                                        {ordinalSuffix(idx + 1)} form
                                      </p>
                                      <p
                                        className="text-sm font-semibold cursor-pointer hover:underline"
                                        style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}
                                        onClick={() => stepForm && setDrawerForm(stepForm)}
                                      >
                                        {stepForm?.name ?? `Form #${step.formId}`}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-4 shrink-0">
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={step.required}
                                        onChange={e => {
                                          const newSteps = activeFlow.steps.map((s, i) => i === idx ? { ...s, required: e.target.checked } : s);
                                          const updated = { ...activeFlow, steps: newSteps };
                                          setActiveFlow(updated);
                                          setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                                        }}
                                        className="rounded border-line-strong-alt"
                                      />
                                      <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>Required</span>
                                    </label>
                                    {stepForm && (
                                      <button
                                        onClick={() => setDrawerForm(stepForm)}
                                        className="text-xs font-medium hover:underline"
                                        style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                                      >
                                        View
                                      </button>
                                    )}
                                    <button
                                      onClick={() => {
                                        const newSteps = activeFlow.steps.filter((_, i) => i !== idx);
                                        const updated = { ...activeFlow, steps: newSteps };
                                        setActiveFlow(updated);
                                        setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                                      }}
                                      className="text-xs font-medium hover:underline"
                                      style={{ fontFamily: "Outfit, sans-serif", color: "var(--danger-fg-500-alt)" }}
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Add a form control */}
                      {!addOpen ? (
                        <button
                          onClick={() => { setAddOpen(true); setAddMode("existing"); setAddFormId(null); setAddNewTitle(""); setAddRequired(true); }}
                          className="flex items-center gap-2 text-sm font-medium hover:text-foreground transition-colors"
                          style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                        >
                          <Plus className="w-4 h-4" />
                          Add a Form to this Form Flow
                        </button>
                      ) : (
                        <div className="border border-border rounded-xl p-4 space-y-3 bg-surface-subtle">
                          {addMode === "existing" ? (
                            <>
                              <p className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>Select an existing form</p>
                              <select
                                value={addFormId ?? ""}
                                onChange={e => setAddFormId(e.target.value ? Number(e.target.value) : null)}
                                className={SELECT_STYLE + " w-full"}
                                style={SELECT_INLINE}
                              >
                                <option value="">Choose a form…</option>
                                {forms.filter(f => !activeFlow.steps.some(s => s.formId === f.id)).map(f => (
                                  <option key={f.id} value={f.id}>{f.name}</option>
                                ))}
                              </select>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={addRequired} onChange={e => setAddRequired(e.target.checked)} className="rounded border-line-strong-alt" />
                                <span className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>Set form as required</span>
                              </label>
                              <div className="flex items-center gap-3">
                                <button
                                  disabled={addFormId === null || addConfirmOpen}
                                  onClick={handleAddFormClick}
                                  className="px-4 py-2 bg-scrim text-fg-on-emphasis rounded-lg text-sm font-semibold hover:bg-scrim/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                  style={{ fontFamily: "DM Sans, sans-serif" }}
                                >
                                  Add
                                </button>
                                <button onClick={() => setAddOpen(false)} className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>Cancel</button>
                              </div>
                              <button onClick={() => setAddMode("new")} className="text-xs underline" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                                Or create a new form
                              </button>
                            </>
                          ) : (
                            <>
                              <p className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>Create a new form</p>
                              <input
                                type="text"
                                placeholder="New form title"
                                value={addNewTitle}
                                onChange={e => setAddNewTitle(e.target.value)}
                                className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              />
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={addRequired} onChange={e => setAddRequired(e.target.checked)} className="rounded border-line-strong-alt" />
                                <span className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>Set form as required</span>
                              </label>
                              <div className="flex items-center gap-3">
                                <button
                                  disabled={!addNewTitle.trim() || addConfirmOpen}
                                  onClick={handleAddFormClick}
                                  className="px-4 py-2 bg-scrim text-fg-on-emphasis rounded-lg text-sm font-semibold hover:bg-scrim/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                  style={{ fontFamily: "DM Sans, sans-serif" }}
                                >
                                  Add
                                </button>
                                <button onClick={() => setAddOpen(false)} className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>Cancel</button>
                              </div>
                              <button onClick={() => setAddMode("existing")} className="text-xs underline" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                                Or use an existing form
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Thank You Step - always last, editable */}
                    {activeFlow.showThankYouStep === false ? (
                      <div className="bg-surface-subtle rounded-xl border border-dashed border-border p-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-surface-strong-alt flex items-center justify-center text-xs font-bold text-fg-subtle-alt">T</div>
                          <span className="text-sm text-muted-foreground" style={{ fontFamily: "DM Sans, sans-serif" }}>Thank You Message</span>
                          <span className="text-xs text-muted-foreground italic">(removed)</span>
                        </div>
                        <button
                          onClick={() => {
                            const updated = { ...activeFlow, showThankYouStep: true };
                            setActiveFlow(updated);
                            setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                          }}
                          className="text-xs font-medium hover:underline"
                          style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                        >
                          Restore
                        </button>
                      </div>
                    ) : (
                      <div className="bg-surface rounded-xl border border-border shadow-sm p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-primary-100 flex items-center justify-center text-xs font-bold text-primary-fg-700">T</div>
                            <span className="text-sm font-semibold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>Thank You Message</span>
                            <span className="text-xs text-muted-foreground">(always last)</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => { setEditingThankYou(true); setThankYouDraft(activeFlow.thankYouMessage); }}
                              className="text-xs text-primary hover:underline"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                const thankYouIndex = previewScreens.findIndex(s => s.type === "thankYou");
                                const idx = thankYouIndex >= 0 ? thankYouIndex : Math.max(0, previewScreens.length - 1);
                                setPreviewStep(idx);
                                setPreviewValues({});
                                setPreviewOpen(true);
                              }}
                              className="text-xs font-medium hover:underline"
                              style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                            >
                              View
                            </button>
                            <button
                              onClick={() => {
                                const updated = { ...activeFlow, showThankYouStep: false };
                                setActiveFlow(updated);
                                setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                              }}
                              className="text-xs font-medium hover:underline"
                              style={{ fontFamily: "Outfit, sans-serif", color: "var(--danger-fg-500-alt)" }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        {editingThankYou ? (
                          <textarea
                            autoFocus
                            value={thankYouDraft}
                            onChange={e => setThankYouDraft(e.target.value)}
                            onBlur={() => {
                              const updated = { ...activeFlow, thankYouMessage: thankYouDraft };
                              setActiveFlow(updated);
                              setFlows(flows.map(fl => fl.id === activeFlow.id ? updated : fl));
                              setEditingThankYou(false);
                            }}
                            rows={3}
                            className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground italic" style={{ fontFamily: "Outfit, sans-serif" }}>
                            "{activeFlow.thankYouMessage}"
                          </p>
                        )}
                      </div>
                    )}

                    {/* Add confirmation modal */}
                    {addConfirmOpen && (
                      <div className="fixed inset-0 z-50 bg-scrim/40 flex items-center justify-center">
                        <div className="bg-surface rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl space-y-4">
                          <h3 className="text-base font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>Add New Form to Form Flow</h3>
                          <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                            Clients who have already started or completed this flow won't automatically be prompted for the new form. You can send a completion request separately after adding.
                          </p>
                          <div className="flex gap-3 justify-end">
                            <button onClick={() => setAddConfirmOpen(false)} className="px-4 py-2 border border-border rounded-lg text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>Cancel</button>
                            <button
                              onClick={() => { setAddConfirmOpen(false); doAddFormToFlow(); }}
                              className="px-4 py-2 bg-scrim text-fg-on-emphasis rounded-lg text-sm font-semibold hover:bg-scrim/90 transition-colors"
                              style={{ fontFamily: "DM Sans, sans-serif" }}
                            >
                              Add Form to Form Flow
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* ── Flows list view ── */
                  <div className="space-y-4">
                    {/* Unified Filter bar for Form Flows */}
                    <div className="bg-card rounded-t-xl p-2.5 px-3 border border-border shadow-xs">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        {/* Main Tab Switcher in search bar */}
                        <div className="inline-flex bg-surface-muted-alt p-0.5 rounded-lg border border-border shrink-0">
                          {(["submissions", "forms"] as const).map(tab => (
                            <button
                              key={tab}
                              onClick={() => setMainTab(tab)}
                              className={`px-3 py-1 text-xs font-semibold rounded-md transition-all capitalize ${
                                mainTab === tab
                                  ? "bg-emphasis-soft-alt3 text-fg-on-emphasis shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              {tab}
                            </button>
                          ))}
                        </div>

                        {/* Secondary sub-tab row (All Forms / Form Flows) */}
                        <div className="inline-flex items-center p-1 bg-muted/60 border border-border rounded-xl gap-0.5 shrink-0">
                          {(["forms", "flows"] as const).map(sub => (
                            <button
                              key={sub}
                              onClick={() => setFormsSubTab(sub)}
                              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                formsSubTab === sub
                                  ? "bg-surface text-foreground shadow-2xs"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              {sub === "forms" ? "All Forms" : "Form Flows"}
                            </button>
                          ))}
                        </div>

                        <div className="relative flex-1 min-w-[200px]">
                          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Search form flows…"
                            value={flowSearch}
                            onChange={e => setFlowSearch(e.target.value)}
                            className="w-full h-[36px] bg-input-background border border-input rounded-lg pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary-500"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          />
                        </div>

                        <button
                          onClick={() => setIsCreateFlowDrawerOpen(true)}
                          className="flex items-center gap-1.5 bg-emphasis-soft-alt3 hover:bg-scrim text-fg-on-emphasis rounded-lg px-3.5 h-[36px] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <Plus className="w-4 h-4" />
                          Create form flow
                        </button>
                      </div>
                    </div>

                    {/* Flows table or empty state */}
                    {flows.filter(fl => fl.name.toLowerCase().includes(flowSearch.toLowerCase())).length === 0 ? (
                      <div className="bg-surface rounded-xl border border-border shadow-sm p-12 text-center space-y-4">
                        <div className="w-12 h-12 bg-surface-muted-alt rounded-full flex items-center justify-center mx-auto">
                          <FileText className="w-6 h-6 text-muted-foreground" />
                        </div>
                        <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                          No form flows yet — create one to guide new contacts through a sequence of forms automatically
                        </p>
                        <button
                          onClick={() => setIsCreateFlowDrawerOpen(true)}
                          className="inline-flex items-center gap-2 bg-scrim text-fg-on-emphasis rounded-lg px-4 py-2 text-sm font-semibold hover:bg-scrim/90 transition-colors cursor-pointer"
                          style={{ fontFamily: "DM Sans, sans-serif" }}
                        >
                          <Plus className="w-4 h-4" />
                          Create form flow
                        </button>
                      </div>
                    ) : (
                    (() => {
                      const flowCols: TableColumn<IntakeFlow>[] = [
                        {
                          id: "name",
                          header: "Name",
                          align: "left",
                          render: (flow) => (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDrawerFlow(flow);
                              }}
                              className="text-xs font-medium hover:underline text-left cursor-pointer"
                              style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}
                            >
                              {flow.name}
                            </button>
                          ),
                        },
                        {
                          id: "status",
                          header: "Status",
                          align: "center",
                          render: () => (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-accent-green-100 text-accent-green-fg-700"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span className="w-1 h-1 rounded-full bg-accent-green-600" />
                              Active
                            </span>
                          ),
                        },
                        {
                          id: "submissions",
                          header: "Submissions",
                          align: "center",
                          render: (flow) => (
                            <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>
                              {flow.steps.reduce((sum, step) => {
                                const f = forms.find((frm) => frm.id === step.formId);
                                return sum + (f?.submissions ?? 0);
                              }, 0)}
                            </span>
                          ),
                        },
                        {
                          id: "createdBy",
                          header: "Created By",
                          align: "left",
                          render: (flow) => (
                            <div className="flex items-center gap-1.5">
                              <div
                                className="w-5 h-5 rounded-full bg-surface-strong-alt text-[10px] flex items-center justify-center font-medium shrink-0"
                                style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
                              >
                                {getInitials(flow.senderName)}
                              </div>
                              <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                                {flow.senderName}
                              </span>
                            </div>
                          ),
                        },
                        {
                          id: "lastUpdated",
                          header: "Last Updated",
                          align: "center",
                          render: (flow) => (
                            <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                              {flow.createdAt}
                            </span>
                          ),
                        },
                        {
                          id: "enabled",
                          header: "Enabled",
                          align: "center",
                          render: (flow) => (
                            <label className="flex items-center justify-center cursor-pointer" onClick={(e) => e.stopPropagation()}>
                              <div className="relative">
                                <input
                                  type="checkbox"
                                  checked={flow.enabled ?? true}
                                  onChange={() => {
                                    const updated = flows.map((fl) =>
                                      fl.id === flow.id ? { ...fl, enabled: !(fl.enabled ?? true) } : fl
                                    );
                                    setFlows(updated);
                                    toast.success(`${flow.name} ${(flow.enabled ?? true) ? "disabled" : "enabled"}`);
                                  }}
                                  className="sr-only peer"
                                />
                                <div className="w-8 h-4 bg-surface-strong-alt peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-surface after:border-line-strong-alt after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-primary" />
                              </div>
                            </label>
                          ),
                        },
                      ];

                      const flowActions: TableRowAction<IntakeFlow>[] = [
                        {
                          label: "Edit",
                          icon: <Edit2 className="w-3.5 h-3.5 text-muted-foreground" />,
                          onClick: (flow) => setDrawerFlow(flow),
                        },
                        {
                          label: "Share",
                          icon: <Share2 className="w-3.5 h-3.5 text-muted-foreground" />,
                          onClick: (flow) => setShareTarget({ id: flow.id, name: flow.name, kind: "flow" }),
                        },
                        {
                          label: "Duplicate",
                          icon: <Copy className="w-3.5 h-3.5 text-muted-foreground" />,
                          onClick: (flow) => {
                            const dup: IntakeFlow = { ...flow, id: Date.now(), name: flow.name + " (Copy)", createdAt: "Jun 16, 2026" };
                            setFlows((prev) => [...prev, dup]);
                            toast.success("Flow duplicated");
                          },
                        },
                        {
                          label: "Delete",
                          icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
                          isDanger: true,
                          onClick: (flow) => {
                            setFlows(flows.filter((fl) => fl.id !== flow.id));
                            toast.success("Flow deleted");
                          },
                        },
                      ];

                      const filteredFlows = flows.filter((fl) => fl.name.toLowerCase().includes(flowSearch.toLowerCase()));

                      return (
                        <TableComponent
                          data={filteredFlows}
                          columns={flowCols}
                          getRowId={(flow) => flow.id}
                          rowActions={flowActions}
                          selectedIds={selectedFlows}
                          onSelectionChange={(ids) => setSelectedFlows(new Set(Array.from(ids) as number[]))}
                          onRowClick={(flow) => setDrawerFlow(flow)}
                          defaultRowsPerPage={20}
                          emptyMessage="No matching form flows found."
                        />
                      );
                    })()
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ─── Create Form Flow Side Drawer ─── */}
      <FormFlowCreateDrawer
        isOpen={isCreateFlowDrawerOpen}
        onClose={() => setIsCreateFlowDrawerOpen(false)}
        onCreated={(newFlow) => {
          const updated = [newFlow, ...flows.filter((f) => f.id !== newFlow.id)];
          setFlows(updated);
          saveStoredFlows(updated);
          setDrawerFlow(newFlow);
        }}
        availableForms={forms}
      />

      {/* ─── Create Form Side Drawer ─── */}
      <FormCreateDrawer
        isOpen={isCreateFormDrawerOpen}
        onClose={() => setIsCreateFormDrawerOpen(false)}
        onContinueToBuilder={(createdForm) => {
          setForms(getStoredForms());
          setActiveBuilderForm(createdForm);
          setIsBuilderDrawerOpen(true);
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

      {/* Form flow detail drawer */}
      <IntakeFlowDrawer
        flow={drawerFlow}
        forms={forms}
        onClose={() => setDrawerFlow(null)}
        onEdit={fl => { setDrawerFlow(null); setActiveFlow(fl); }}
        onOpenPreview={fl => { setDrawerFlow(null); setActiveFlow(fl); setPreviewOpen(true); setPreviewStep(0); }}
      />

      {/* ─── Shared Form Builder Side Drawer ─── */}
      <FormBuilderDrawer
        isOpen={isBuilderDrawerOpen}
        onClose={() => {
          setIsBuilderDrawerOpen(false);
          setActiveBuilderForm(null);
        }}
        initialForm={activeBuilderForm}
        returnTo="/web-forms"
        onSaveSuccess={(savedForm) => {
          setForms(getStoredForms());
        }}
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

      {/* Preview overlay */}
      {previewOpen && activeFlow && (
        <div className="fixed inset-0 z-50 bg-surface flex flex-col">
          {/* Top bar */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <button
              disabled={previewStep === 0}
              onClick={() => setPreviewStep(s => Math.max(0, s - 1))}
              className="flex items-center gap-1.5 text-sm disabled:opacity-40 hover:text-foreground transition-colors"
              style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <p className="text-sm font-medium" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
              {isWelcomeScreen ? "Welcome" : isThankYouStep ? "Thank You" : currentScreen?.type === "form" ? `Step ${previewStep + 1 - (activeFlow?.showWelcomeStep !== false ? 1 : 0)} of ${previewForms.length}` : ""}
            </p>
            <div className="flex items-center gap-2">
              <button
                disabled={previewScreens.length === 0}
                onClick={() => {
                  if (previewStep >= previewScreens.length - 1) {
                    setPreviewOpen(false);
                    setActiveFlow(null);
                  } else {
                    setPreviewStep(s => s + 1);
                  }
                }}
                className="px-4 py-1.5 bg-scrim text-fg-on-emphasis rounded-lg text-sm font-semibold hover:bg-scrim/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                style={{ fontFamily: "DM Sans, sans-serif" }}
              >
                {previewStep >= previewScreens.length - 1 ? "Close Preview" : "Next"}
              </button>
              <button
                onClick={() => {
                  setPreviewOpen(false);
                  setActiveFlow(null);
                }}
                className="flex items-center gap-1.5 text-sm hover:text-foreground transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
              >
                Close Preview
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-auto flex items-start justify-center px-6 py-10">
            <div className="w-full max-w-xl">
              {isWelcomeScreen ? (
                /* Welcome screen */
                <div className="bg-surface rounded-2xl border border-border shadow-sm p-8 space-y-5 text-center">
                  <h2 className="text-2xl font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>
                    Welcome [Client Name],
                  </h2>
                  {editingWelcome ? (
                    <textarea
                      autoFocus
                      value={welcomeDraft}
                      onChange={e => setWelcomeDraft(e.target.value)}
                      onBlur={() => {
                        setActiveFlow({ ...activeFlow, welcomeMessage: welcomeDraft });
                        setFlows(flows.map(fl => fl.id === activeFlow.id ? { ...fl, welcomeMessage: welcomeDraft } : fl));
                        setEditingWelcome(false);
                      }}
                      rows={4}
                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    />
                  ) : (
                    <div className="group relative">
                      <p className="text-base" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                        {activeFlow.welcomeMessage}
                      </p>
                      <button
                        onClick={() => { setEditingWelcome(true); setWelcomeDraft(activeFlow.welcomeMessage); }}
                        className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Pencil className="w-3.5 h-3.5" style={{ color: "var(--fg-muted-alt2)" }} />
                      </button>
                    </div>
                  )}
                  <p className="text-sm italic" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                    — {activeFlow.senderName}
                  </p>
                  {previewForms.length === 0 && (
                    <p className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                      Add a form to preview it here
                    </p>
                  )}
                </div>
              ) : isThankYouStep ? (
                /* Thank You screen */
                <div className="bg-surface rounded-2xl border border-border shadow-sm p-8 space-y-5 text-center">
                  <div className="w-16 h-16 bg-accent-green-100 rounded-full flex items-center justify-center mx-auto">
                    <svg className="w-8 h-8 text-accent-green-fg-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h2 className="text-2xl font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>
                    All Done!
                  </h2>
                  {editingThankYou ? (
                    <textarea
                      autoFocus
                      value={thankYouDraft}
                      onChange={e => setThankYouDraft(e.target.value)}
                      onBlur={() => {
                        const updated = { ...activeFlow, thankYouMessage: thankYouDraft };
                        setActiveFlow(updated);
                        setFlows(flows.map(fl => fl.id === activeFlow!.id ? updated : fl));
                        setEditingThankYou(false);
                      }}
                      rows={3}
                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    />
                  ) : (
                    <div className="group relative">
                      <p className="text-base" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}>
                        {activeFlow.thankYouMessage}
                      </p>
                      <button
                        onClick={() => { setEditingThankYou(true); setThankYouDraft(activeFlow.thankYouMessage); }}
                        className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Pencil className="w-3.5 h-3.5" style={{ color: "var(--fg-muted-alt2)" }} />
                      </button>
                    </div>
                  )}
                </div>
              ) : currentPreviewForm ? (
                /* Form step */
                <div className="bg-surface rounded-2xl border border-border shadow-sm p-8 space-y-5">
                  <h2 className="text-xl font-bold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-max-alt)" }}>
                    {currentPreviewForm.name}
                  </h2>
                  <div className="space-y-4">
                    {currentPreviewForm.fields.map((field, idx) => {
                      const key = `${previewStep}-${field.label}`;
                      const val = previewValues[key] || "";
                      return (
                        <div key={idx} className="space-y-1">
                          <label className="text-sm font-medium" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}>
                            {field.label}
                            {field.required && <span className="ml-1 text-danger-fg-400">*</span>}
                          </label>
                          {field.type === "textarea" ? (
                            <textarea
                              value={val}
                              onChange={e => setPreviewValues(prev => ({ ...prev, [key]: e.target.value }))}
                              placeholder={field.placeholder}
                              rows={3}
                              className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            />
                          ) : field.type === "select" ? (
                            <select
                              value={val}
                              onChange={e => setPreviewValues(prev => ({ ...prev, [key]: e.target.value }))}
                              className={SELECT_STYLE + " w-full"}
                              style={SELECT_INLINE}
                            >
                              <option value="">{field.placeholder || "Select…"}</option>
                            </select>
                          ) : (
                            <input
                              type={field.type}
                              value={val}
                              onChange={e => setPreviewValues(prev => ({ ...prev, [key]: e.target.value }))}
                              placeholder={field.placeholder}
                              className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

        </div>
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
