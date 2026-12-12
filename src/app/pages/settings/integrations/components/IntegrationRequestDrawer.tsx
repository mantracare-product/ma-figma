import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import { useAuth } from "../../../../context/AuthContext";
import { useOrganization } from "../../../../context/OrganizationContext";
import {
  INTEGRATION_REQUESTS_EVENT,
  LIMITS,
  STATUS_LABEL,
  createIntegrationRequest,
  isValidUrl,
  listMyIntegrationRequests,
  validateRequestInput,
  type RequestStatus,
} from "../../../../../lib/integrationRequestsStore";

export const STATUS_CHIP: Record<RequestStatus, string> = {
  new: "bg-surface-muted text-fg-secondary",
  in_review: "bg-warning-50 text-warning-fg-700",
  planned: "bg-primary-50 text-primary-fg-700",
  live: "bg-success-50 text-success-fg-700",
  declined: "bg-accent-rose-50 text-accent-rose-fg-700",
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const input = "w-full px-3 py-2 bg-surface border border-line rounded-xl text-sm outline-none focus:border-brand";

/** Right-side drawer: submit an integration request, or browse "My requests" with admin replies. */
export default function IntegrationRequestDrawer({ isOpen, onClose }: Props) {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const [view, setView] = useState<"form" | "sent" | "list" | "detail">("form");
  const [subject, setSubject] = useState("");
  const [integrationName, setIntegrationName] = useState("");
  const [reason, setReason] = useState("");
  const [links, setLinks] = useState<string[]>([""]);
  const [touched, setTouched] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setView("form");
    setSubject("");
    setIntegrationName("");
    setReason("");
    setLinks([""]);
    setTouched(false);
  }, [isOpen]);

  useEffect(() => {
    const bump = () => setRevision((r) => r + 1);
    window.addEventListener(INTEGRATION_REQUESTS_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(INTEGRATION_REQUESTS_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  const orgId = activeOrganization?.id || "";
  const mine = useMemo(() => (isOpen ? listMyIntegrationRequests(orgId) : []), [isOpen, orgId, revision, view]);
  const selected = mine.find((r) => r.id === selectedId) || null;

  const cleanLinks = links.map((l) => l.trim()).filter(Boolean);
  const errors = validateRequestInput({ subject, integrationName, reason, links: cleanLinks });
  const valid = Object.keys(errors).length === 0;

  const submit = () => {
    setTouched(true);
    if (!valid) return;
    try {
      createIntegrationRequest(
        {
          userId: user?.id || user?.email || "user",
          name: user?.name || "User",
          email: user?.email || "",
          orgId,
          orgName: activeOrganization?.name,
        },
        { subject, integrationName, reason, links: cleanLinks }
      );
      setView("sent");
      toast.success("Integration request sent");
    } catch (e: any) {
      toast.error(e?.message || "Could not send your request");
    }
  };

  const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const err = (k: string) => (touched && errors[k] ? <p className="m-0 mt-1 text-[11px] text-accent-rose-fg-600">{errors[k]}</p> : null);

  const footer =
    view === "form" ? (
      <div className="flex items-center justify-end gap-2.5 w-full">
        <button type="button" onClick={onClose} className="px-4 py-2 border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt2 hover:bg-surface-subtle cursor-pointer">
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!valid}
          className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Submit request
        </button>
      </div>
    ) : view === "sent" ? (
      <div className="flex justify-end w-full">
        <button type="button" onClick={onClose} className="px-5 py-2 bg-emphasis-soft-alt3 text-fg-on-emphasis rounded-lg text-xs font-semibold cursor-pointer">
          Done
        </button>
      </div>
    ) : undefined;

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Request an integration"
      subtitle="Tell us which tool you need and why."
      width="max-w-[520px]"
      zIndex={2000}
      headerRight={
        view === "form" || view === "list" ? (
          <button
            type="button"
            onClick={() => setView(view === "form" ? "list" : "form")}
            className="text-xs font-semibold text-primary-fg-700-alt hover:underline cursor-pointer"
          >
            {view === "form" ? `My requests${mine.length ? ` (${mine.length})` : ""}` : "New request"}
          </button>
        ) : undefined
      }
      bodyClassName="p-5 space-y-4 bg-surface"
      footer={footer}
    >
      {view === "form" && (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">Subject *</label>
            <input className={input} value={subject} maxLength={LIMITS.subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Sync leads with our CRM" />
            {err("subject")}
          </div>
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">Integration name *</label>
            <input className={input} value={integrationName} onChange={(e) => setIntegrationName(e.target.value)} placeholder="e.g. Zoho CRM" />
            {err("integrationName")}
          </div>
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">Why do you need it? *</label>
            <textarea className={input} rows={5} value={reason} maxLength={LIMITS.reasonMax} onChange={(e) => setReason(e.target.value)} />
            <div className="flex justify-between">
              <div>{err("reason")}</div>
              <span className="text-[11px] text-fg-subtle tabular-nums">
                {reason.length}/{LIMITS.reasonMax}
              </span>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">Resources (optional)</label>
            <div className="flex flex-col gap-2">
              {links.map((l, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    className={`${input} ${l.trim() && !isValidUrl(l) ? "!border-accent-rose-400" : ""}`}
                    value={l}
                    onChange={(e) => setLinks((p) => p.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder="API docs, help article, Postman collection..."
                  />
                  {links.length > 1 && (
                    <button type="button" onClick={() => setLinks((p) => p.filter((_, j) => j !== i))} aria-label="Remove link" className="w-8 h-8 rounded-lg hover:bg-surface-muted text-fg-muted flex items-center justify-center cursor-pointer shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {err("links")}
              {links.length < LIMITS.links && (
                <button type="button" onClick={() => setLinks((p) => [...p, ""])} className="self-start inline-flex items-center gap-1 text-xs font-semibold text-primary-fg-700-alt hover:underline cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Add another link
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {view === "sent" && (
        <div className="flex flex-col items-center text-center gap-3 py-10">
          <CheckCircle2 className="w-12 h-12 text-success-fg-600" />
          <h3 className="m-0 text-base font-bold text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>Request sent</h3>
          <p className="m-0 text-sm text-fg-tertiary max-w-xs">We&apos;ll get back to you by email, and you can track it under My requests.</p>
          <button type="button" onClick={() => setView("list")} className="text-xs font-semibold text-primary-fg-700-alt hover:underline cursor-pointer">
            View my requests
          </button>
        </div>
      )}

      {view === "list" &&
        (mine.length === 0 ? (
          <div className="border-[1.5px] border-dashed border-line-strong rounded-xl p-8 text-center text-sm text-fg-muted">No requests yet.</div>
        ) : (
          <ul className="m-0 p-0 list-none flex flex-col gap-2">
            {mine.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(r.id);
                    setView("detail");
                  }}
                  className="w-full text-left p-3 rounded-xl border border-line hover:border-line-strong bg-surface cursor-pointer flex items-start justify-between gap-3"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-fg truncate">{r.subject}</span>
                    <span className="block text-xs text-fg-muted mt-0.5">
                      {r.integrationName} · {fmt(r.createdAt)}
                    </span>
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${STATUS_CHIP[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                </button>
              </li>
            ))}
          </ul>
        ))}

      {view === "detail" && selected && (
        <div className="flex flex-col gap-4">
          <button type="button" onClick={() => setView("list")} className="self-start inline-flex items-center gap-1 text-xs font-semibold text-fg-tertiary hover:text-fg cursor-pointer">
            <ChevronLeft className="w-3.5 h-3.5" /> My requests
          </button>
          <div className="flex items-start justify-between gap-3">
            <h3 className="m-0 text-base font-bold text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{selected.subject}</h3>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${STATUS_CHIP[selected.status]}`}>{STATUS_LABEL[selected.status]}</span>
          </div>
          <div className="text-xs text-fg-muted">{selected.integrationName} · {fmt(selected.createdAt)}</div>
          <p className="m-0 text-sm text-fg-secondary whitespace-pre-wrap">{selected.reason}</p>
          {selected.resources.length > 0 && (
            <ul className="m-0 pl-4 text-xs">
              {selected.resources.map((res, i) => (
                <li key={i}>
                  <a href={res.url} target="_blank" rel="noopener noreferrer" className="text-primary-fg-700-alt hover:underline break-all">{res.name}</a>
                </li>
              ))}
            </ul>
          )}
          <div className="rounded-xl border border-line bg-surface-subtle p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-fg-muted mb-1">Reply from MantraAssist</div>
            <p className="m-0 text-sm text-fg-secondary whitespace-pre-wrap">{selected.adminNote || "No reply yet. We'll email you when there's an update."}</p>
          </div>
        </div>
      )}
    </DrawerShell>
  );
}
