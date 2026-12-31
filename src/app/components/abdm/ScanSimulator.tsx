import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
    FlaskConical,
  Phone,
  Play,
  RotateCcw,
  Send,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Badge } from "../ui/badge";
import type { AbdmCounter, AbdmWorkflowRule, AbhaProfile } from "../../../lib/abdm/types";
import {
  processPatientShare,
  resolveShareMatch,
  type ShareEventInput,
  type ShareInputState,
} from "../../../lib/abdm/shareProcessor";

interface SimCaseDef {
  id: string;
  num: number;
  title: string;
  shortTag: string;
  badgeVariant: "outline" | "destructive" | "secondary" | "default";
  badgeClassName?: string;
  startingSummary: string[];
  patientPhoneView: string;
  receptionView: string;
  buildState: (counter: AbdmCounter) => ShareInputState;
  buildEvent: (counter: AbdmCounter) => ShareEventInput;
  /** Optional interactive resolution preview for Case 3 (Unsure match). */
  supportsResolutionPreview?: boolean;
}

const ASHA_PROFILE: AbhaProfile = {
  abhaNumber: "91-4400-1122-3344",
  abhaAddress: "asha.verma@abdm",
  name: "Asha Verma",
  gender: "F",
  dateOfBirth: "1992-04-18",
  mobile: "9876501122",
  address: "14, Lajpat Nagar",
  district: "New Delhi",
  state: "Delhi",
  pinCode: "110024",
};

const RAVI_PROFILE: AbhaProfile = {
  abhaNumber: "91-7788-9900-1122",
  abhaAddress: "ravi.sharma@abdm",
  name: "Ravi Sharma",
  gender: "M",
  dateOfBirth: "1986-11-05",
  mobile: "9811223344",
  address: "22, Indiranagar",
  district: "Bengaluru",
  state: "Karnataka",
  pinCode: "560038",
};

