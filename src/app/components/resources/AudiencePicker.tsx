import React, { useMemo, useState } from "react";
import { getStoredClients } from "../../../lib/clientsStore";
import { AUDIENCE_LABEL, type ResourceAudience, type ResourceAudienceMode } from "../../../lib/resourcesStore";

const TEAM_ROLES = ["Admin", "Manager", "Agent", "Reception"];

/** "Visible to": Team members | Clients | Both, with optional narrowing (roles, contact categories, specific contacts). */
export default function AudiencePicker({ value, onChange }: { value: ResourceAudience; onChange: (a: ResourceAudience) => void }) {
  const clients = useMemo(() => getStoredClients(), []);
  const categories = useMemo(() => Array.from(new Set(clients.map((c: any) => c.contactType || c.contact_type).filter(Boolean))) as string[], [clients]);
  const [q, setQ] = useState("");
  const showTeam = value.mode === "team" || value.mode === "both";
  const showClients = value.mode === "clients" || value.mode === "both";
  const toggle = (list: string[] | undefined, v: string) => (list || []).includes(v) ? (list || []).filter((x) => x !== v) : [...(list || []), v];
  const matches = q.trim() ? clients.filter((c: any) => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];

  return (
    <fieldset className="border border-line rounded-lg bg-surface p-4 space-y-3 m-0">
      <legend className="px-1 text-[13px] font-medium text-fg-secondary">Visible to</legend>
      <div role="radiogroup" aria-label="Visible to" className="flex flex-wrap gap-2">
        {(["team", "clients", "both"] as ResourceAudienceMode[]).map((m) => (
          <label key={m} className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${value.mode === m ? "border-brand bg-primary-50 text-brand-fg" : "border-line text-fg-secondary"}`}>
            <input type="radio" name="res-audience" className="sr-only" checked={value.mode === m} onChange={() => onChange({ ...value, mode: m })} />
            {AUDIENCE_LABEL[m]}
          </label>
        ))}
      </div>

      {showTeam && (
        <div>
          <p className="m-0 mb-1 text-[11px] font-semibold text-fg-muted">Limit to roles (optional)</p>
          <div className="flex flex-wrap gap-3">
            {TEAM_ROLES.map((r) => (
              <label key={r} className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={(value.teamRoles || []).includes(r)} onChange={() => onChange({ ...value, teamRoles: toggle(value.teamRoles, r) })} />{r}</label>
            ))}
          </div>
        </div>
      )}

      {showClients && (
        <div className="space-y-2">
          {categories.length > 0 && (
            <div>
              <p className="m-0 mb-1 text-[11px] font-semibold text-fg-muted">Limit to contact categories (optional)</p>
              <div className="flex flex-wrap gap-3">
                {categories.map((c) => (
                  <label key={c} className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={(value.clientCategories || []).includes(c)} onChange={() => onChange({ ...value, clientCategories: toggle(value.clientCategories, c) })} />{c}</label>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="m-0 mb-1 text-[11px] font-semibold text-fg-muted">Limit to specific contacts (optional)</p>
            <div className="flex flex-wrap gap-1.5 mb-1.5">
              {(value.clientIds || []).map((id) => {
                const c: any = clients.find((x: any) => x.id === id);
                return <button key={id} type="button" onClick={() => onChange({ ...value, clientIds: toggle(value.clientIds, id) })} className="px-2 py-1 rounded-md bg-surface-muted text-[11px] cursor-pointer" aria-label={`Remove ${c?.name || id}`}>{c?.name || id} ×</button>;
              })}
            </div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts" aria-label="Search contacts" className="w-full h-8 px-2.5 rounded-md border border-line bg-surface text-xs" />
            {matches.length > 0 && (
              <ul className="m-0 mt-1 p-1 list-none border border-line rounded-md bg-surface">
                {matches.map((c: any) => (
                  <li key={c.id}><button type="button" onClick={() => { onChange({ ...value, clientIds: Array.from(new Set([...(value.clientIds || []), c.id])) }); setQ(""); }} className="w-full text-left px-2 py-1.5 text-xs rounded hover:bg-surface-subtle cursor-pointer">{c.name}</button></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </fieldset>
  );
}
