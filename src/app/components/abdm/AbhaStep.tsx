import { Lock } from "lucide-react";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import type { AbhaMethod, AbhaProfile } from "../../../lib/abdm";
import { maskAbhaNumber } from "../../../lib/abdm/compare";

export interface AbhaChoice {
  profile: AbhaProfile;
  method: AbhaMethod;
}

export interface AbhaDraft {
  choice: AbhaChoice | null;
  skipped: boolean;
  verifyLater: boolean;
  gender: string;
  dateOfBirth: string;
  address: string;
  district: string;
  state: string;
  pinCode: string;
}

export const emptyAbhaDraft: AbhaDraft = {
  choice: null,
  skipped: false,
  verifyLater: false,
  gender: "",
  dateOfBirth: "",
  address: "",
  district: "",
  state: "",
  pinCode: "",
};

/** The optional ABHA step at the top of Add patient. */
export function AbhaStep({
  draft,
  onCreate,
  onVerify,
  onSkip,
  onRemove,
}: {
  draft: AbhaDraft;
  onCreate: () => void;
  onVerify: () => void;
  onSkip: (skipped: boolean) => void;
  onRemove: () => void;
}) {
  const box = "rounded-xl border border-border bg-surface-subtle p-3 space-y-2";
  if (draft.choice) {
    return (
      <div className={box}>
        <p className="text-sm font-semibold text-foreground">ABHA ready to link</p>
        <p className="text-xs text-muted-foreground">
          {maskAbhaNumber(draft.choice.profile.abhaNumber)} · {draft.choice.profile.abhaAddress}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onRemove}>
          Remove ABHA
        </Button>
      </div>
    );
  }
  if (draft.skipped) {
    return (
      <div className={`${box} flex items-center justify-between gap-3 space-y-0`}>
        <p className="text-xs text-muted-foreground">
          {draft.verifyLater ? "ABHA created but not linked. Verify it later." : "Registering without ABHA."}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => onSkip(false)}>
          Add ABHA
        </Button>
      </div>
    );
  }
  return (
    <div className={box}>
      <p className="text-sm font-semibold text-foreground">
        ABHA <span className="font-normal text-muted-foreground">(optional)</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCreate}>
          Create ABHA
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onVerify}>
          Verify existing ABHA
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onSkip(true)}>
          Not now
        </Button>
      </div>
    </div>
  );
}

/** Gender, date of birth and address. Shown only when ABDM is on. */
export function AbdmPatientFields({ draft, onChange }: { draft: AbhaDraft; onChange: (patch: Partial<AbhaDraft>) => void }) {
  const locked = !!draft.choice;
  const lockedClass = locked ? "opacity-70 cursor-not-allowed" : "";
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="text-sm font-medium text-foreground">
        <span className="flex items-center gap-1.5 mb-2">
          Gender {locked && <Lock className="w-3 h-3" aria-label="Filled from ABHA, locked" />}
        </span>
        <select
          disabled={locked}
          value={draft.gender}
          onChange={(e) => onChange({ gender: e.target.value })}
          className={`w-full px-4 py-2 bg-input-background border border-input rounded-xl text-sm ${lockedClass}`}
        >
          <option value="">Not specified</option>
          <option>Male</option>
          <option>Female</option>
          <option>Other</option>
        </select>
      </label>
      <Input
        aria-label={locked ? "Date of birth (from ABHA, locked)" : "Date of birth"}
        label={locked ? "Date of birth (from ABHA, locked)" : "Date of birth"}
        type="date"
        readOnly={locked}
        className={lockedClass}
        value={draft.dateOfBirth}
        onChange={(e) => onChange({ dateOfBirth: e.target.value })}
      />
      <div className="sm:col-span-2">
        <Input aria-label="Address" label="Address" value={draft.address} onChange={(e) => onChange({ address: e.target.value })} />
      </div>
      <Input aria-label="District" label="District" value={draft.district} onChange={(e) => onChange({ district: e.target.value })} />
      <Input aria-label="State" label="State" value={draft.state} onChange={(e) => onChange({ state: e.target.value })} />
      <Input aria-label="PIN code" label="PIN code" inputMode="numeric" value={draft.pinCode} onChange={(e) => onChange({ pinCode: e.target.value })} />
    </div>
  );
}
