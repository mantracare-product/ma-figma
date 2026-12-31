import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { abdm } from "../../../lib/abdm";
import { recordFieldsFrom, type RecordLike } from "../../../lib/abdm/compare";
import { AbhaStep, AbdmPatientFields, emptyAbhaDraft, type AbhaDraft } from "./AbhaStep";
import CreateAbhaDrawer from "./CreateAbhaDrawer";
import VerifyAbhaDrawer from "./VerifyAbhaDrawer";
import type { AbhaResultContext } from "./AbhaResult";

/** The ABHA part of the Add patient form. */
export function useNewPatientAbha({
  orgId,
  records,
  name,
  phone,
  setName,
  setPhone,
  onOpenRecord,
}: {
  orgId: string;
  records: RecordLike[];
  name: string;
  phone: string;
  setName: (name: string) => void;
  setPhone: (phone: string) => void;
  /** Leave the form and show an existing record. */
  onOpenRecord: (patientId: string) => void;
}) {
  const { user } = useAuth();
  const actor = user?.name ?? "Staff";
  const [draft, setDraft] = useState<AbhaDraft>(emptyAbhaDraft);
  const [drawer, setDrawer] = useState<"create" | "verify" | null>(null);

  const skip = (patch: Partial<AbhaDraft> = {}) => setDraft((d) => ({ ...d, ...patch, skipped: true }));

  const context: AbhaResultContext = {
    orgId,
    actor,
    records,
    onUseInForm: (profile, method) => {
      const { name: abhaName, ...fields } = recordFieldsFrom(profile);
      setDraft({ ...emptyAbhaDraft, ...fields, choice: { profile, method } });
      setName(abhaName);
      // Mobile stays editable, so keep a number staff already typed.
      if (!phone.trim()) setPhone(`+91 ${profile.mobile}`);
      setDrawer(null);
    },
    onLinked: (patientId) => {
      setDrawer(null);
      toast.success("ABHA linked to the existing record");
      onOpenRecord(patientId);
    },
    onOpenRecord: (patientId) => {
      setDrawer(null);
      onOpenRecord(patientId);
    },
    // "Continue without ABHA" from anywhere inside a drawer.
    onClose: () => {
      setDrawer(null);
      skip();
    },
  };

  return {
    draft,
    reset: () => setDraft(emptyAbhaDraft),
    locked: !!draft.choice,
    /** The extra record values to save with a new patient. */
    fields: () => ({
      gender: draft.gender || undefined,
      dateOfBirth: draft.dateOfBirth || undefined,
      address: draft.address || undefined,
      district: draft.district || undefined,
      state: draft.state || undefined,
      pinCode: draft.pinCode || undefined,
      abhaVerifyLater: draft.verifyLater || undefined,
    }),
    link: (patientId: string) => {
      if (!draft.choice) return;
      abdm
        .linkAbha(orgId, patientId, draft.choice.profile, draft.choice.method, actor)
        .catch((error) => toast.error(`Contact saved, but ABHA was not linked. ${error.message}`));
    },
    ui: (
      <div className="bg-surface border border-line rounded-xl shadow-xs p-4 space-y-4">
        <AbhaStep
          draft={draft}
          onCreate={() => setDrawer("create")}
          onVerify={() => setDrawer("verify")}
          onSkip={(skipped) => setDraft((d) => ({ ...d, skipped, verifyLater: skipped && d.verifyLater }))}
          onRemove={() => setDraft(emptyAbhaDraft)}
        />
        <AbdmPatientFields draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        {drawer === "create" && (
          <CreateAbhaDrawer
            context={context}
            patientName={name}
            onClose={() => setDrawer(null)}
            onSkipCreated={() => skip({ verifyLater: true })}
          />
        )}
        {drawer === "verify" && (
          <VerifyAbhaDrawer context={context} onClose={() => setDrawer(null)} onCreate={() => setDrawer("create")} />
        )}
      </div>
    ),
  };
}
