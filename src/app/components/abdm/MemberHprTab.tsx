import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Eye,
  FileCheck2,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import AbdmNotice from "./AbdmNotice";
import {
  abdm,
  formatHprStatusLabel,
  getM4SimScenario,
  getMemberHprRecord,
  isAdminAssistedHprEnabled,
  isHprProfileEligible,
  M4_CATEGORY_TYPES,
  M4_COLLEGES,
  M4_CONSENT_PLACEHOLDER,
  M4_COUNCILS,
  M4_DEGREES,
  M4_HPR_DECLARATION_PLACEHOLDER,
  M4_LANGUAGES,
  M4_NATIONALITIES,
  M4_NOT_WORKING_REASONS,
  M4_PROFESSIONAL_CATEGORIES,
  M4_SALUTATIONS,
  M4_STATES,
  M4_UNIVERSITIES,
  saveMemberHprRecord,
  setM4SimScenario,
  validateHprProfileStep,
  type HfrDirectoryFacility,
  type HprProfessionalProfile,
  type M4SimScenario,
  type MemberHprRecord,
} from "../../../lib/abdm";

interface MemberHprTabProps {
  orgId: string;
  memberId: string;
  memberName: string;
  memberRole?: string;
  memberCategory?: string;
  registrationNumber: string;
  onRegistrationNumberChange: (val: string) => void;
  isSelf: boolean;
  adminActorName?: string;
}

const INPUT_CLS =
  "w-full h-8 px-2.5 text-xs bg-surface border border-line rounded-lg text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500";
const LOCKED_CLS =
  "w-full h-8 px-2.5 text-xs bg-surface-subtle border border-line rounded-lg text-fg-muted flex items-center justify-between";
const LABEL_CLS = "block text-[11px] font-semibold text-fg-secondary mb-1";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;

function makeEmptyProfile(
  memberName: string,
  registrationNumber: string,
  category?: string
): HprProfessionalProfile {
  return {
    step: 1,
    salutation: "Dr.",
    lockedName: memberName || "",
    lockedKycAddress: "Verified via Aadhaar eKYC (read-only)",
    nationality: "Indian",
    languages: ["English", "Hindi"],
    fatherName: "",
    motherName: "",
    communicationAddress: "",
    photoDataUrl: "",
    category: category || "Doctor",
    categoryType: "Modern Medicine (Allopathy)",
    council: "National Medical Commission (NMC)",
    registrationNumber,
    registrationDate: "",
    registrationCertName: "",
    degree: "MBBS",
    qualificationCountry: "India",
    qualificationState: "Karnataka",
    college: M4_COLLEGES[0],
    university: M4_UNIVERSITIES[0],
    qualificationYear: "",
    qualificationCertName: "",
    namesDiffer: false,
    nameChangeProofName: "",
    currentlyWorking: true,
    notWorkingReason: "",
    employmentSector: "Private",
    govtProofFileName: "",
    govtProofSizeBytes: 0,
    placeOfWorkFacilityId: "",
    placeOfWorkFacilityName: "",
    declarationAgreed: false,
    status: "draft",
    updatedAt: new Date().toISOString(),
  };
}

