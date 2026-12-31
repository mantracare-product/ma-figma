import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import type { OtpChallenge } from "../../../lib/abdm";

const WAIT_SECONDS = 60;
const MAX_RESENDS = 2;

/** Six digit OTP entry. The OTP lives only in this component and is cleared as it is sent. */
export default function OtpStep({
  challenge,
  busy,
  onSubmit,
  onResend,
  onContinue,
}: {
  challenge: OtpChallenge;
  busy: boolean;
  onSubmit: (otp: string) => void;
  onResend: () => void;
  onContinue?: () => void;
}) {
  const [otp, setOtp] = useState("");
  const [left, setLeft] = useState(WAIT_SECONDS);

  useEffect(() => {
    setLeft(WAIT_SECONDS);
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [challenge.txnId, challenge.resendsUsed]);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const value = otp;
        setOtp("");
        onSubmit(value);
      }}
    >
      <p className="text-sm text-foreground">OTP sent to {challenge.maskedMobile}</p>
      <Input
        aria-label="6 digit OTP"
        label="6 digit OTP"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={otp.length !== 6 || busy} loading={busy}>
          Verify
        </Button>
        {challenge.resendsUsed < MAX_RESENDS && (
          <Button type="button" variant="ghost" size="sm" disabled={left > 0 || busy} onClick={onResend}>
            {left > 0 ? `Resend in 00:${String(left).padStart(2, "0")}` : "Resend OTP"}
          </Button>
        )}
        <span className="text-xs text-muted-foreground">
          Resends used {challenge.resendsUsed} of {MAX_RESENDS}
        </span>
      </div>
      {challenge.resendsUsed >= MAX_RESENDS && left === 0 && (
        <div role="alert" className="space-y-2">
          <p className="text-xs text-destructive">Maximum OTP resend attempts reached. Please try again after 30 mins</p>
          {onContinue && (
            <Button type="button" variant="outline" size="sm" onClick={onContinue}>
              Continue without ABHA
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
