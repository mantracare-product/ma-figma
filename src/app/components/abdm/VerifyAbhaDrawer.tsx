import { useState } from "react";
import { User } from "lucide-react";
import { Drawer } from "../ui/drawer";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import {
  abdm,
  AbdmError,
  GENDER_LABEL,
  type AbhaProfile,
  type OtpChallenge,
  type OtpChannel,
  type VerifyMethod,
} from "../../../lib/abdm";
import { maskAbhaNumber } from "../../../lib/abdm/compare";
import AbdmNotice, { toProblem, type AbdmProblem } from "./AbdmNotice";
import OtpStep from "./OtpStep";
import AbhaResult, { type AbhaResultContext } from "./AbhaResult";

const METHODS: { id: VerifyMethod; label: string; input: string; placeholder: string }[] = [
  { id: "number", label: "ABHA number", input: "14 digit ABHA number", placeholder: "91-0000-0000-0001" },
  { id: "address", label: "ABHA address", input: "ABHA address", placeholder: "name@abdm" },
  { id: "mobile", label: "Mobile", input: "10 digit mobile number", placeholder: "9000000001" },
  { id: "aadhaar", label: "Aadhaar", input: "Aadhaar number (test numbers only)", placeholder: "" },
];

export default function VerifyAbhaDrawer({
  context,
  onClose,
  onCreate,
}: {
  context: AbhaResultContext;
  onClose: () => void;
  /** Offered only when ABDM says no ABHA exists. */
  onCreate: () => void;
}) {
  const { orgId } = context;
  const [method, setMethod] = useState<VerifyMethod>("number");
  const [value, setValue] = useState("");
  const [channel, setChannel] = useState<OtpChannel>("abha");
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [profiles, setProfiles] = useState<AbhaProfile[]>([]);
  const [profile, setProfile] = useState<AbhaProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AbdmProblem | null>(null);
  const [noAbha, setNoAbha] = useState(false);
  const current = METHODS.find((m) => m.id === method)!;
  const secret = method === "aadhaar";

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    setNoAbha(false);
    try {
      await action();
    } catch (error) {
      setNoAbha(error instanceof AbdmError && error.kind === "no_abha");
      setProblem(toProblem(error));
    } finally {
      setBusy(false);
    }
  };

  const reset = (next: VerifyMethod) => {
    setMethod(next);
    setValue("");
    setChallenge(null);
    setProfiles([]);
    setProfile(null);
    setProblem(null);
    setNoAbha(false);
  };

  const send = () => {
    const entered = value;
    if (secret) setValue("");
    run(async () => setChallenge(await abdm.requestVerifyOtp(orgId, method, entered, secret ? "aadhaar" : channel)));
  };

  const submitOtp = (otp: string) =>
    run(async () => {
      const found = await abdm.verifyOtp(orgId, challenge!.txnId, otp);
      setChallenge(null);
      setProfiles(found);
      if (found.length === 1) setProfile(found[0]);
    });

  return (
    <Drawer isOpen onClose={onClose} title="Verify ABHA" zIndex={10010}>
      <div className="space-y-4">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="text-sm font-medium text-foreground mb-2">Find by</legend>
          {METHODS.map((m) => (
            <Button key={m.id} type="button" size="sm" variant={m.id === method ? "primary" : "outline"} aria-pressed={m.id === method} onClick={() => reset(m.id)}>
              {m.label}
            </Button>
          ))}
        </fieldset>

        {!challenge && !profiles.length && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <Input
              aria-label={current.input}
              label={current.input}
              type={secret ? "password" : "text"}
              autoComplete={secret ? "one-time-code" : "off"}
              placeholder={current.placeholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            {(method === "number" || method === "address") && (
              <fieldset className="space-y-1 text-sm text-foreground">
                <legend className="font-medium">OTP by</legend>
                {(["aadhaar", "abha"] as const).map((c) => (
                  <label key={c} className="flex items-center gap-2">
                    <input type="radio" name="otp-channel" checked={channel === c} onChange={() => setChannel(c)} />
                    {c === "aadhaar" ? "Aadhaar-linked mobile" : "ABHA-linked mobile"}
                  </label>
                ))}
              </fieldset>
            )}
            <Button type="submit" disabled={!value.trim() || busy} loading={busy}>
              Send OTP
            </Button>
          </form>
        )}

        {challenge && (
          <OtpStep
            challenge={challenge}
            busy={busy}
            onSubmit={submitOtp}
            onContinue={context.onClose}
            onResend={() => run(async () => setChallenge(await abdm.resendOtp(orgId, challenge.txnId)))}
          />
        )}

        {profiles.length > 1 && !profile && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-foreground">Choose one profile</p>
            {profiles.map((p) => (
              <button
                key={p.abhaNumber}
                type="button"
                onClick={() => setProfile(p)}
                className="w-full text-left rounded-xl border border-border p-3 text-xs hover:bg-surface-muted"
              >
                <span className="font-semibold text-foreground">{p.name}</span>
                <span className="block text-muted-foreground">
                  {maskAbhaNumber(p.abhaNumber)} · {p.abhaAddress}
                </span>
              </button>
            ))}
          </div>
        )}

        {profile && (
          <div className="space-y-4">
            <div className="flex gap-3 rounded-xl border border-border p-3">
              <div className="w-12 h-12 rounded-lg bg-surface-muted flex items-center justify-center shrink-0" title="No photo in the prototype">
                <User className="w-6 h-6 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="text-xs text-muted-foreground min-w-0">
                <p className="text-sm font-semibold text-foreground">{profile.name}</p>
                <p>
                  {GENDER_LABEL[profile.gender]} · born {profile.dateOfBirth}
                </p>
                <p>
                  {profile.address}, {profile.district}, {profile.state} {profile.pinCode}
                </p>
              </div>
            </div>
            <AbhaResult profile={profile} method={method} context={context} />
          </div>
        )}

        <AbdmNotice
          problem={problem}
          onContinue={context.onClose}
          // An Aadhaar number is cleared once sent, so retrying it means typing it again.
          onRetry={!secret && !challenge && !profiles.length && value.trim() ? send : undefined}
        />
        {noAbha && (
          <Button type="button" onClick={onCreate}>
            Create ABHA
          </Button>
        )}
      </div>
    </Drawer>
  );
}
