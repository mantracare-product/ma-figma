import { useState } from "react";
import { Button } from "../ui/Button";
import { abdm, type AbdmCounter, type AbhaProfile } from "../../../lib/abdm";
import { SAMPLE_PROFILES, profileMatching } from "../../../lib/abdm/sampleData";
import type { RecordLike } from "../../../lib/abdm/compare";
import AbdmNotice, { toProblem, type AbdmProblem } from "./AbdmNotice";

const select = "px-3 py-1.5 bg-input-background border border-input rounded-xl text-xs";

/** Development only: stands in for a patient scanning a counter QR. */
export default function ScanSimulator({
  orgId,
  location,
  counters,
  records,
}: {
  orgId: string;
  location: string;
  counters: AbdmCounter[];
  records: RecordLike[];
}) {
  const [who, setWho] = useState("asha");
  const [counter, setCounter] = useState("");
  const [problem, setProblem] = useState<AbdmProblem | null>(null);
  const counterCode = counter || counters[0]?.code || "OPD1";
  const existing = records.find((r) => (r.phone || "").replace(/\D/g, "").length >= 10);

  const scan = async () => {
    setProblem(null);
    const profile: AbhaProfile =
      who === "match" && existing ? profileMatching(existing) : SAMPLE_PROFILES[who === "ravi" ? 1 : 0];
    try {
      await abdm.receiveScan(orgId, {
        requestId: `sim-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        location,
        counterCode,
        profile,
      });
    } catch (error) {
      setProblem(toProblem(error));
    }
  };

  return (
    <div className="border border-dashed border-border rounded-xl p-3 space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">Development only: simulate a patient scanning the QR</p>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Patient who scans" className={select} value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="asha">{SAMPLE_PROFILES[0].name}</option>
          <option value="ravi">{SAMPLE_PROFILES[1].name}</option>
          {existing && <option value="match">Looks like {existing.name} (our record)</option>}
        </select>
        <select aria-label="Counter scanned" className={select} value={counterCode} onChange={(e) => setCounter(e.target.value)}>
          {(counters.length ? counters.map((c) => c.code) : ["OPD1"]).map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
        <Button variant="outline" size="sm" onClick={scan}>
          Simulate scan
        </Button>
      </div>
      <AbdmNotice problem={problem} />
    </div>
  );
}
