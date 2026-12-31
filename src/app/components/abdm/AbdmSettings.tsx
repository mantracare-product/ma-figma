import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Switch } from "../ui/switch";
import { useOrganization } from "../../context/OrganizationContext";
import { useAuth } from "../../context/AuthContext";
import { useAbdm } from "../../../lib/abdm/useAbdm";
import { abdm, type AbdmCounter, type AbdmFacility } from "../../../lib/abdm";
import AbdmNotice, { toProblem, type AbdmProblem } from "./AbdmNotice";

const card = "bg-surface border border-line rounded-2xl p-5 space-y-3";

export default function AbdmSettings() {
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();
  const { orgId, settings, loading, allowed, on } = useAbdm();
  const locations = activeOrganization.locations?.length
    ? activeOrganization.locations
    : [activeOrganization.location || "Main clinic"];

  const [facilities, setFacilities] = useState<AbdmFacility[]>([]);
  const [counters, setCounters] = useState<AbdmCounter[]>([]);
  const [hipDrafts, setHipDrafts] = useState<Record<string, string>>({});
  const [counterDraft, setCounterDraft] = useState({ code: "", name: "", location: "" });
  const [qr, setQr] = useState<{ key: string; url: string } | null>(null);
  const [problem, setProblem] = useState<AbdmProblem | null>(null);

  const load = useCallback(async () => {
    setFacilities(await abdm.listFacilities(orgId));
    setCounters(await abdm.listCounters(orgId));
  }, [orgId]);

  useEffect(() => {
    load();
    setHipDrafts({});
    setQr(null);
    setProblem(null);
    return abdm.subscribe(load);
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(toProblem(error));
    }
  };

  if (loading) return null;
  if (!allowed) return <Navigate to="/settings/organization" replace />;

  const hipFor = (location: string) => facilities.find((f) => f.location === location)?.hipId ?? "";

  const showQr = (counter: AbdmCounter) =>
    run(async () => {
      // A placeholder that ABHA apps cannot act on. The real counter QR needs a registered facility.
      const text = `MOCK ABDM QR - not scannable - facility ${hipFor(counter.location) || "unregistered"} counter ${counter.code}`;
      setQr({ key: `${counter.location}/${counter.code}`, url: await QRCode.toDataURL(text, { width: 220 }) });
    });

  const printQr = (counter: AbdmCounter) => {
    const win = window.open("", "_blank", "width=420,height=520");
    if (!win || !qr) return;
    const title = win.document.createElement("h2");
    title.textContent = `${counter.name} (${counter.code}) - placeholder QR`;
    const image = win.document.createElement("img");
    image.onload = () => win.print();
    image.src = qr.url;
    win.document.body.append(title, image);
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <div className={card}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-foreground">ABDM (India)</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Status: {on ? "Mock connection (prototype)" : "Not connected"} · Environment: Sandbox
            </p>
          </div>
          <Switch
            aria-label="Switch ABDM on"
            checked={!!settings?.enabled}
            onCheckedChange={(v) => run(() => abdm.setEnabled(orgId, v, user?.name ?? "Staff"))}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Prototype: nothing is sent to ABDM. ABHA stays optional for every patient.
        </p>
      </div>

      <AbdmNotice problem={problem} />

      {on && (
        <>
          <div className={card}>
            <h3 className="text-sm font-bold text-foreground">Facilities</h3>
            {locations.map((location) => (
              <div key={location} className="flex flex-wrap items-end gap-3">
                <div className="w-full sm:w-64">
                  <Input
                    aria-label={`${location}: HFR facility ID`}
                    label={`${location}: HFR facility ID`}
                    value={hipDrafts[location] ?? hipFor(location)}
                    onChange={(e) => setHipDrafts((d) => ({ ...d, [location]: e.target.value }))}
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() =>
                    run(async () => {
                      await abdm.saveFacility(orgId, location, hipDrafts[location] ?? hipFor(location));
                      toast.success("Facility saved");
                    })
                  }
                >
                  Save
                </Button>
                <span className="text-xs text-muted-foreground pb-2">{hipFor(location) ? "Registered (mock)" : "Not registered"}</span>
              </div>
            ))}
          </div>

          <div className={card}>
            <h3 className="text-sm font-bold text-foreground">Counters</h3>
            {counters.length === 0 && <p className="text-xs text-muted-foreground">No counters yet.</p>}
            {counters.map((counter) => {
              const key = `${counter.location}/${counter.code}`;
              return (
                <div key={key} className="border border-line-subtle rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-foreground">{counter.code}</span>
                    <span className="text-xs text-muted-foreground flex-1">
                      {counter.name} · {counter.location}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => showQr(counter)}>
                      Show QR
                    </Button>
                    <Button variant="outline" size="sm" disabled={qr?.key !== key} onClick={() => printQr(counter)}>
                      Print
                    </Button>
                  </div>
                  {qr?.key === key && (
                    <div>
                      <img src={qr.url} alt={`Placeholder QR for counter ${counter.code}`} width={220} height={220} />
                      <p className="text-xs text-muted-foreground">Placeholder QR. It cannot be used with an ABHA app.</p>
                    </div>
                  )}
                </div>
              );
            })}
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await abdm.addCounter(orgId, { ...counterDraft, location: counterDraft.location || locations[0] });
                  setCounterDraft({ code: "", name: "", location: "" });
                });
              }}
            >
              <div className="w-32">
                <Input aria-label="Counter ID" label="Counter ID" value={counterDraft.code} onChange={(e) => setCounterDraft((d) => ({ ...d, code: e.target.value }))} />
              </div>
              <div className="w-44">
                <Input aria-label="Name" label="Name" value={counterDraft.name} onChange={(e) => setCounterDraft((d) => ({ ...d, name: e.target.value }))} />
              </div>
              <label className="text-sm font-medium text-foreground">
                <span className="block mb-2">Location</span>
                <select
                  className="px-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                  value={counterDraft.location || locations[0]}
                  onChange={(e) => setCounterDraft((d) => ({ ...d, location: e.target.value }))}
                >
                  {locations.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              <Button type="submit" variant="outline">
                Add counter
              </Button>
            </form>
          </div>

          <Button
            variant="outline"
            onClick={() => run(async () => toast.success((await abdm.checkConnection(orgId)).message))}
          >
            Check connection
          </Button>
        </>
      )}
    </div>
  );
}
