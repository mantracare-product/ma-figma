import { useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Check, ExternalLink, Send, Upload, Users } from "lucide-react";
import { claimMoney, type Claim, type DocKind } from "../../../lib/claimsStore";
import { STORAGE_NOTE } from "../../../lib/claimDocs";
import type { Stage } from "../../../lib/useProcessStore";
import {
  claimReadiness,
  clinicMessage,
  openRequests,
  raiseClaim,
  respondToRequest,
  teamAdvance,
  teamAsk,
} from "../../../lib/claimRaise";
import { isLinked, onLinkChange, openClaimsTeamApp } from "../../../lib/mantraBridge";
import { useSyncExternalStore } from "react";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const DEMO_ASKS = [
  { title: "Need the insurance card (front and back)", detail: "Please upload a clear photo.", docKind: "card" as const },
  { title: "Need the discharge summary", detail: "Signed by the treating doctor.", docKind: "discharge" as const },
  { title: "Diagnosis code missing on the bill", detail: "Please confirm the primary diagnosis." },
];

/** Where the claim is, in one sentence a clinic person would say. */
function headline(c: Claim, open: number): { title: string; sub: string; tone: string } {
  if (open > 0) return { title: "Mantra needs your input", sub: "", tone: "amber" };
  if (c.status === "Paid") return { title: "Paid", sub: `${claimMoney(c, c.amountPaid || c.totalCharge)} received`, tone: "emerald" };
  if (c.status === "Rejected" || c.status === "Denied") return { title: "Rejected", sub: "Mantra is reviewing an appeal", tone: "red" };
  if (c.status === "Submitted") return { title: "With the insurer", sub: "", tone: "blue" };
  if (c.status === "Under Review") return { title: "Insurer reviewing", sub: "", tone: "blue" };
  if (c.status === "Accepted") return { title: "Cover verified", sub: "", tone: "violet" };
  return { title: "With Mantra", sub: "Nothing needed from you", tone: "violet" };
}

const TONES: Record<string, string> = {
  amber: "border-warning-200 bg-warning-50 text-warning-fg-900",
  emerald: "border-success-200 bg-success-50 text-success-fg-900",
  red: "border-danger-200 bg-danger-50 text-danger-fg-900",
  blue: "border-primary-200 bg-primary-50 text-primary-fg-900",
  violet: "border-accent-violet-200 bg-accent-violet-50 text-accent-violet-fg-900",
};