export const MemberHprTab: React.FC<MemberHprTabProps> = ({
  orgId,
  memberId,
  memberName,
  memberRole,
  memberCategory,
  registrationNumber,
  onRegistrationNumberChange,
  isSelf,
  adminActorName,
}) => {
  const adminAssistEnabled = isAdminAssistedHprEnabled();
  const [assistedActive, setAssistedActive] = useState(false);
  const [record, setRecord] = useState<MemberHprRecord | null>(() =>
    getMemberHprRecord(orgId, memberId)
  );
  const [profile, setProfile] = useState<HprProfessionalProfile>(() => {
    const existing = getMemberHprRecord(orgId, memberId)?.profile;
    return existing
      ? { ...existing, registrationNumber }
      : makeEmptyProfile(memberName, registrationNumber, memberCategory || memberRole);
  });
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showPreview, setShowPreview] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // HPID link/create local ephemeral state (Aadhaar & OTP are NEVER stored or logged)
  const [hpidMode, setHpidMode] = useState<"create" | "link">("create");
  const [linkHpidVal, setLinkHpidVal] = useState("");
  const [consent, setConsent] = useState(false);
  const [aadhaar, setAadhaar] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [txnId, setTxnId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [mobile, setMobile] = useState("");
  const [hpidError, setHpidError] = useState<string | null>(null);

  // Place of work HFR search
  const [hfrQuery, setHfrQuery] = useState("");
  const [hfrResults, setHfrResults] = useState<HfrDirectoryFacility[]>([]);
  const [simScenario, setSimState] = useState<M4SimScenario>(() => getM4SimScenario());
  const [pendingSim, setPendingSim] = useState<M4SimScenario>(() => getM4SimScenario());

  useEffect(() => {
    const existing = getMemberHprRecord(orgId, memberId);
    setRecord(existing);
    setProfile(
      existing?.profile
        ? { ...existing.profile, registrationNumber }
        : makeEmptyProfile(memberName, registrationNumber, memberCategory || memberRole)
    );
    setStep(existing?.profile?.step || 1);
    setStepError(null);
    setHpidError(null);
    setAadhaar("");
    setOtp("");
    setTxnId(null);
    setShowPreview(false);
  }, [orgId, memberId, memberName, memberCategory, memberRole, registrationNumber]);

  const effectiveCategory = profile.category || memberCategory || memberRole || "";
  const eligibleForProfile = isHprProfileEligible(effectiveCategory);

  const handleApplySim = () => {
    setSimState(pendingSim);
    setM4SimScenario(pendingSim);
    toast.success(`Simulation applied: ${pendingSim.replace(/_/g, " ")}`);
  };

  const handleRequestOtp = async () => {
    setHpidError(null);
    setBusy(true);
    try {
      const res = await abdm.requestHpidOtp(aadhaar, captcha, consent);
      if (!res.ok) {
        setHpidError((res as { ok: false; message: string }).message);
        return;
      }
      setTxnId(res.txnId);
      toast.success("OTP sent to Aadhaar-linked mobile.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!txnId) return;
    setHpidError(null);
    setBusy(true);
    try {
      const res = await abdm.verifyHpidOtpAndCreate(
        orgId,
        memberId,
        txnId,
        otp,
        mobile,
        memberName
      );
      if (!res.ok) {
        setHpidError((res as { ok: false; message: string }).message);
        return;
      }
      setAadhaar("");
      setOtp("");
      setTxnId(null);
      setRecord(res.record);
      if (!isSelf) {
        abdm
          .recordHprAudit(orgId, adminActorName || "Admin", "hpr.admin_assisted_hpid_create", `${memberName} (${memberId})`)
          .catch(() => {});
      }
      toast.success(`HPID linked: ${res.record.hpid}`);
    } finally {
      setBusy(false);
    }
  };

  const handleLinkExisting = async () => {
    setHpidError(null);
    setBusy(true);
    try {
      const res = await abdm.linkExistingHpid(orgId, memberId, linkHpidVal, memberName);
      if (!res.ok) {
        setHpidError((res as { ok: false; message: string }).message);
        return;
      }
      setRecord(res.record);
      if (!isSelf) {
        abdm
          .recordHprAudit(orgId, adminActorName || "Admin", "hpr.admin_assisted_hpid_link", `${memberName} (${memberId})`)
          .catch(() => {});
      }
      toast.success(`HPID linked: ${res.record.hpid}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = () => {
    const syncedProfile: HprProfessionalProfile = {
      ...profile,
      step,
      registrationNumber,
      updatedAt: new Date().toISOString(),
    };
    const nextRec: MemberHprRecord = {
      memberId,
      hpid: record?.hpid,
      hpidLinkedAt: record?.hpidLinkedAt,
      hprId: record?.hprId,
      hprStatus: record?.hprStatus === "verified" ? "verified" : "draft",
      profile: syncedProfile,
      updatedAt: new Date().toISOString(),
    };
    const saved = saveMemberHprRecord(orgId, nextRec);
    setRecord(saved);
    if (!isSelf) {
      abdm
        .recordHprAudit(orgId, adminActorName || "Admin", "hpr.admin_saved_draft", `${memberName} (${memberId})`)
        .catch(() => {});
    }
    toast.success("HPR profile draft saved.");
  };

  const handleNextStep = () => {
    const syncedProfile = { ...profile, registrationNumber };
    const err = validateHprProfileStep(syncedProfile, step);
    setStepError(err);
    if (err) return;
    handleSaveDraft();
    if (step < 3) setStep((s) => (s + 1) as 1 | 2 | 3);
  };

  const handleSearchPlaceOfWork = async () => {
    const res = await abdm.searchHfrFacilities(orgId, { name: hfrQuery.trim() || undefined });
    if (res.ok) {
      setHfrResults(res.results);
    } else {
      setHfrResults([]);
    }
  };

  const handleSubmitProfile = async () => {
    const syncedProfile: HprProfessionalProfile = {
      ...profile,
      step: 3,
      registrationNumber,
      updatedAt: new Date().toISOString(),
    };
    const err = validateHprProfileStep(syncedProfile, 3);
    setStepError(err);
    if (err) return;
    setBusy(true);
    try {
      const res = await abdm.submitHprProfessionalProfile(orgId, memberId, syncedProfile, isSelf);
      if (!res.ok) {
        toast.error((res as { ok: false; message: string }).message);
        return;
      }
      setRecord(res.record);
      setShowPreview(false);
      toast.success(
        res.record.hprStatus === "verified"
          ? "HPR professional profile verified."
          : "HPR profile submitted."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {import.meta.env.DEV && (
        <div className="flex items-center justify-end gap-1.5 flex-wrap">
          <span className="text-[11px] font-medium text-fg-muted">
            Simulate:
          </span>
          <select
            aria-label="DEV Simulate M4 HPR"
            value={pendingSim}
            onChange={(e) => setPendingSim(e.target.value as M4SimScenario)}
            className="h-7 px-2 text-[11px] bg-surface border border-line rounded-md text-fg"
          >
            <option value="default">Default (auto)</option>
            <option value="wrong_otp">Wrong OTP</option>
            <option value="expired_otp">Expired OTP</option>
            <option value="hpid_exists">HPID already exists</option>
            <option value="hpr_submitted">HPR profile submitted</option>
            <option value="hpr_verified">HPR profile verified</option>
          </select>
          <button
            type="button"
            onClick={handleApplySim}
            aria-label="Apply simulation"
            title="Apply simulation"
            className={`h-7 w-7 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
              pendingSim !== simScenario
                ? "bg-primary-500 text-white border-primary-500 hover:bg-primary-600"
                : "bg-surface text-emerald-600 border-line hover:bg-surface-subtle"
            }`}
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ADMIN VIEW WHEN NOT SELF & NOT STARTED */}
      {!isSelf && !assistedActive && (
        <div className="space-y-3">
          <div className="border border-line rounded-xl p-4 bg-surface space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-fg">HPR Status Summary</span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-line bg-surface-subtle">
                {formatHprStatusLabel(record?.hprStatus)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <div className="text-[11px] text-fg-muted">HPID</div>
                <div className="font-semibold text-fg">{record?.hpid || "Not linked"}</div>
              </div>
              <div>
                <div className="text-[11px] text-fg-muted">HPR ID</div>
                <div className="font-semibold text-fg">{record?.hprId || "—"}</div>
              </div>
              <div>
                <div className="text-[11px] text-fg-muted">Professional Registration No.</div>
                <div className="font-semibold text-fg">{registrationNumber || "—"}</div>
              </div>
            </div>
            {adminAssistEnabled && (
              <div className="pt-2 border-t border-line-subtle flex items-center justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setAssistedActive(true);
                    abdm
                      .recordHprAudit(
                        orgId,
                        adminActorName || "Admin",
                        "hpr.admin_assisted_start",
                        `${memberName} (${memberId})`
                      )
                      .catch(() => {});
                  }}
                >
                  Start with member
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SELF VIEW OR ADMIN-ASSISTED VIEW */}
      {(isSelf || (adminAssistEnabled && assistedActive)) && (
        <>
          {!isSelf && !record?.hpid && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 font-medium">
              Ask {memberName || "this team member"} to enter their Aadhaar, give consent and enter the OTP themselves.
            </div>
          )}
          {/* Section 1: HPID Link / Create */}
          <div className="border border-line rounded-xl p-4 bg-surface space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-primary-600" />
                <span className="text-xs font-bold text-fg">Healthcare Professionals ID (HPID)</span>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-line bg-surface-subtle">
                {formatHprStatusLabel(record?.hpid ? record.hprStatus : "not_linked")}
              </span>
            </div>

            {record?.hpid ? (
              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-3 flex items-center justify-between gap-2 flex-wrap">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>{record.hpid}</span>
                  </div>
                  {record.hprId && (
                    <div className="text-[11px] text-emerald-800">HPR ID: {record.hprId}</div>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRecord((r) => (r ? { ...r, hpid: undefined } : null))}
                >
                  Change HPID
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant={hpidMode === "create" ? "primary" : "outline"}
                    size="sm"
                    onClick={() => {
                      setHpidError(null);
                      setHpidMode("create");
                    }}
                  >
                    Create HPID via Aadhaar
                  </Button>
                  <Button
                    variant={hpidMode === "link" ? "primary" : "outline"}
                    size="sm"
                    onClick={() => {
                      setHpidError(null);
                      setHpidMode("link");
                    }}
                  >
                    Link Existing HPID
                  </Button>
                </div>

                <AbdmNotice problem={hpidError ? { message: hpidError } : null} />

                {hpidMode === "link" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className={LABEL_CLS}>HPID (e.g. dr.sharma@hpr.abdm) *</label>
                      <input
                        type="text"
                        value={linkHpidVal}
                        onChange={(e) => setLinkHpidVal(e.target.value)}
                        placeholder="dr.sharma@hpr.abdm"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                      <Button variant="primary" size="sm" disabled={busy} onClick={handleLinkExisting}>
                        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                        <span>Link HPID</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-surface-subtle p-3 border border-line space-y-2">
                      <p className="text-[11px] text-fg-secondary leading-relaxed">
                        {M4_CONSENT_PLACEHOLDER}
                      </p>
                      <label className="flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={(e) => setConsent(e.target.checked)}
                        />
                        <span>I give consent for Aadhaar authentication *</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_CLS}>Aadhaar Number (never stored) *</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={12}
                          value={aadhaar}
                          onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
                          placeholder="12-digit Aadhaar"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Captcha (enter &quot;ABDM7&quot;) *</label>
                        <input
                          type="text"
                          value={captcha}
                          onChange={(e) => setCaptcha(e.target.value)}
                          placeholder="Type ABDM7"
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>

                    {!txnId ? (
                      <div className="flex justify-end">
                        <Button variant="primary" size="sm" disabled={busy} onClick={handleRequestOtp}>
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          <span>Send Aadhaar OTP</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-line-subtle pt-3">
                        <div>
                          <label className={LABEL_CLS}>OTP *</label>
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            placeholder="6-digit OTP (never stored)"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Mobile Number *</label>
                          <input
                            type="tel"
                            maxLength={10}
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                            placeholder="10-digit mobile"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div className="sm:col-span-2 flex justify-end">
                          <Button variant="primary" size="sm" disabled={busy} onClick={handleVerifyOtp}>
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                            <span>Verify OTP &amp; Create HPID</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Professional Profile (Doctors, Nurses, Pharmacists only) */}
          {!eligibleForProfile ? (
            <div className="rounded-xl border border-line bg-surface-subtle/50 p-3 text-xs text-fg-secondary">
              Only Doctors, Nurses, and Pharmacists complete the 3-step HPR Professional Profile. Other staff members only need an HPID linked above.
            </div>
          ) : (
            <div className="border border-line rounded-xl p-4 bg-surface space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="text-xs font-bold text-fg">HPR Professional Profile</div>
                  <div className="text-[11px] text-fg-muted">
                    {record?.hprId ? `HPR ID: ${record.hprId}` : "Complete all 3 steps and submit to HPR"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleSaveDraft}>
                    Save draft
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowPreview((p) => !p)}>
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showPreview ? "Hide preview" : "Preview"}</span>
                  </Button>
                </div>
              </div>

              {showPreview ? (
                <div className="rounded-xl border border-line bg-surface-subtle/50 p-4 space-y-3 text-xs">
                  <div className="font-bold text-fg">HPR Profile Preview</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div><span className="text-fg-muted">Name:</span> {profile.salutation} {profile.lockedName}</div>
                    <div><span className="text-fg-muted">Category:</span> {profile.category}</div>
                    <div><span className="text-fg-muted">Council:</span> {profile.council}</div>
                    <div><span className="text-fg-muted">Registration No.:</span> {registrationNumber || "—"}</div>
                    <div><span className="text-fg-muted">Degree:</span> {profile.degree} ({profile.qualificationYear})</div>
                    <div><span className="text-fg-muted">Place of Work:</span> {profile.placeOfWorkFacilityName || "—"}</div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="primary" size="sm" disabled={busy} onClick={handleSubmitProfile}>
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCheck2 className="w-3.5 h-3.5" />}
                      <span>Submit to HPR</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Stepper */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { num: 1, label: "1. Personal" },
                      { num: 2, label: "2. Registration" },
                      { num: 3, label: "3. Work" },
                    ].map((s) => (
                      <button
                        key={s.num}
                        type="button"
                        onClick={() => {
                          setStepError(null);
                          setStep(s.num as 1 | 2 | 3);
                        }}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left cursor-pointer ${
                          step === s.num
                            ? "border-primary-500 bg-primary-50/50 text-primary-700"
                            : "border-line bg-surface text-fg-secondary"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {stepError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 font-medium">
                      {stepError}
                    </div>
                  )}

                  {/* STEP 1: PERSONAL */}
                  {step === 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_CLS}>Salutation *</label>
                        <select
                          value={profile.salutation}
                          onChange={(e) => setProfile((p) => ({ ...p, salutation: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_SALUTATIONS.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Full Name (KYC locked)</label>
                        <div className={LOCKED_CLS}>
                          <span>{profile.lockedName}</span>
                          <Lock className="w-3 h-3 text-fg-subtle" />
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLS}>KYC Address (locked)</label>
                        <div className={LOCKED_CLS}>
                          <span>{profile.lockedKycAddress}</span>
                          <Lock className="w-3 h-3 text-fg-subtle" />
                        </div>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Nationality *</label>
                        <select
                          value={profile.nationality}
                          onChange={(e) => setProfile((p) => ({ ...p, nationality: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_NATIONALITIES.map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Languages Spoken *</label>
                        <div className="flex flex-wrap gap-1.5">
                          {M4_LANGUAGES.map((lang) => {
                            const active = profile.languages.includes(lang);
                            return (
                              <button
                                key={lang}
                                type="button"
                                onClick={() =>
                                  setProfile((p) => ({
                                    ...p,
                                    languages: active
                                      ? p.languages.filter((x) => x !== lang)
                                      : [...p.languages, lang],
                                  }))
                                }
                                className={`px-2 py-0.5 rounded text-[11px] font-medium border cursor-pointer ${
                                  active
                                    ? "bg-primary-500 text-white border-primary-500"
                                    : "bg-surface text-fg-secondary border-line"
                                }`}
                              >
                                {lang}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Father&apos;s Name (optional)</label>
                        <input
                          type="text"
                          value={profile.fatherName ?? ""}
                          onChange={(e) => setProfile((p) => ({ ...p, fatherName: e.target.value }))}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Mother&apos;s Name (optional)</label>
                        <input
                          type="text"
                          value={profile.motherName ?? ""}
                          onChange={(e) => setProfile((p) => ({ ...p, motherName: e.target.value }))}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Communication Address (optional)</label>
                        <input
                          type="text"
                          value={profile.communicationAddress ?? ""}
                          onChange={(e) => setProfile((p) => ({ ...p, communicationAddress: e.target.value }))}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Profile Photo (optional)</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setProfile((p) => ({ ...p, photoDataUrl: f.name }));
                          }}
                          className="text-[11px] text-fg-secondary"
                        />
                      </div>
                    </div>
                  )}

                  {/* STEP 2: REGISTRATION */}
                  {step === 2 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_CLS}>Category *</label>
                        <select
                          value={profile.category}
                          onChange={(e) => setProfile((p) => ({ ...p, category: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_PROFESSIONAL_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Category Type *</label>
                        <select
                          value={profile.categoryType}
                          onChange={(e) => setProfile((p) => ({ ...p, categoryType: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {(M4_CATEGORY_TYPES[profile.category] || M4_CATEGORY_TYPES.Doctor).map((ct) => (
                            <option key={ct} value={ct}>{ct}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Council *</label>
                        <select
                          value={profile.council}
                          onChange={(e) => setProfile((p) => ({ ...p, council: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_COUNCILS.map((co) => (
                            <option key={co} value={co}>{co}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Professional Registration Number *</label>
                        <input
                          type="text"
                          value={registrationNumber}
                          onChange={(e) => onRegistrationNumberChange(e.target.value)}
                          placeholder="Reused from Personal Info"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Registration Date *</label>
                        <input
                          type="date"
                          value={profile.registrationDate}
                          onChange={(e) => setProfile((p) => ({ ...p, registrationDate: e.target.value }))}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Registration Certificate *</label>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setProfile((p) => ({ ...p, registrationCertName: f.name }));
                          }}
                          className="text-[11px] text-fg-secondary"
                        />
                        {profile.registrationCertName && (
                          <p className="text-[10px] text-fg-muted mt-0.5">{profile.registrationCertName}</p>
                        )}
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Degree *</label>
                        <select
                          value={profile.degree}
                          onChange={(e) => setProfile((p) => ({ ...p, degree: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_DEGREES.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>State *</label>
                        <select
                          value={profile.qualificationState}
                          onChange={(e) => setProfile((p) => ({ ...p, qualificationState: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_STATES.map((st) => (
                            <option key={st.code} value={st.name}>{st.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>College *</label>
                        <select
                          value={profile.college}
                          onChange={(e) => setProfile((p) => ({ ...p, college: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_COLLEGES.map((col) => (
                            <option key={col} value={col}>{col}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>University *</label>
                        <select
                          value={profile.university}
                          onChange={(e) => setProfile((p) => ({ ...p, university: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          {M4_UNIVERSITIES.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Passing Year *</label>
                        <input
                          type="text"
                          maxLength={4}
                          value={profile.qualificationYear}
                          onChange={(e) =>
                            setProfile((p) => ({
                              ...p,
                              qualificationYear: e.target.value.replace(/\D/g, "").slice(0, 4),
                            }))
                          }
                          placeholder="e.g. 2018"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Degree Certificate *</label>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setProfile((p) => ({ ...p, qualificationCertName: f.name }));
                          }}
                          className="text-[11px] text-fg-secondary"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-2">
                        <label className="flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                          <input
                            type="checkbox"
                            checked={profile.namesDiffer}
                            onChange={(e) => setProfile((p) => ({ ...p, namesDiffer: e.target.checked }))}
                          />
                          <span>Name on certificate differs from Aadhaar KYC name</span>
                        </label>
                        {profile.namesDiffer && (
                          <div>
                            <label className={LABEL_CLS}>Name-change Proof *</label>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) setProfile((p) => ({ ...p, nameChangeProofName: f.name }));
                              }}
                              className="text-[11px] text-fg-secondary"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: WORK */}
                  {step === 3 && (
                    <div className="space-y-3">
                      <label className="flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={profile.currentlyWorking}
                          onChange={(e) =>
                            setProfile((p) => ({ ...p, currentlyWorking: e.target.checked }))
                          }
                        />
                        <span>Currently working</span>
                      </label>

                      {!profile.currentlyWorking ? (
                        <div>
                          <label className={LABEL_CLS}>Reason for not working *</label>
                          <select
                            value={profile.notWorkingReason ?? ""}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, notWorkingReason: e.target.value }))
                            }
                            className={INPUT_CLS}
                          >
                            <option value="">Select reason</option>
                            {M4_NOT_WORKING_REASONS.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className={LABEL_CLS}>Sector *</label>
                            <select
                              value={profile.employmentSector}
                              onChange={(e) =>
                                setProfile((p) => ({
                                  ...p,
                                  employmentSector: e.target.value as any,
                                }))
                              }
                              className={INPUT_CLS}
                            >
                              <option value="Private">Private</option>
                              <option value="Government">Government</option>
                              <option value="Both">Both</option>
                            </select>
                          </div>

                          {(profile.employmentSector === "Government" ||
                            profile.employmentSector === "Both") && (
                            <div>
                              <label className={LABEL_CLS}>Government Work Proof (max 5 MB) *</label>
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  if (f.size > MAX_PROOF_BYTES) {
                                    setStepError("Government proof file must be 5 MB or smaller.");
                                    return;
                                  }
                                  setProfile((p) => ({
                                    ...p,
                                    govtProofFileName: f.name,
                                    govtProofSizeBytes: f.size,
                                  }));
                                }}
                                className="text-[11px] text-fg-secondary"
                              />
                            </div>
                          )}

                          <div className="sm:col-span-2 space-y-2">
                            <label className={LABEL_CLS}>Place of Work (Search HFR) *</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={hfrQuery}
                                onChange={(e) => setHfrQuery(e.target.value)}
                                placeholder="Search hospital or clinic in HFR..."
                                className={INPUT_CLS}
                              />
                              <Button variant="outline" size="sm" onClick={handleSearchPlaceOfWork}>
                                <Search className="w-3.5 h-3.5" />
                                <span>Search</span>
                              </Button>
                            </div>
                            {profile.placeOfWorkFacilityName && (
                              <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  Selected: {profile.placeOfWorkFacilityName} ({profile.placeOfWorkFacilityId})
                                </span>
                              </div>
                            )}
                            {hfrResults.length > 0 && (
                              <div className="space-y-1 max-h-36 overflow-y-auto border border-line rounded-lg p-2">
                                {hfrResults.map((r) => (
                                  <button
                                    key={r.facilityId}
                                    type="button"
                                    onClick={() => {
                                      setProfile((p) => ({
                                        ...p,
                                        placeOfWorkFacilityName: r.name,
                                        placeOfWorkFacilityId: r.facilityId,
                                      }));
                                      setHfrResults([]);
                                    }}
                                    className="w-full text-left px-2 py-1.5 rounded hover:bg-surface-subtle text-xs flex items-center justify-between cursor-pointer"
                                  >
                                    <span className="font-medium text-fg">{r.name}</span>
                                    <span className="text-[10px] font-mono text-fg-muted">{r.facilityId}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="rounded-lg bg-surface-subtle p-3 border border-line space-y-2">
                        <p className="text-[11px] text-fg-secondary leading-relaxed">
                          {M4_HPR_DECLARATION_PLACEHOLDER}
                        </p>
                        <label className={`flex items-center gap-2 text-xs font-semibold text-fg ${isSelf ? "cursor-pointer" : "opacity-60 cursor-not-allowed"}`}>
                          <input
                            type="checkbox"
                            disabled={!isSelf}
                            checked={isSelf ? profile.declarationAgreed : false}
                            onChange={(e) =>
                              isSelf && setProfile((p) => ({ ...p, declarationAgreed: e.target.checked }))
                            }
                          />
                          <span>I accept the HPR declaration *</span>
                        </label>
                        {!isSelf && (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                            Only {memberName || "this team member"} can accept the declaration and submit from My HPR.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-line-subtle">
                    <div>
                      {step > 1 && (
                        <Button variant="outline" size="sm" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                          Back
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleSaveDraft}>
                        Save draft
                      </Button>
                      {step < 3 ? (
                        <Button variant="primary" size="sm" onClick={handleNextStep}>
                          Next step
                        </Button>
                      ) : isSelf ? (
                        <Button variant="primary" size="sm" disabled={busy} onClick={handleSubmitProfile}>
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          <span>Submit to HPR</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