const SIM_CASES: SimCaseDef[] = [
  {
    id: "new_patient",
    num: 1,
    title: "New patient",
    shortTag: "No match",
    badgeVariant: "default",
    startingSummary: [
      "No matching patient record in this organization.",
      "No ABHA link for 91-4400-1122-3344 or asha.verma@abdm.",
      "Queue for this counter today: empty.",
    ],
    patientPhoneView:
      "Scans counter QR in ABHA app -> sees facility display name -> taps 'Share my details' -> receives token #1.",
    receptionView:
      "Token #1 appears immediately in Waiting queue as 'New patient'. Zero clicks required.",
    buildState: () => ({
      orgId: "org-sim",
      patients: [],
      links: [],
      queue: [],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-1",
      location: c.location,
      counterCode: c.code,
      profile: ASHA_PROFILE,
    }),
  },
  {
    id: "returning_certain",
    num: 2,
    title: "Returning patient (certain match)",
    shortTag: "Reuse",
    badgeVariant: "outline",
    badgeClassName: "border-success-300 bg-success-50 text-success-fg-700",
    startingSummary: [
      "Existing patient CL-101 (Asha Verma, F, 1992-04-18) linked to 91-4400-1122-3344.",
      "No active queue entry at this counter today.",
      "Patient has an open Patient Encounter process.",
    ],
    patientPhoneView:
      "Scans counter QR -> approves sharing -> ABHA app shows token #2.",
    receptionView:
      "Token #2 appears as 'Existing patient (CL-101)' with a new open visit attached.",
    buildState: (c) => ({
      orgId: "org-sim",
      patients: [
        {
          id: "CL-101",
          orgId: "org-sim",
          name: "Asha Verma",
          phone: "+91 9876501122",
          gender: "Female",
          dateOfBirth: "1992-04-18",
          openProcesses: c.workflowRules?.[0]?.processId
            ? [c.workflowRules[0].processId]
            : ["Patient Encounter"],
        },
      ],
      links: [
        {
          orgId: "org-sim",
          patientId: "CL-101",
          abhaNumber: ASHA_PROFILE.abhaNumber,
          addresses: [ASHA_PROFILE.abhaAddress],
          preferredAddress: ASHA_PROFILE.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T09:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA_PROFILE,
        },
      ],
      queue: [
        {
          id: "tok-prev",
          location: c.location,
          counterCode: c.code,
          date: "2026-12-29",
          number: 1,
          status: "done",
          match: "new",
          patientId: "CL-099",
          possiblePatientIds: [],
          profile: RAVI_PROFILE,
          requestIds: ["req-prev"],
          sentToPatientApp: true,
        },
      ],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-2",
      location: c.location,
      counterCode: c.code,
      profile: ASHA_PROFILE,
    }),
  },
  {
    id: "unsure_match",
    num: 3,
    title: "Unsure match",
    shortTag: "Review",
    badgeVariant: "outline",
    badgeClassName: "border-warning-300 bg-warning-50 text-warning-fg-700",
    supportsResolutionPreview: true,
    startingSummary: [
      "Existing patient CL-102 (Ravi Sharma, M, +91 9811223344) has NO ABHA linked yet.",
      "Name, mobile and gender match -> rule treats unlinked patient as Unsure.",
    ],
    patientPhoneView:
      "Scans counter QR -> approves sharing -> receives token #1 while reception verifies.",
    receptionView:
      "Token #1 appears marked 'Review'. Visit & workflow stage wait until reception taps 'Same person' or 'New patient' (no typing).",
    buildState: () => ({
      orgId: "org-sim",
      patients: [
        {
          id: "CL-102",
          orgId: "org-sim",
          name: "Ravi Sharma",
          phone: "9811223344",
          gender: "Male",
          dateOfBirth: "1986-11-05",
        },
      ],
      links: [],
      queue: [],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-3",
      location: c.location,
      counterCode: c.code,
      profile: RAVI_PROFILE,
    }),
  },
  {
    id: "new_abha_address",
    num: 4,
    title: "New ABHA address (same person)",
    shortTag: "Address update",
    badgeVariant: "outline",
    badgeClassName: "border-success-300 bg-success-50 text-success-fg-700",
    startingSummary: [
      "Existing patient CL-101 linked to ABHA number 91-4400-1122-3344 with address asha.verma@abdm.",
      "Patient now shares with a new alias: asha.clinic@abdm (same ABHA number, name, gender, DOB).",
    ],
    patientPhoneView:
      "Scans counter QR using newly created ABHA address asha.clinic@abdm -> receives token #1.",
    receptionView:
      "Reuses CL-101 and adds asha.clinic@abdm to the patient's ABHA addresses. No duplicate patient is created.",
    buildState: () => ({
      orgId: "org-sim",
      patients: [
        {
          id: "CL-101",
          orgId: "org-sim",
          name: "Asha Verma",
          phone: "9876501122",
          gender: "Female",
          dateOfBirth: "1992-04-18",
        },
      ],
      links: [
        {
          orgId: "org-sim",
          patientId: "CL-101",
          abhaNumber: ASHA_PROFILE.abhaNumber,
          addresses: [ASHA_PROFILE.abhaAddress],
          preferredAddress: ASHA_PROFILE.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T09:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA_PROFILE,
        },
      ],
      queue: [],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-4",
      location: c.location,
      counterCode: c.code,
      profile: { ...ASHA_PROFILE, abhaAddress: "asha.clinic@abdm" },
    }),
  },
  {
    id: "same_qr_waiting",
    num: 5,
    title: "Same QR again while waiting",
    shortTag: "No duplicate",
    badgeVariant: "secondary",
    startingSummary: [
      "Patient CL-101 already has active Token #3 (status: Waiting) at this counter today.",
      "Patient scans the same counter QR a second time (new requestId, same ABHA identity).",
    ],
    patientPhoneView:
      "Scans same QR again -> ABHA app receives existing Token #3; queue position unchanged.",
    receptionView:
      "No new queue row added. Token #3 stays in its original position.",
    buildState: (c) => ({
      orgId: "org-sim",
      patients: [
        {
          id: "CL-101",
          orgId: "org-sim",
          name: "Asha Verma",
          phone: "9876501122",
          gender: "Female",
          dateOfBirth: "1992-04-18",
        },
      ],
      links: [
        {
          orgId: "org-sim",
          patientId: "CL-101",
          abhaNumber: ASHA_PROFILE.abhaNumber,
          addresses: [ASHA_PROFILE.abhaAddress],
          preferredAddress: ASHA_PROFILE.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T09:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA_PROFILE,
        },
      ],
      queue: [
        {
          id: "tok-active-3",
          location: c.location,
          counterCode: c.code,
          date: "2026-12-29",
          number: 3,
          status: "waiting",
          match: "existing",
          patientId: "CL-101",
          possiblePatientIds: [],
          profile: ASHA_PROFILE,
          requestIds: ["req-earlier"],
          sentToPatientApp: true,
        },
      ],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-5-repeat",
      location: c.location,
      counterCode: c.code,
      profile: ASHA_PROFILE,
    }),
  },
  {
    id: "other_counter_waiting",
    num: 6,
    title: "Another counter while waiting",
    shortTag: "New counter token",
    badgeVariant: "default",
    startingSummary: [
      "Patient CL-101 is currently Waiting at another counter (OTHER9, Token #4) today.",
      "Now scans this counter's QR.",
    ],
    patientPhoneView:
      "Scans this counter's QR -> receives a new Token #1 specifically for this counter.",
    receptionView:
      "Same patient CL-101 reused; new queue entry & visit created for this counter.",
    buildState: (c) => ({
      orgId: "org-sim",
      patients: [
        {
          id: "CL-101",
          orgId: "org-sim",
          name: "Asha Verma",
          phone: "9876501122",
          gender: "Female",
          dateOfBirth: "1992-04-18",
        },
      ],
      links: [
        {
          orgId: "org-sim",
          patientId: "CL-101",
          abhaNumber: ASHA_PROFILE.abhaNumber,
          addresses: [ASHA_PROFILE.abhaAddress],
          preferredAddress: ASHA_PROFILE.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T09:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA_PROFILE,
        },
      ],
      queue: [
        {
          id: "tok-other-counter",
          location: c.location,
          counterCode: "OTHER9",
          date: "2026-12-29",
          number: 4,
          status: "waiting",
          match: "existing",
          patientId: "CL-101",
          possiblePatientIds: [],
          profile: ASHA_PROFILE,
          requestIds: ["req-other"],
          sentToPatientApp: true,
        },
      ],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-6",
      location: c.location,
      counterCode: c.code,
      profile: ASHA_PROFILE,
    }),
  },
  {
    id: "another_day_closed",
    num: 7,
    title: "Another day, earlier visit closed",
    shortTag: "New visit",
    badgeVariant: "outline",
    badgeClassName: "border-success-300 bg-success-50 text-success-fg-700",
    startingSummary: [
      "Patient CL-101 had a closed visit & done token (#7) at this same counter yesterday (2026-12-28).",
      "Patient returns today (2026-12-29) and scans again.",
    ],
    patientPhoneView:
      "Scans counter QR on new day -> receives fresh Token #1 for today.",
    receptionView:
      "Reuses CL-101, opens a new visit for 2026-12-29, and issues Token #1.",
    buildState: (c) => ({
      orgId: "org-sim",
      patients: [
        {
          id: "CL-101",
          orgId: "org-sim",
          name: "Asha Verma",
          phone: "9876501122",
          gender: "Female",
          dateOfBirth: "1992-04-18",
        },
      ],
      links: [
        {
          orgId: "org-sim",
          patientId: "CL-101",
          abhaNumber: ASHA_PROFILE.abhaNumber,
          addresses: [ASHA_PROFILE.abhaAddress],
          preferredAddress: ASHA_PROFILE.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T09:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA_PROFILE,
        },
      ],
      queue: [
        {
          id: "tok-yesterday",
          location: c.location,
          counterCode: c.code,
          date: "2026-12-28",
          number: 7,
          status: "done",
          match: "existing",
          patientId: "CL-101",
          possiblePatientIds: [],
          profile: ASHA_PROFILE,
          requestIds: ["req-yday"],
          sentToPatientApp: true,
        },
      ],
      visits: [
        {
          id: "vis-yesterday",
          orgId: "org-sim",
          patientId: "CL-101",
          patientName: "Asha Verma",
          location: c.location,
          counterCode: c.code,
          date: "2026-12-28",
          status: "closed",
          createdAt: "2026-12-28T10:00:00Z",
        },
      ],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-7",
      location: c.location,
      counterCode: c.code,
      profile: ASHA_PROFILE,
    }),
  },
  {
    id: "consent_declined",
    num: 8,
    title: "Patient does not agree",
    shortTag: "No records",
    badgeVariant: "secondary",
    startingSummary: [
      "Patient opens the ABHA app and scans the counter QR.",
      "On the consent screen, the patient taps 'Decline / Cancel'.",
    ],
    patientPhoneView:
      "Closes share prompt in ABHA app. No token is issued.",
    receptionView:
      "MantraAssist receives nothing and creates nothing. Reception registers manually if needed.",
    buildState: () => ({
      orgId: "org-sim",
      patients: [],
      links: [],
      queue: [],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-8",
      location: c.location,
      counterCode: c.code,
      consentDeclined: true,
    }),
  },
  {
    id: "share_timeout",
    num: 9,
    title: "Sharing fails or times out (~30s)",
    shortTag: "Error · No records",
    badgeVariant: "destructive",
    startingSummary: [
      "Patient taps 'Share' in the ABHA app, but ABDM gateway fails to deliver within ~30 seconds.",
    ],
    patientPhoneView:
      "ABHA app shows 'Unable to share details right now. Please register at the desk.'",
    receptionView:
      "No partial patient, visit, or token is saved. Error logged without personal data. Reception registers manually.",
    buildState: () => ({
      orgId: "org-sim",
      patients: [],
      links: [],
      queue: [],
      visits: [],
    }),
    buildEvent: (c) => ({
      requestId: "req-case-9",
      location: c.location,
      counterCode: c.code,
      shareError: {
        code: "ABDM_SHARE_TIMEOUT",
        message: "ABDM share timed out after 30s. Register patient manually.",
        timedOutAfterSec: 30,
      },
    }),
  },
];

