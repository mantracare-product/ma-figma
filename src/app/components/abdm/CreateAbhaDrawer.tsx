import { useState } from "react";
import { Drawer } from "../ui/drawer";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { abdm, CONSENT_PLACEHOLDER, type AbhaProfile, type OtpChallenge } from "../../../lib/abdm";
import AbdmNotice, { toProblem, type AbdmProblem } from "./AbdmNotice";
import OtpStep from "./OtpStep";
import AbhaResult, { type AbhaResultContext } from "./AbhaResult";

type Step = "consent" | "aadhaar" | "otp" | "mobile" | "mobile_otp" | "address" | "done";
const STEPS = ["Consent", "Aadhaar", "OTP", "Mobile", "Address"];
const STEP_INDEX: Record<Step, number> = { consent: 0, aadhaar: 1, otp: 2, mobile: 3, mobile_otp: 3, address: 4, done: 5 };

export default function CreateAbhaDrawer({
  context,
  patientName = "",
  onClose,
  onSkipCreated,
}: {
  context: AbhaResultContext;
  patientName?: string;
  onClose: () => void;
  /** The ABHA exists at ABDM but staff chose not to link it now. */
  onSkipCreated: () => void;
}) {
  const { orgId, actor } = context;
  const [step, setStep] = useState<Step>("consent");
  const [explained, setExplained] = useState(false);
  const [confirmedName, setConfirmedName] = useState(patientName);
  const [consentId, setConsentId] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [profile, setProfile] = useState<AbhaProfile | null>(null);
  const [isNew, setIsNew] = useState(true);
  const [mobile, setMobile] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AbdmProblem | null>(null);
  const [leaving, setLeaving] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(toProblem(error));
    } finally {
      setBusy(false);
    }
  };

  const consent = (agreed: boolean) =>
    run(async () => {
      const record = await abdm.recordConsent(orgId, { agreed, patientName: confirmedName.trim(), staffName: actor });
      if (!agreed) return context.onClose();
      setConsentId(record.id);
      setStep("aadhaar");
    });

  const sendAadhaar = () => {
    const value = aadhaar;
    setAadhaar("");
    run(async () => {
      setChallenge(await abdm.requestEnrolOtp(orgId, consentId, value));
      setStep("otp");
    });
  };

  const toAddressStep = async (next: AbhaProfile) => {
    setProfile(next);
    setSuggestions(await abdm.suggestAddresses(orgId, challenge!.txnId));
    setStep("address");
  };

  const submitOtp = (otp: string) =>
    run(async () => {
      if (step === "otp") {
        const account = await abdm.verifyEnrolOtp(orgId, challenge!.txnId, otp);
        setProfile(account.profile);
        setIsNew(account.isNew);
        setMobile(account.profile.mobile);
        setStep("mobile");
      } else {
        await toAddressStep(await abdm.verifyEnrolMobileOtp(orgId, challenge!.txnId, otp));
      }
    });

  const sendMobile = (value: string) =>
    run(async () => {
      const result = await abdm.setEnrolMobile(orgId, challenge!.txnId, value);
      if (result.status === "done") return toAddressStep(result.profile);
      setChallenge(result.challenge);
      setStep("mobile_otp");
    });

  const saveAddress = () =>
    run(async () => {
      setProfile(await abdm.createAddress(orgId, challenge!.txnId, address));
      setStep("done");
    });

  const download = () =>
    run(async () => {
      const card = await abdm.getCard(orgId, profile!);
      const anchor = document.createElement("a");
      anchor.href = card.dataUrl;
      anchor.download = card.fileName;
      anchor.click();
    });

  // ABDM cannot undo an account it has created, so closing asks first.
  const created = !!profile && step !== "otp";
  const close = () => (created ? setLeaving(true) : onClose());

  return (
    <Drawer isOpen onClose={close} title="Create ABHA" zIndex={10010}>
      <div className="space-y-4">
        <ol className="flex flex-wrap gap-2 text-xs" aria-label="Steps">
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={STEP_INDEX[step] === i ? "step" : undefined}
              className={STEP_INDEX[step] === i ? "font-bold text-foreground" : "text-muted-foreground"}
            >
              {i + 1} {label}
            </li>
          ))}
        </ol>

        {leaving ? (
          <div className="space-y-3">
            <p className="text-sm text-foreground">
              ABDM has already created or opened this ABHA. Closing does not undo it. Link it now?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => {
                  setLeaving(false);
                  setStep("done");
                }}
              >
                Link it now
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onSkipCreated();
                  onClose();
                }}
              >
                Skip and verify later
              </Button>
            </div>
          </div>
        ) : (
          <>
            {step === "consent" && (
              <div className="space-y-3">
                <p className="text-sm text-foreground border border-dashed border-warning-fg-500 rounded-xl p-3">
                  {CONSENT_PLACEHOLDER}
                </p>
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <input type="checkbox" className="mt-1" checked={explained} onChange={(e) => setExplained(e.target.checked)} />
                  I ({actor}) have explained this to the patient in a language they understand.
                </label>
                <Input
                  aria-label="Patient confirms by name"
                  label="Patient confirms by name"
                  value={confirmedName}
                  onChange={(e) => setConfirmedName(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={!explained || !confirmedName.trim() || busy} onClick={() => consent(true)}>
                    I agree
                  </Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => consent(false)}>
                    Patient declines
                  </Button>
                </div>
              </div>
            )}

            {step === "aadhaar" && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendAadhaar();
                }}
              >
                <Input
                  aria-label="Aadhaar number (test numbers only)"
                  label="Aadhaar number (test numbers only)"
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={12}
                  value={aadhaar}
                  onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ""))}
                />
                <p className="text-xs text-muted-foreground">Prototype: never enter a real Aadhaar number.</p>
                <Button type="submit" disabled={aadhaar.length !== 12 || busy} loading={busy}>
                  Send OTP
                </Button>
              </form>
            )}

            {(step === "otp" || step === "mobile_otp") && challenge && (
              <OtpStep
                key={step}
                challenge={challenge}
                busy={busy}
                onSubmit={submitOtp}
                onContinue={created ? undefined : context.onClose}
                onResend={() => run(async () => setChallenge(await abdm.resendOtp(orgId, challenge.txnId)))}
              />
            )}

            {step === "mobile" && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMobile(mobile);
                }}
              >
                <Input
                  aria-label="Mobile for ABHA messages"
                  label="Mobile for ABHA messages"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                />
                <p className="text-xs text-muted-foreground">A number other than the Aadhaar mobile needs its own OTP.</p>
                <Button type="submit" disabled={mobile.length !== 10 || busy} loading={busy}>
                  Continue
                </Button>
              </form>
            )}

            {step === "mobile_otp" && profile && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => sendMobile(profile.mobile)}
              >
                Use the Aadhaar mobile instead
              </Button>
            )}

            {step === "address" && profile && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveAddress();
                }}
              >
                {!isNew && (
                  <p className="text-sm text-foreground">This person already has an ABHA. No new account was made.</p>
                )}
                {suggestions.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm text-foreground">
                    <input type="radio" name="abha-address" checked={address === s} onChange={() => setAddress(s)} />
                    {s}
                  </label>
                ))}
                <Input
                  aria-label="Or choose your own"
                  label="Or choose your own"
                  placeholder="name@abdm"
                  value={suggestions.includes(address) ? "" : address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={!address.trim() || busy} loading={busy}>
                    Use this address
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setStep("done")}>
                    Keep {profile.abhaAddress}
                  </Button>
                </div>
              </form>
            )}

            {step === "done" && profile && (
              <div className="space-y-4">
                <div className="rounded-xl border border-border p-3 space-y-1">
                  <p className="text-sm font-semibold text-foreground">{profile.name}</p>
                  <p className="text-xs text-muted-foreground">ABHA number {profile.abhaNumber}</p>
                  <p className="text-xs text-muted-foreground">ABHA address {profile.abhaAddress}</p>
                  <Button type="button" variant="outline" size="sm" onClick={download}>
                    Download card
                  </Button>
                </div>
                <AbhaResult profile={profile} method="aadhaar_enrolment" context={context} />
              </div>
            )}
          </>
        )}

        <AbdmNotice problem={problem} onContinue={created ? undefined : context.onClose} />
      </div>
    </Drawer>
  );
}
