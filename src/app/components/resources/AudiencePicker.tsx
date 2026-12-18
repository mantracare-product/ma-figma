import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Checkbox } from "../ui/checkbox";
import { getStoredClients } from "../../../lib/clientsStore";
import type { ResourceAudience, ResourceAudienceMode } from "../../../lib/resourcesStore";

const TEAM_ROLES = ["Admin", "Manager", "Agent", "Reception"];
const CHIPS: Array<{ mode: ResourceAudienceMode; label: string }> = [
  { mode: "team", label: "For Team" },
  { mode: "clients", label: "For Contacts" },
  { mode: "both", label: "Both" },
];

function CheckRow({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer">
      <Checkbox checked={checked} onCheckedChange={onChange} aria-label={label} />
      {label}
    </label>
  );
}

/**
 * Audience: For Team | For Contacts | Both as capsule chips. Narrowing (roles, contact categories, specific contacts)
 * lives in a collapsible row that only appears when it applies.
 */
export default function AudiencePicker({ value, onChange }: { value: ResourceAudience; onChange: (a: ResourceAudience) => void }) {
  const clients = useMemo(() => getStoredClients(), []);
  const categories = useMemo(() => Array.from(new Set(clients.map((c: any) => c.contactType || c.contact_type).filter(Boolean))) as string[], [clients]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const showTeam = value.mode === "team" || value.mode === "both";
  const showClients = value.mode === "clients" || value.mode === "both";
  const toggle = (list: string[] | undefined, v: string) => ((list || []).includes(v) ? (list || []).filter((x) => x !== v) : [...(list || []), v]);
  const matches = q.trim() ? clients.filter((c: any) => c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  const limitCount = (showTeam ? value.teamRoles?.length || 0 : 0) + (showClients ? (value.clientCategories?.length || 0) + (value.clientIds?.length || 0) : 0);

  return (
    <div className="border border-line rounded-lg bg-surface" data-testid="audience-picker">
      <div className="p-4 space-y-2.5">
        <span className="text-sm font-bold text-fg">Audience</span>
        <div role="radiogroup" aria-label="Audience" className="flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button
              key={c.mode}
              type="button"
              role="radio"
              aria-checked={value.mode === c.mode}
              onClick={() => onChange({ ...value, mode: c.mode })}
              className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center transition-colors cursor-pointer ${
                value.mode === c.mode ? "border-primary-200 bg-primary-50/70 text-brand-fg" : "border-line bg-surface hover:bg-surface-subtle text-fg-tertiary"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-line-subtle">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer hover:bg-surface-subtle/80 rounded-b-lg">
          <span className="text-xs font-semibold text-fg-secondary">Limit who can see it (optional)</span>
          <span className="inline-flex items-center gap-2 text-xs text-fg-muted">
            {limitCount > 0 ? `${limitCount} selected` : "Everyone in the audience"}
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </span>
        </button>
        {open && (
          <div className="px-4 pb-4 space-y-3">
            {showTeam && (
              <div>
                <p className="m-0 mb-1.5 text-[11px] font-semibold text-fg-muted">Team roles</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {TEAM_ROLES.map((r) => <CheckRow key={r} label={r} checked={(value.teamRoles || []).includes(r)} onChange={() => onChange({ ...value, teamRoles: toggle(value.teamRoles, r) })} />)}
                </div>
              </div>
            )}
            {showClients && categories.length > 0 && (
              <div>
                <p className="m-0 mb-1.5 text-[11px] font-semibold text-fg-muted">Contact categories</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {categories.map((c) => <CheckRow key={c} label={c} checked={(value.clientCategories || []).includes(c)} onChange={() => onChange({ ...value, clientCategories: toggle(value.clientCategories, c) })} />)}
                </div>
              </div>
            )}
            {showClients && (
              <div>
                <p className="m-0 mb-1.5 text-[11px] font-semibold text-fg-muted">Specific contacts</p>
                <div className="flex flex-wrap gap-1.5 mb-1.5">
                  {(value.clientIds || []).map((id) => {
                    const c: any = clients.find((x: any) => x.id === id);
                    return (
                      <button key={id} type="button" onClick={() => onChange({ ...value, clientIds: toggle(value.clientIds, id) })} className="h-7 px-2.5 rounded-lg border border-primary-200 bg-primary-50/70 text-brand-fg text-[11px] font-medium cursor-pointer" aria-label={`Remove ${c?.name || id}`}>
                        {c?.name || id} ×
                      </button>
                    );
                  })}
                </div>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts" aria-label="Search contacts" className="w-full h-9 px-3 rounded-xl border border-line bg-surface text-xs outline-none focus:border-brand" />
                {matches.length > 0 && (
                  <ul className="m-0 mt-1 p-1 list-none border border-line rounded-xl bg-surface shadow-lg">
                    {matches.map((c: any) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => { onChange({ ...value, clientIds: Array.from(new Set([...(value.clientIds || []), c.id])) }); setQ(""); }} className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-surface-subtle cursor-pointer">
                          {c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {!showTeam && !showClients && null}
          </div>
        )}
      </div>
    </div>
  );
}
