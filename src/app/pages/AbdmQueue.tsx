import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { Button } from "../components/ui/Button";
import PageHeader from "../components/layout/PageHeader";
import { useOrganization } from "../context/OrganizationContext";
import { useAuth } from "../context/AuthContext";
import { useClients } from "../../lib/clientsStore";
import { useAbdm } from "../../lib/abdm/useAbdm";
import { abdm, GENDER_LABEL, type AbdmCounter, type QueueToken } from "../../lib/abdm";
import { differences } from "../../lib/abdm/compare";
import ScanSimulator from "../components/abdm/ScanSimulator";
import AbdmNotice, { toProblem, type AbdmProblem } from "../components/abdm/AbdmNotice";

const select = "px-3 py-1.5 bg-input-background border border-input rounded-xl text-xs";
const STATUS = { waiting: "Waiting", called: "Called", done: "Done", expired: "Expired" } as const;

export default function AbdmQueue() {
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();
  const { clients } = useClients();
  const { orgId, loading, on } = useAbdm();
  const locations = activeOrganization.locations?.length
    ? activeOrganization.locations
    : [activeOrganization.location || "Main clinic"];

  const [chosenLocation, setLocation] = useState("");
  const location = locations.includes(chosenLocation) ? chosenLocation : locations[0];
  const [counter, setCounter] = useState("all");
  const [tokens, setTokens] = useState<QueueToken[]>([]);
  const [counters, setCounters] = useState<AbdmCounter[]>([]);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [problem, setProblem] = useState<AbdmProblem | null>(null);

  const load = useCallback(async () => {
    setTokens(await abdm.listQueue(orgId));
    setCounters(await abdm.listCounters(orgId));
  }, [orgId]);

  useEffect(() => {
    if (!on) return;
    load();
    setReviewing(null);
    window.addEventListener("storage", load);
    const unsubscribe = abdm.subscribe(load);
    return () => {
      window.removeEventListener("storage", load);
      unsubscribe();
    };
  }, [on, load]);

  if (loading) return null;
  if (!on) return <Navigate to="/" replace />;

  const here = counters.filter((c) => c.location === location);
  const rows = tokens.filter((t) => t.location === location && (counter === "all" || t.counterCode === counter));
  const review = rows.find((t) => t.id === reviewing && t.match === "check");

  const resolve = async (tokenId: string, patientId: string | null) => {
    setProblem(null);
    try {
      await abdm.resolveMatch(orgId, tokenId, patientId, user?.name ?? "Staff");
      setReviewing(null);
    } catch (error) {
      setProblem(toProblem(error));
    }
  };

  const matchLabel = (t: QueueToken) =>
    t.match === "new" ? "New" : t.match === "existing" ? `Existing ${t.patientId}` : `Check: ${t.possiblePatientIds.length} possible`;

  return (
    <div className="p-6 max-sm:p-4 space-y-4">
      <PageHeader title="Queue" subtitle="Patients who scanned a counter QR today" />

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2">
          Location
          <select className={select} value={location} onChange={(e) => setLocation(e.target.value)}>
            {locations.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Counter
          <select className={select} value={counter} onChange={(e) => setCounter(e.target.value)}>
            <option value="all">All</option>
            {Array.from(new Set([...here.map((c) => c.code), ...tokens.filter((t) => t.location === location).map((t) => t.counterCode)])).map(
              (code) => (
                <option key={code}>{code}</option>
              )
            )}
          </select>
        </label>
        <span className="text-muted-foreground">Today</span>
      </div>

      {import.meta.env.DEV && <ScanSimulator orgId={orgId} location={location} counters={here} records={clients} />}

      <div className="bg-surface border border-line rounded-2xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-muted-foreground border-b border-line">
            <tr>
              {["Token", "Counter", "Name", "ABHA address", "Match", "Status", "Action"].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                  No one in the queue yet.
                </td>
              </tr>
            )}
            {rows.map((t) => (
              <tr key={t.id} className="border-b border-line-subtle last:border-0">
                <td className="px-3 py-2 font-bold tabular-nums">{t.number}</td>
                <td className="px-3 py-2">{t.counterCode}</td>
                <td className="px-3 py-2">
                  {t.patientId ? (
                    <Link className="text-link hover:underline" to={`/clients/${t.patientId}`}>
                      {t.profile.name}
                    </Link>
                  ) : (
                    t.profile.name
                  )}
                </td>
                <td className="px-3 py-2">{t.profile.abhaAddress}</td>
                <td className="px-3 py-2">{matchLabel(t)}</td>
                <td className="px-3 py-2">
                  {STATUS[t.status]}
                  {!t.sentToPatientApp && <span className="block text-destructive">Not sent to patient app</span>}
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    {t.match === "check" && (
                      <Button size="sm" onClick={() => setReviewing(t.id)}>
                        Review
                      </Button>
                    )}
                    <Button variant="outline" size="sm" disabled={t.status !== "waiting"} onClick={() => abdm.setTokenStatus(orgId, t.id, "called")}>
                      Call
                    </Button>
                    <Button variant="outline" size="sm" disabled={t.status === "done" || t.status === "expired"} onClick={() => abdm.setTokenStatus(orgId, t.id, "done")}>
                      Done
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {review && (
        <section className="bg-surface border border-line rounded-2xl p-4 space-y-3" aria-label="Match review">
          <h2 className="text-sm font-bold text-foreground">Token {review.number}: is this the same person?</h2>
          {review.possiblePatientIds.map((id) => {
            const record = clients.find((c) => c.id === id);
            if (!record) return null;
            const differing = differences(review.profile, record);
            return (
              <div key={id} className="border border-line-subtle rounded-xl p-3 space-y-2">
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">From ABHA</p>
                    <p>{review.profile.name}</p>
                    <p>
                      {GENDER_LABEL[review.profile.gender]} · {review.profile.dateOfBirth}
                    </p>
                    <p>{review.profile.mobile}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">In our record ({record.id})</p>
                    <p>{record.name}</p>
                    <p>
                      {record.gender || "Gender not recorded"} · {record.dateOfBirth || "DOB not recorded"}
                    </p>
                    <p>{record.phone}</p>
                  </div>
                </div>
                {differing.length > 0 && (
                  <p className="text-xs text-muted-foreground">Differs: {differing.map((d) => d.label.toLowerCase()).join(", ")}</p>
                )}
                <Button size="sm" onClick={() => resolve(review.id, id)}>
                  Same person
                </Button>
              </div>
            );
          })}
          <Button variant="outline" size="sm" onClick={() => resolve(review.id, null)}>
            New patient
          </Button>
          <AbdmNotice problem={problem} />
        </section>
      )}
    </div>
  );
}