/** Claims-team handoff panel shown at the top of the claim drawer's Overview tab. */
export default function ClaimTeamPanel({ claim, stages }: { claim: Claim; stages: Stage[] }) {
  const [msg, setMsg] = useState("");
  const [showDemo, setShowDemo] = useState(false);
  const [tab, setTab] = useState<"messages" | "timeline">("timeline");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<string | null>(null);
  const linked = useSyncExternalStore(onLinkChange, isLinked);

  const raised = !!claim.raisedAt;
  const open = openRequests(claim);
  const readiness = claimReadiness(claim);
  const closed = ["Paid", "Rejected"].includes(claim.status);

  if (!raised) {
    if (closed || claim.status === "Submitted" || claim.status === "Under Review") return null;
    return (
      <div className="rounded-2xl border border-line bg-surface p-5" data-testid="raise-panel">
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Users className="h-4 w-4 text-brand-fg" /> Not raised yet
            </p>
            <p className="mt-0.5 text-xs text-fg-muted">{readiness.done}/{readiness.total} details</p>
          </div>
          <button
            type="button"
            onClick={() => {
              raiseClaim(claim);
              toast.success("Claim raised to the claims team");
            }}
            className="h-10 shrink-0 rounded-lg bg-brand px-4 text-sm font-semibold text-fg-on-emphasis hover:bg-primary-800-alt3 cursor-pointer"
          >
            Raise to Mantra
          </button>
        </div>
      </div>
    );
  }

  const h = headline(claim, open.length);

  return (
    <div className="space-y-4" data-testid="team-panel">
      {/* Where it stands */}
      <div className={"flex items-center justify-between gap-4 rounded-2xl border p-5 " + TONES[h.tone]}>
        <div>
          <p className="text-base font-semibold">{h.title}</p>
          {h.sub && <p className="mt-0.5 text-sm opacity-80">{h.sub}</p>}
          <p className="mt-2 text-xs opacity-70">
            {claimMoney(claim, claim.totalCharge)} · {claim.payer?.name} · raised {fmt(claim.raisedAt!)}
          </p>
        </div>
        <button
          type="button"
          onClick={openClaimsTeamApp}
          title={linked ? "Linked: updates flow both ways" : "Opens the claims team's app (RCM.MA) in a new tab"}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-current/20 bg-surface/70 px-3 text-xs font-semibold hover:bg-surface cursor-pointer"
        >
          <span className={"h-1.5 w-1.5 rounded-full " + (linked ? "bg-success-500" : "bg-surface-stronger")} />
          {linked ? "Claims team view" : "Open claims team view"}
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Needs you */}
      {open.map((r) => (
        <div key={r.id} className="flex items-start justify-between gap-4 rounded-xl border border-warning-200 bg-surface p-4">
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning-fg-500" />
            <div>
              <p className="text-sm font-semibold text-fg">{r.title}</p>
              <p className="mt-0.5 text-sm text-fg-muted">{r.detail}</p>
              <button
                type="button"
                className="mt-2 text-xs text-fg-subtle underline hover:text-fg-tertiary cursor-pointer"
                onClick={() => respondToRequest(claim.id, r.id, undefined, "Done")}
              >
                Mark done
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setUploadFor(r.id);
              fileRef.current?.click();
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-emphasis px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-emphasis-soft cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" /> Upload
          </button>
        </div>
      ))}
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          const reqId = uploadFor;
          e.target.value = "";
          setUploadFor(null);
          if (!f || !reqId) return;
          const r = await respondToRequest(claim.id, reqId, f);
          if (!r.stored) toast.warning("Storage full in this demo, file name only");
          else if (r.document && !r.document.dataUrl) toast.success(`Sent ${f.name} to the claims team (${STORAGE_NOTE})`);
          else toast.success(`Sent ${f.name} to the claims team`);
        }}
      />

      {/* Conversation and history */}
      <div className="rounded-2xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line-subtle px-5">
          <div className="flex gap-6" role="tablist">
            {(["timeline", "messages"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={"-mb-px border-b-2 py-3 text-sm capitalize cursor-pointer " + (tab === t ? "border-brand font-semibold text-fg" : "border-transparent text-fg-muted hover:text-fg-soft")}
              >
                {t}
                {t === "messages" && (claim.claimMessages || []).length > 0 && <span className="ml-1.5 text-xs text-fg-subtle">{(claim.claimMessages || []).length}</span>}
              </button>
            ))}
          </div>
          {readiness.done < readiness.total && <span className="text-xs text-fg-subtle">{readiness.done}/{readiness.total} details complete</span>}
        </div>

        {tab === "timeline" ? (
          <ol className="max-h-72 space-y-3 overflow-y-auto px-5 py-4">
            {(claim.claimActivity || []).map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-fg-faint" />
                <div>
                  <p className="text-fg-soft">{a.text}</p>
                  <p className="text-xs text-fg-subtle">{fmt(a.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="px-5 py-4">
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {(claim.claimMessages || []).length === 0 && <p className="text-sm text-fg-subtle">No messages yet.</p>}
              {(claim.claimMessages || []).map((m) => (
                <div key={m.id} className={"max-w-[85%] rounded-xl px-3 py-2 text-sm " + (m.from === "team" ? "bg-accent-violet-50 text-accent-violet-fg-950" : "ml-auto bg-surface-muted text-fg-soft")}>
                  <p className="mb-0.5 text-[11px] font-semibold opacity-60">{m.from === "team" ? "Claims team" : "You"} · {fmt(m.at)}</p>
                  {m.text}
                </div>
              ))}
            </div>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!msg.trim()) return;
                clinicMessage(claim.id, msg.trim());
                setMsg("");
              }}
            >
              <input
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                placeholder="Message the claims team"
                className="h-10 flex-1 rounded-lg border border-line px-3 text-sm outline-none focus:border-brand"
              />
              <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emphasis px-4 text-sm font-medium text-fg-on-emphasis cursor-pointer">
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Demo controls (only needed when the claims team app is not linked) */}
      <div>
        <button type="button" onClick={() => setShowDemo((v) => !v)} className="text-xs font-medium text-fg-subtle hover:text-fg-secondary cursor-pointer">
          {showDemo ? "Hide" : "Show"} demo controls {linked ? "" : "(stand in for the claims team app)"}
        </button>
        {showDemo && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEMO_ASKS.map((a) => (
              <button key={a.title} type="button" onClick={() => teamAsk(claim.id, a.title, a.detail, (a as { docKind?: DocKind }).docKind)} className="rounded-md border border-line px-2.5 py-1 text-xs hover:bg-surface-subtle cursor-pointer">
                Team asks: {a.title.split(" (")[0]}
              </button>
            ))}
            {(["submitted", "review", "paid", "rejected"] as const).map((s) => (
              <button key={s} type="button" onClick={() => teamAdvance(claim.id, s, stages)} className="rounded-md border border-line px-2.5 py-1 text-xs hover:bg-surface-subtle cursor-pointer">
                {{ submitted: "Team submits", review: "Insurer reviewing", paid: "Insurer pays", rejected: "Insurer rejects" }[s]}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
