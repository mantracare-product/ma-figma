import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { abdm, updateClientRecord, type AbhaLink, type AbhaMethod, type AbhaProfile } from "../../../lib/abdm";
import {
  differences,
  possibleRecords,
  recordFieldsFrom,
  type Difference,
  type RecordLike,
} from "../../../lib/abdm/compare";
import AbdmNotice, { toProblem, type AbdmProblem } from "./AbdmNotice";

export interface AbhaResultContext {
  orgId: string;
  actor: string;
  records: RecordLike[];
  /** Set when working from a patient record; unset when registering a new patient. */
  patient?: RecordLike;
  onUseInForm?: (profile: AbhaProfile, method: AbhaMethod) => void;
  onLinked: (patientId: string) => void;
  onOpenRecord: (patientId: string) => void;
  onClose: () => void;
}

function Comparison({ rows }: { rows: Difference[] }) {
  if (!rows.length) return <p className="text-xs text-muted-foreground">No differences found.</p>;
  return (
    <div className="grid grid-cols-[auto_1fr_1fr] gap-x-3 gap-y-1 text-xs">
      <span />
      <span className="font-semibold text-foreground">From ABHA</span>
      <span className="font-semibold text-foreground">In our record</span>
      {rows.map((row) => (
        <div key={row.field} className="contents">
          <span className="text-muted-foreground">{row.label}</span>
          <span className="text-foreground break-words">{row.fromAbha}</span>
          <span className="text-foreground break-words">{row.inRecord}</span>
        </div>
      ))}
    </div>
  );
}

/** What happens after ABDM returns a profile: uniqueness, matching and linking. */
export default function AbhaResult({
  profile,
  method,
  context,
}: {
  profile: AbhaProfile;
  method: AbhaMethod;
  context: AbhaResultContext;
}) {
  const { orgId, actor, records, patient, onUseInForm, onLinked, onOpenRecord, onClose } = context;
  const [links, setLinks] = useState<AbhaLink[] | null>(null);
  const [copy, setCopy] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("");
  const [requested, setRequested] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [problem, setProblem] = useState<AbdmProblem | null>(null);

  useEffect(() => {
    abdm.listLinks(orgId).then(setLinks);
  }, [orgId]);

  const link = async (record: RecordLike) => {
    setProblem(null);
    const rows = differences(profile, record);
    const abha = recordFieldsFrom(profile);
    // Name, gender and date of birth follow ABHA; other values only if staff ticked them.
    const patch: Record<string, string> = { name: abha.name, gender: abha.gender, dateOfBirth: abha.dateOfBirth };
    if (copy.phone) patch.phone = `+91 ${profile.mobile}`;
    if (copy.address) {
      Object.assign(patch, { address: abha.address, district: abha.district, state: abha.state, pinCode: abha.pinCode });
    }
    const replaced = Object.fromEntries(
      rows.filter((r) => !r.editable || copy[r.field]).map((r) => [r.field, r.inRecord])
    );
    try {
      await abdm.linkAbha(orgId, record.id, profile, method, actor, replaced);
      updateClientRecord(record.id, patch);
      onLinked(record.id);
    } catch (error) {
      setProblem(toProblem(error));
    }
  };

  if (!links) return null;

  const owner = links.find((l) => l.abhaNumber === profile.abhaNumber);
  const box = "rounded-xl border border-border p-3 space-y-3";

  if (owner && owner.patientId !== patient?.id) {
    const record = records.find((r) => r.id === owner.patientId);
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm font-semibold text-destructive">
          This ABHA profile is already linked to HMIS Beneficiary ID {owner.patientId}
        </p>
        {record && (
          <div className={box}>
            <Comparison rows={differences(profile, record)} />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => onOpenRecord(owner.patientId)}>
            Open that record
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Continue without ABHA
          </Button>
        </div>
        {requested ? (
          <p className="text-xs text-muted-foreground">Unlink request recorded for an admin.</p>
        ) : (
          <div className="flex items-end gap-2">
            <Input aria-label="Ask an admin to unlink: reason" label="Ask an admin to unlink: reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button
              type="button"
              variant="outline"
              disabled={!reason.trim()}
              onClick={() =>
                abdm.requestUnlink(orgId, owner.patientId, reason, actor).then(
                  () => setRequested(true),
                  (error) => setProblem(toProblem(error))
                )
              }
            >
              Send
            </Button>
          </div>
        )}
        <AbdmNotice problem={problem} />
      </div>
    );
  }

  const editableChoices = (rows: Difference[]) =>
    rows
      .filter((r) => r.editable)
      .map((r) => (
        <label key={r.field} className="flex items-center gap-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={!!copy[r.field]}
            onChange={(e) => setCopy((c) => ({ ...c, [r.field]: e.target.checked }))}
          />
          Update our {r.label.toLowerCase()} from ABHA
        </label>
      ));

  if (patient) {
    const rows = differences(profile, patient);
    if (rejected) {
      return (
        <div className="space-y-3">
          <p className="text-sm text-foreground">Not linked. Search again, or register this person as a new patient.</p>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <p className="text-sm font-semibold text-foreground">
          {rows.length ? "Details differ. Same person?" : "Details match this record."}
        </p>
        {rows.length > 0 && (
          <div className={box}>
            <Comparison rows={rows} />
            <p className="text-xs text-muted-foreground">Name, gender and date of birth are taken from ABHA.</p>
            {editableChoices(rows)}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => link(patient)}>
            {rows.length ? "Yes, link" : "Link to this record"}
          </Button>
          {rows.length > 0 && (
            <Button type="button" variant="outline" onClick={() => setRejected(true)}>
              No, do not link
            </Button>
          )}
        </div>
        <AbdmNotice problem={problem} />
      </div>
    );
  }

  const linkedIds = new Set(links.map((l) => l.patientId));
  const candidates = possibleRecords(profile, records.filter((r) => !linkedIds.has(r.id))).slice(0, 3);
  return (
    <div className="space-y-3">
      {candidates.length > 0 && (
        <>
          <p className="text-sm font-semibold text-foreground">
            {candidates.length === 1 ? "1 possible existing record" : `${candidates.length} possible existing records`}
          </p>
          {candidates.map((record) => (
            <div key={record.id} className={box}>
              <p className="text-xs font-semibold text-foreground">
                {record.name} · {record.id}
              </p>
              <Comparison rows={differences(profile, record)} />
              {editableChoices(differences(profile, record))}
              <Button type="button" variant="outline" size="sm" onClick={() => link(record)}>
                Same person: link to this record
              </Button>
            </div>
          ))}
        </>
      )}
      <Button type="button" onClick={() => onUseInForm?.(profile, method)}>
        {candidates.length ? "New patient: use in registration" : "Use in registration"}
      </Button>
      <AbdmNotice problem={problem} />
    </div>
  );
}
