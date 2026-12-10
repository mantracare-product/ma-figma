import { useEffect, useState } from "react";
import { X, Coins } from "lucide-react";
import {
  CREDIT_ACTIONS,
  CREDITS_CHANGED_EVENT,
  addCredits,
  getCreditLog,
  getCredits,
  isActionEnabled,
  setActionEnabled,
} from "../../../lib/claimCredits";
import { getStoredClaims } from "../../../lib/claimsStore";
import { useClaimAccess } from "../../../lib/claimAccess";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Credits for self-managed claims: balance, top up, which paid steps are on, and what was spent. */
export default function ClaimCreditsDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [, tick] = useState(0);
  const access = useClaimAccess();
  useEffect(() => {
    const sync = () => tick((n) => n + 1);
    window.addEventListener(CREDITS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CREDITS_CHANGED_EVENT, sync);
  }, []);
  if (!isOpen) return null;

  const log = getCreditLog();
  const claims = getStoredClaims();
  const numberOf = (id: string) => claims.find((c) => c.id === id)?.claimNumber || id;
  const spent = log.reduce((n, l) => n + l.cost, 0);

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-slate-900/40" onClick={onClose} data-testid="credits-drawer">
      <div className="flex h-full w-[460px] max-w-full flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <p className="text-base font-semibold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>Credits</p>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-5 py-4">
            <div>
              <p className="flex items-center gap-1.5 text-3xl font-semibold text-amber-900"><Coins className="h-6 w-6" /> {getCredits()}</p>
              <p className="mt-1 text-xs text-amber-800/80">{spent} used so far</p>
            </div>
            {access.canManageCredits && (
              <div className="flex gap-2">
                {[100, 500].map((n) => (
                  <button key={n} type="button" onClick={() => addCredits(n)} className="h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer">+ {n}</button>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Paid steps</p>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              {CREDIT_ACTIONS.map((a) => {
                const on = isActionEnabled(a.id);
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{a.label}</p>
                      <p className="text-xs text-slate-500">{a.cost} credits</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${a.label} ${on ? "on" : "off"}`}
                      disabled={!access.canManageCredits}
                      onClick={() => setActionEnabled(a.id, !on)}
                      data-testid={`switch-${a.id}`}
                      className={"relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 " + (on ? "bg-emerald-500" : "bg-slate-300") + (access.canManageCredits ? " cursor-pointer" : " cursor-not-allowed")}
                    >
                      <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all " + (on ? "left-[22px]" : "left-0.5")} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">History</p>
            {log.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">Nothing used yet</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                {log.slice(0, 30).map((l) => (
                  <li key={l.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <div>
                      <p className="text-slate-900">{CREDIT_ACTIONS.find((a) => a.id === l.action)?.label}</p>
                      <p className="text-xs text-slate-400">{numberOf(l.claimId)} · {when(l.at)}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-600">-{l.cost}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs text-slate-400">Mantra managed claims don't use credits. They're billed through your plan.</p>
        </div>
      </div>
    </div>
  );
}