export interface CounterScanSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId?: string;
  counter: AbdmCounter;
  /** Optional map of processId -> human-readable process name. */
  processNamesById?: Record<string, string>;
  /** Optional map of stageId -> human-readable stage name. */
  stageNamesById?: Record<string, string>;
}

export function CounterScanSimulatorModal({
  isOpen,
  onClose,
  orgId = "demo",
  counter,
  processNamesById = {},
  stageNamesById = {},
}: CounterScanSimulatorModalProps) {
  const [selectedId, setSelectedId] = useState<string>(SIM_CASES[0].id);
  const [hasRun, setHasRun] = useState<boolean>(false);
  const running = false;
  const [resolutionChoice, setResolutionChoice] = useState<"same" | "new" | null>(null);

  const selectedCase = useMemo(
    () => SIM_CASES.find((c) => c.id === selectedId) ?? SIM_CASES[0],
    [selectedId]
  );

  const { state, event, result, resolvedPreview } = useMemo(() => {
    const st = selectedCase.buildState(counter);
    const ev = selectedCase.buildEvent(counter);
    const counterCfg = {
      location: counter.location,
      counterCode: counter.code,
      counterName: counter.name,
      workflowRules: counter.workflowRules,
      processNamesById,
    };
    const res = processPatientShare(st, ev, counterCfg, {
      nowIso: "2026-12-29T10:30:00Z",
      tokenId: "tok-sim-1",
      patientId: "CL-201",
      visitId: "vis-sim-1",
      auditId: "aud-sim-1",
    });

    let resolved: ReturnType<typeof resolveShareMatch> | null = null;
    if (selectedCase.supportsResolutionPreview && res.token && resolutionChoice) {
      const chosen =
        resolutionChoice === "same"
          ? st.patients.find((p) => p.id === res.possiblePatientIds[0]) ?? null
          : null;
      resolved = resolveShareMatch(res.token, chosen, counterCfg, {
        orgId: st.orgId,
        nowIso: "2026-12-29T10:31:00Z",
        patientId: "CL-202",
        visitId: "vis-sim-2",
      });
    }

    return { state: st, event: ev, result: res, resolvedPreview: resolved };
  }, [selectedCase, counter, processNamesById, resolutionChoice]);

  const effectiveRules: AbdmWorkflowRule[] =
    resolvedPreview?.workflowRules ?? result.workflowRules ?? (result.workflowRule ? [result.workflowRule] : []);
  const effectiveVisit = resolvedPreview?.visit ?? result.visit;
  const effectiveToken = resolvedPreview?.resolvedToken ?? result.token;

  const workflowLabel = effectiveRules.length > 0
    ? effectiveRules
        .map(
          (r) =>
            `${processNamesById[r.processId] ?? r.processId}${
              r.stageId ? ` -> ${stageNamesById[r.stageId] ?? r.stageId}` : ""
            }`
        )
        .join(" | ")
    : result.outcome === "review_required"
    ? "Pending reception review"
    : "None";

  // Nothing is saved: the result is computed in memory from the sample data shown on screen.
  const runSimulation = () => {
    setResolutionChoice(null);
    setHasRun(true);
  };

  const handleResolve = (choice: "same" | "new") => setResolutionChoice(choice);

  const displayToken = effectiveToken;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      title={`Simulate a scan · ${counter.code}, ${counter.name}`}
      footer={
        <div className="flex items-center justify-between w-full gap-3">
          <span className="text-[11px] text-fg-muted">
            Nothing is saved. The result is worked out in memory from the sample data above.
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant={hasRun ? "outline" : "primary"}
              size="sm"
              disabled={running}
              onClick={runSimulation}
            >
              {hasRun ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{running ? "Running..." : hasRun ? "Re-run simulation" : "Run simulation"}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 min-h-[460px]">
        {/* Left: Cases list */}
        <div className="md:col-span-4 border border-line rounded-xl bg-surface-subtle/40 p-2 space-y-1 max-h-[62vh] overflow-y-auto">
          {SIM_CASES.map((c) => {
            const active = c.id === selectedCase.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedId(c.id);
                  setHasRun(false);
                  setResolutionChoice(null);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? "bg-primary-50 border-primary-300 text-fg"
                    : "bg-surface border-transparent hover:bg-surface-subtle text-fg-secondary"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">
                    {c.num}. {c.title}
                  </span>
                  <Badge variant={c.badgeVariant} className={`text-[10px] shrink-0 ${c.badgeClassName ?? ""}`}>
                    {c.shortTag}
                  </Badge>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Selected case trace */}
        <div className="md:col-span-8 space-y-3 max-h-[62vh] overflow-y-auto pr-1">
          {/* 1. Starting data */}
          <div className="border border-line rounded-xl p-3 bg-surface space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                1. Starting data ({state.patients.length} patient(s), {state.queue.length} queue row(s))
              </p>
              <Button
                variant={hasRun ? "outline" : "primary"}
                size="sm"
                disabled={running}
                onClick={runSimulation}
              >
                {hasRun ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{running ? "Running..." : hasRun ? "Re-run" : "Run simulation"}</span>
              </Button>
            </div>
            <ul className="text-xs text-fg-secondary space-y-1 list-disc pl-4">
              {selectedCase.startingSummary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          {!hasRun ? (
            <div className="border border-dashed border-line rounded-xl p-6 bg-surface-subtle/30 flex flex-col items-center justify-center text-center gap-2.5">
              <p className="text-xs font-medium text-fg-secondary">
                Ready to simulate <span className="font-semibold text-fg">{selectedCase.num}. {selectedCase.title}</span>
              </p>
              <p className="text-[11px] text-fg-muted max-w-sm">
                Works out the Scan &amp; Share result in memory from the sample data above. Nothing is saved.
              </p>
              <Button
                variant="primary"
                size="sm"
                disabled={running}
                onClick={runSimulation}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{running ? "Running..." : "Run simulation"}</span>
              </Button>
            </div>
          ) : (
            <>
          {/* 2. Patient's phone & 3. What ABDM sends */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-line rounded-xl p-3 bg-surface space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                <Phone className="w-3.5 h-3.5" />
                <span>2. Patient&apos;s phone</span>
              </div>
              <p className="text-xs text-fg-secondary">{selectedCase.patientPhoneView}</p>
            </div>

            <div className="border border-line rounded-xl p-3 bg-surface space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                <Send className="w-3.5 h-3.5" />
                <span>3. What ABDM sends</span>
              </div>
              {event.consentDeclined ? (
                <p className="text-xs text-fg-muted">Nothing sent — patient declined consent.</p>
              ) : event.shareError ? (
                <p className="text-xs text-danger-fg-700">
                  {event.shareError.code} ({event.shareError.timedOutAfterSec ?? 30}s):{" "}
                  {event.shareError.message}
                </p>
              ) : (
                <div className="text-xs text-fg-secondary space-y-0.5">
                  <p className="font-medium text-fg">{event.profile?.name}</p>
                  <p className="font-mono text-[11px]">
                    {event.profile?.abhaNumber} · {event.profile?.abhaAddress}
                  </p>
                  <p className="text-[11px] text-fg-muted">
                    {event.profile?.gender} · {event.profile?.dateOfBirth} · {event.profile?.mobile}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 4. What reception sees */}
          <div className="border border-line rounded-xl p-3 bg-surface space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
              <UserCheck className="w-3.5 h-3.5" />
              <span>4. What reception sees</span>
            </div>
            <p className="text-xs text-fg-secondary">{selectedCase.receptionView}</p>

            {selectedCase.supportsResolutionPreview && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-medium text-fg-muted">Try reception tap:</span>
                <Button
                  size="sm"
                  variant={resolutionChoice === "same" ? "primary" : "outline"}
                  onClick={() => handleResolve("same")}
                >
                  Same person
                </Button>
                <Button
                  size="sm"
                  variant={resolutionChoice === "new" ? "primary" : "outline"}
                  onClick={() => handleResolve("new")}
                >
                  New patient
                </Button>
              </div>
            )}
          </div>

          {/* 5. Resulting records */}
          {result.outcome === "consent_declined" || result.outcome === "share_failed" ? (
            <div
              className={`border rounded-xl p-3 space-y-1.5 ${
                result.outcome === "share_failed"
                  ? "border-danger-200 bg-danger-50/40"
                  : "border-line bg-surface-subtle/50"
              }`}
            >
              <div className="flex items-center gap-2">
                {result.outcome === "share_failed" ? (
                  <AlertTriangle className="w-4 h-4 text-danger-fg-700" />
                ) : (
                  <XCircle className="w-4 h-4 text-fg-muted" />
                )}
                <p className="text-xs font-semibold text-fg">
                  Outcome: No records created
                </p>
              </div>
              <p className="text-xs text-fg-secondary">
                Patient record: None · Visit: None · Queue entry: None · Token: None · Stage: None
              </p>
              {result.auditEvent && (
                <p className="text-[11px] font-mono text-fg-muted">
                  Audit log (no PII): {result.auditEvent.action} · {result.auditEvent.result}
                </p>
              )}
            </div>
          ) : (
            <div className="border border-line rounded-xl p-3 bg-surface-subtle/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success-fg-700" />
                  <span>5. Resulting MantraAssist state</span>
                </div>
                <Badge variant="outline" className="text-[10px]">
                  Match: {result.match}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="border border-line rounded-lg p-2 bg-surface">
                  <span className="text-[11px] text-fg-muted block">Patient record</span>
                  <span className="font-semibold text-fg">
                    {displayToken?.patientId
                      ? `${displayToken.patientId} (${
                          displayToken.match === "new" || resolutionChoice === "new"
                            ? "Created"
                            : result.patientAction === "update_abha_address"
                            ? "Reused + ABHA address added"
                            : "Reused"
                        })`
                      : `Pending review (${result.possiblePatientIds[0] ?? "no"} candidate)`}
                  </span>
                </div>
                <div className="border border-line rounded-lg p-2 bg-surface">
                  <span className="text-[11px] text-fg-muted block">Queue entry &amp; Token</span>
                  <span className="font-semibold text-fg">
                    {displayToken
                      ? `Token #${displayToken.number} (${displayToken.status}) · ${
                          result.outcome === "existing_token" ? "Existing entry kept" : "New entry"
                        }${result.outcome === "existing_token" ? "" : " · valid for 60 minutes"}`
                      : "None"}
                  </span>
                </div>
                <div className="border border-line rounded-lg p-2 bg-surface">
                  <span className="text-[11px] text-fg-muted block">Visit (Encounter)</span>
                  <span className="font-semibold text-fg">
                    {effectiveVisit
                      ? `${effectiveVisit.id} (${effectiveVisit.date})`
                      : result.outcome === "review_required" && !resolutionChoice
                      ? "Deferred until reception resolves"
                      : result.outcome === "existing_token"
                      ? "Existing visit unchanged"
                      : "None"}
                  </span>
                </div>
                <div className="border border-line rounded-lg p-2 bg-surface">
                  <span className="text-[11px] text-fg-muted block">Workflow &amp; Stage</span>
                  <span className="font-semibold text-fg">{workflowLabel}</span>
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

/**
 * Single Scan & Share simulator entry point used by AbdmQueue (dev-only).
 * Opens CounterScanSimulatorModal for the chosen counter.
 */
export default function ScanSimulator({
  orgId,
  location,
  counters,
}: {
  orgId?: string;
  location: string;
  counters: AbdmCounter[];
  records?: unknown[];
}) {
  const [open, setOpen] = useState(false);
  const activeCounter: AbdmCounter = counters[0] ?? {
    code: "OPD1",
    name: "Front Desk",
    location,
  };

  if (!import.meta.env.DEV) return null;

  return (
    <div className="border border-dashed border-line rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 bg-surface-subtle/30">
      <div className="text-xs text-fg-muted">
        See what happens for each of the 9 Scan &amp; Share cases. Nothing is saved.
      </div>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <FlaskConical className="w-3.5 h-3.5" />
        <span>Simulate</span>
      </Button>
      <CounterScanSimulatorModal
        isOpen={open}
        onClose={() => setOpen(false)}
        orgId={orgId}
        counter={activeCounter}
      />
    </div>
  );
}
