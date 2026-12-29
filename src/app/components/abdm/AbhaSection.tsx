import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { useAuth } from "../../context/AuthContext";
import { abdm, GENDER_LABEL, updateClientRecord, type AbhaLink, type OtpChallenge } from "../../../lib/abdm";
import { maskAbhaNumber, type RecordLike } from "../../../lib/abdm/compare";
import AbdmNotice, { toProblem, type AbdmProblem } from "./AbdmNotice";
import CreateAbhaDrawer from "./CreateAbhaDrawer";
import AbhaModal from "./AbhaModal";
import OtpStep from "./OtpStep";
import type { AbhaResultContext } from "./AbhaResult";

/** Record fields that come from ABHA and cannot be edited once linked. */
export const ABHA_LOCKED_KEYS = ["name", "gender", "dateOfBirth", "date_of_birth", "dob", "age"];

/** The linked ABHA of a patient, or null. Stays null while ABDM is off. */
export function useAbhaLink(on: boolean, orgId: string, patientId?: string) {
  const [state, setState] = useState<{ patientId: string; link: AbhaLink | null } | null>(null);
  useEffect(() => {
    if (!on || !patientId) return;
    let live = true;
    const load = () =>
      abdm.getLink(orgId, patientId).then((link) => {
        if (live) setState({ patientId, link });
      });
    load();
    const unsubscribe = abdm.subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [on, orgId, patientId]);
  return on && state?.patientId === patientId ? (state?.link ?? null) : null;
}

export default function AbhaSection({
  orgId,
  patient,
  records,
  verifyLater,
  onRecordChanged,
  compact = false,
}: {
  orgId: string;
  patient: RecordLike;
  records: RecordLike[];
  verifyLater?: boolean;
  onRecordChanged: () => void;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const link = useAbhaLink(true, orgId, patient.id);
  const [drawer, setDrawer] = useState<"create" | "verify" | null>(null);
  const [panel, setPanel] = useState<{ kind: "card" | "qr"; url: string; fileName: string } | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobile, setMobile] = useState("");
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [problem, setProblem] = useState<AbdmProblem | null>(null);
  const actor = user?.name ?? "Staff";

  useEffect(() => {
    setDrawer(null);
    setPanel(null);
    setMobileOpen(false);
    setChallenge(null);
    setProblem(null);
  }, [patient.id]);

  const run = async (action: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(toProblem(error));
    }
  };

  const close = useCallback(() => setDrawer(null), []);
  const context: AbhaResultContext = {
    orgId,
    actor,
    records,
    patient,
    onLinked: () => {
      close();
      onRecordChanged();
      toast.success("ABHA linked");
    },
    onOpenRecord: (id) => {
      close();
      navigate(`/clients/${id}`);
    },
    onClose: close,
  };

  const showCard = () =>
    run(async () => {
      const card = await abdm.getCard(orgId, link!.profile);
      setPanel({ kind: "card", url: card.dataUrl, fileName: card.fileName });
    });

  const showQr = () =>
    run(async () => {
      const url = await QRCode.toDataURL(`MOCK ABHA QR - not scannable - ${link!.preferredAddress}`, { width: 200 });
      setPanel({ kind: "qr", url, fileName: "abha-qr-sample.png" });
    });

  return (
    <section
      className={
        compact
          ? "w-full flex flex-wrap items-center justify-between gap-3"
          : "bg-surface border border-line rounded-xl shadow-xs p-4 space-y-3"
      }
      aria-label="ABHA"
    >
      {!compact && (
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xs font-bold text-fg-secondary uppercase tracking-wider">ABHA</h3>
          {link && <span className="text-xs text-fg-subtle">Verified {new Date(link.verifiedAt).toLocaleDateString()}</span>}
        </div>
      )}

      {link ? (
        <>
          {!compact && (
            <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                <dt className="text-fg-subtle">Number</dt>
                <dd className="text-fg">{maskAbhaNumber(link.abhaNumber)}</dd>
                <dt className="text-fg-subtle">Address</dt>
                <dd className="text-fg break-all">{link.addresses.join(", ")}</dd>
                <dt className="text-fg-subtle">Gender</dt>
                <dd className="text-fg">{GENDER_LABEL[link.profile.gender]}</dd>
                <dt className="text-fg-subtle">Date of birth</dt>
                <dd className="text-fg">{link.profile.dateOfBirth}</dd>
              </dl>
              <p className="text-xs text-fg-subtle">Name, gender and date of birth come from ABHA and are locked.</p>
            </>
          )}
          <div className={compact ? "flex items-center justify-between gap-3 flex-wrap w-full" : "contents"}>
            {compact && (
              <span className="text-xs font-medium text-fg-secondary">
                ABHA: <b>{maskAbhaNumber(link.abhaNumber)}</b> · {link.preferredAddress}
              </span>
            )}
            <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setDrawer("verify")}>
              Verify again
            </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileOpen((v) => !v);
                  setChallenge(null);
                  setProblem(null);
                }}
              >
                Update mobile
              </Button>
            </div>
          </div>

          {panel && (
            <div className="space-y-2">
              <img src={panel.url} alt={panel.kind === "card" ? "Sample ABHA card" : "Placeholder ABHA QR"} className="max-w-full" />
              <div className="flex gap-2">
                <a href={panel.url} download={panel.fileName} className="text-xs text-link underline">
                  Download
                </a>
                <button type="button" className="text-xs text-fg-subtle underline cursor-pointer" onClick={() => setPanel(null)}>
                  Hide
                </button>
              </div>
            </div>
          )}

          {mobileOpen &&
            (challenge ? (
              <OtpStep
                challenge={challenge}
                busy={false}
                onSubmit={(otp) =>
                  run(async () => {
                    await abdm.confirmMobileUpdate(orgId, challenge.txnId, otp, actor);
                    setMobileOpen(false);
                    setChallenge(null);
                    toast.success("ABHA mobile updated");
                  })
                }
                onResend={() => run(async () => setChallenge(await abdm.resendOtp(orgId, challenge.txnId)))}
              />
            ) : (
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => setChallenge(await abdm.requestMobileUpdateOtp(orgId, patient.id, mobile)));
                }}
              >
                <Input aria-label="New mobile for ABHA" label="New mobile for ABHA" inputMode="numeric" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))} />
                <Button type="submit" variant="outline" disabled={mobile.length !== 10}>
                  Send OTP
                </Button>
              </form>
            ))}
        </>
      ) : (
        <div className={compact ? "flex items-center justify-between gap-3 flex-wrap w-full" : "contents"}>
          <p className="text-xs text-fg-subtle">
            {verifyLater ? "Not linked. An ABHA was created earlier: verify it to link." : "ABHA: Not linked"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setDrawer("create")}>
              Create ABHA
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDrawer("verify")}>
              Verify ABHA
            </Button>
          </div>
        </div>
      )}

      <AbdmNotice problem={problem} />

      {drawer === "create" && (
        <CreateAbhaDrawer
          context={context}
          patientName={patient.name}
          onClose={close}
          onSkipCreated={() => {
            updateClientRecord(patient.id, { abhaVerifyLater: true });
            onRecordChanged();
          }}
        />
      )}
      <AbhaModal
        open={drawer === "verify"}
        orgId={orgId}
        onClose={close}
        onSkip={close}
        onComplete={close}
        linkPatient={{
          id: patient.id,
          name: patient.name,
          gender: patient.gender,
          dateOfBirth: patient.dateOfBirth,
          phone: patient.phone,
        }}
        existingRecordMobile={patient.phone}
        onLinked={() => {
          close();
          onRecordChanged();
          toast.success("ABHA linked");
        }}
      />
    </section>
  );
}
