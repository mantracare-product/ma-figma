import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import AbdmNotice from "./AbdmNotice";
import {
  abdm,
  confirmFoundFacility,
  getFacilityRegistration,
  getM4SimScenario,
  getMemberHprRecord,
  isValidPatientDisplayName,
  M4_HPR_EVENT,
  M4_ADDRESS_PROOF_TYPES,
  M4_CENTRAL_SUBTYPES,
  M4_FACILITY_DECLARATION_PLACEHOLDER,
  M4_FACILITY_TYPES,
  M4_GOV_SUBTYPES,
  M4_OPERATIONAL_STATUSES,
  M4_OWNERSHIPS,
  M4_PROGRAMME_IDS,
  M4_SERVICE_TYPES,
  M4_SPECIALITIES,
  M4_STATES,
  M4_SYSTEMS_OF_MEDICINE,
  M4_WORKING_DAYS,
  saveFacilityRegistrationDraft,
  setM4SimScenario,
  validateFacilityStep,
  type FacilityRegistrationDraft,
  type HfrDirectoryFacility,
  type M4SimScenario,
} from "../../../lib/abdm";
import { useAuth } from "../../context/AuthContext";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import MemberHprDrawer from "./MemberHprDrawer";

export interface OrgLocationOption {
  id: string;
  name: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  email?: string;
  workingDays?: string[];
  openingHours?: string;
}

interface FacilityLinkDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  /** Provided when continuing/editing/checking status of a specific registration card; omitted when clicking "Add facility". */
  locationName?: string;
  initialView?: "search" | "register" | "status";
  availableLocations: OrgLocationOption[];
  usedLocations: string[];
  onChanged?: (updated: {
    location: string;
    locationId?: string;
    facilityId?: string;
    patientDisplayName?: string;
    hipLinked?: boolean;
    hiuLinked?: boolean;
    hipError?: string;
    hiuError?: string;
  }) => void;
  onOpenTeam?: () => void;
}

const INPUT_CLS =
  "w-full h-8 px-2.5 text-xs bg-surface border border-line rounded-lg text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500";
const LABEL_CLS = "block text-[11px] font-semibold text-fg-secondary mb-1";

function createBlankDraft(locationName: string): FacilityRegistrationDraft {
  return {
    location: locationName,
    step: 1,
    name: locationName,
    operationalStatus: "Functional",
    addressLine1: "",
    addressLine2: "",
    state: "",
    district: "",
    subDistrict: "",
    pincode: "",
    latitude: "",
    longitude: "",
    workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    openingHours: "09:00 - 18:00",
    addressProofType: "",
    addressProofFileName: "",
    publicMobile: "",
    publicEmail: "",
    ownership: "Private",
    govSubtype: "",
    centralSubtype: "",
    systemOfMedicine: "Allopathy",
    facilityType: "Clinic",
    facilitySubtype: "",
    serviceTypes: ["Outpatient (OPD)"],
    offersSpecialities: false,
    specialities: [],
    programmeIds: [],
    totalBeds: 0,
    totalVentilators: 0,
    icuBeds: 0,
    generalBeds: 0,
    dentalChairs: 0,
    declarationAgreed: false,
    status: "draft",
    patientDisplayName: locationName.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 15),
    updatedAt: new Date().toISOString(),
  };
}

export const FacilityLinkDrawer: React.FC<FacilityLinkDrawerProps> = ({
  isOpen,
  onClose,
  orgId,
  locationName,
  initialView = "search",
  availableLocations,
  usedLocations,
  onChanged,
  onOpenTeam,
}) => {
  const { user } = useAuth();
  const [view, setView] = useState<"search" | "register" | "status">(initialView);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pickedLocation, setPickedLocation] = useState<string>(locationName ?? "");
  const [draft, setDraft] = useState<FacilityRegistrationDraft>(() =>
    createBlankDraft(locationName ?? "")
  );
  const [stepError, setStepError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Search state
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [searchOwnership, setSearchOwnership] = useState("");
  const [searchState, setSearchState] = useState("");
  const [searchDistrict, setSearchDistrict] = useState("");
  const [searchResults, setSearchResults] = useState<HfrDirectoryFacility[] | null>(null);
  const [selectedHfr, setSelectedHfr] = useState<HfrDirectoryFacility | null>(null);
  const [foundDisplayName, setFoundDisplayName] = useState("");

  // Simulation state (dev builds only)
  const [simScenario, setSimState] = useState<M4SimScenario>(() => getM4SimScenario());
  const [pendingSim, setPendingSim] = useState<M4SimScenario>(() => getM4SimScenario());

  const usedSet = useMemo(
    () => new Set(usedLocations.map((l) => l.trim().toLowerCase())),
    [usedLocations]
  );

  const currentMemberId = useMemo(() => {
    const members = getStoredTeamMembers();
    const match = members.find(
      (m) => m.email?.toLowerCase() === user?.email?.toLowerCase() || m.name === user?.name
    );
    return String(match?.id ?? user?.email ?? "TM-CURRENT");
  }, [user]);

  const [hprTick, setHprTick] = useState(0);
  const [hprDrawerOpen, setHprDrawerOpen] = useState(false);

  useEffect(() => {
    const onHpr = () => setHprTick((t) => t + 1);
    window.addEventListener(M4_HPR_EVENT, onHpr);
    return () => window.removeEventListener(M4_HPR_EVENT, onHpr);
  }, []);

  const currentHpr = useMemo(
    () => getMemberHprRecord(orgId, currentMemberId),
    [orgId, currentMemberId, isOpen, hprTick]
  );
  const hasHpid = Boolean(currentHpr?.hpid || currentHpr?.hprId);

  useEffect(() => {
    if (!isOpen) return;
    const targetLoc = locationName ?? "";
    const saved = targetLoc ? getFacilityRegistration(orgId, targetLoc) : null;
    const nextDraft = saved
      ? saved
      : targetLoc
      ? applyLocationToDraft(createBlankDraft(targetLoc), targetLoc)
      : createBlankDraft("");
    setPickedLocation(targetLoc);
    setDraft(nextDraft);
    setView(initialView);
    setStep(saved?.status === "rejected" ? 1 : nextDraft.step || 1);
    setStepError(null);
    setActionError(null);
    setSearchId("");
    setSearchName(targetLoc);
    setSearchOwnership("");
    setSearchState("");
    setSearchDistrict("");
    setSearchResults(null);
    setSelectedHfr(null);
    setFoundDisplayName("");
    const currentSim = getM4SimScenario();
    setSimState(currentSim);
    setPendingSim(currentSim);
  }, [isOpen, orgId, locationName, initialView]);

  const districtOptions = useMemo(() => {
    const st = M4_STATES.find((s) => s.name === draft.state);
    return st?.districts ?? [];
  }, [draft.state]);

  const subDistrictOptions = useMemo(() => {
    const dist = districtOptions.find((d) => d.name === draft.district);
    return dist?.subDistricts ?? [];
  }, [districtOptions, draft.district]);

  const searchDistrictOptions = useMemo(() => {
    const st = M4_STATES.find((s) => s.name === searchState);
    return st?.districts ?? [];
  }, [searchState]);

  const facilitySubtypes = useMemo(() => {
    return M4_FACILITY_TYPES[draft.facilityType] ?? [];
  }, [draft.facilityType]);

  const selectedLocObj = useMemo(
    () => availableLocations.find((l) => l.name === pickedLocation),
    [availableLocations, pickedLocation]
  );

  const handleSimChange = (next: M4SimScenario) => {
    setSimState(next);
    setM4SimScenario(next);
  };

  const handleSearch = async () => {
    setActionError(null);
    setSelectedHfr(null);
    setBusy(true);
    try {
      const res = await abdm.searchHfrFacilities(orgId, {
        facilityId: searchId.trim() || undefined,
        name: searchName.trim() || undefined,
        ownership: searchOwnership || undefined,
        state: searchState || undefined,
        district: searchDistrict.trim() || undefined,
      });
      if (!res.ok) {
        setSearchResults([]);
        setActionError((res as { ok: false; message: string }).message);
      } else {
        setSearchResults(res.results);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFoundFacility = async () => {
    if (!selectedHfr) return;
    if (!pickedLocation.trim()) {
      setActionError("Select the MantraAssist location this facility belongs to.");
      return;
    }
    if (!locationName && usedSet.has(pickedLocation.trim().toLowerCase())) {
      setActionError("That location already has a facility. Choose another location.");
      return;
    }
    const cleanDisplay = foundDisplayName.trim();
    if (!isValidPatientDisplayName(cleanDisplay)) {
      setActionError(
        "Enter 'Name shown to patients' (1–15 characters, letters, numbers and spaces only)."
      );
      return;
    }
    setActionError(null);
    setBusy(true);
    try {
      const confirmed = confirmFoundFacility(orgId, pickedLocation, selectedHfr);
      const linkRes = await abdm.linkBothFacilityRoles(orgId, pickedLocation, cleanDisplay);
      if (linkRes.hipError || linkRes.hiuError) {
        const parts = [linkRes.hipError, linkRes.hiuError].filter(Boolean);
        toast.warning(`Facility saved, but linking had an issue: ${parts.join(" ")}`);
      } else {
        toast.success(`Facility ${selectedHfr.facilityId} saved and linked as HIP & HIU.`);
      }
      onChanged?.({
        location: pickedLocation,
        locationId: selectedLocObj?.id,
        facilityId: confirmed.facilityId,
        patientDisplayName: cleanDisplay,
        hipLinked: linkRes.draft.hipLinked,
        hiuLinked: linkRes.draft.hiuLinked,
        hipError: linkRes.hipError,
        hiuError: linkRes.hiuError,
      });
      onClose();
    } catch (e: any) {
      setActionError(e?.message || "Could not save facility.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = () => {
    if (!pickedLocation.trim()) {
      setStepError("Select a MantraAssist location first.");
      return;
    }
    const saved = saveFacilityRegistrationDraft(orgId, {
      ...draft,
      location: pickedLocation,
      step,
    });
    setDraft(saved);
    toast.success("Facility registration draft saved.");
    onChanged?.({
      location: pickedLocation,
      locationId: selectedLocObj?.id,
      facilityId: saved.facilityId,
      patientDisplayName: saved.patientDisplayName,
    });
  };

  const handleNextStep = () => {
    if (!pickedLocation.trim()) {
      setStepError("Select a MantraAssist location first.");
      return;
    }
    const draftWithLoc = { ...draft, location: pickedLocation };
    const err = validateFacilityStep(draftWithLoc, step);
    setStepError(err);
    if (err) return;
    const nextStep = (step < 3 ? step + 1 : 3) as 1 | 2 | 3;
    saveFacilityRegistrationDraft(orgId, { ...draftWithLoc, step: nextStep });
    setDraft(draftWithLoc);
    setStep(nextStep);
  };

  const handleSubmitRegistration = async () => {
    if (!pickedLocation.trim()) {
      setStepError("Select a MantraAssist location first.");
      return;
    }
    const draftWithLoc = { ...draft, location: pickedLocation };
    const err = validateFacilityStep(draftWithLoc, 3);
    setStepError(err);
    if (err) return;
    setBusy(true);
    setActionError(null);
    try {
      const res = await abdm.submitFacilityRegistration(orgId, draftWithLoc, hasHpid);
      if (!res.ok) {
        setActionError((res as { ok: false; message: string }).message);
        return;
      }
      setDraft(res.draft);
      toast.success(
        res.draft.status === "approved"
          ? `HFR Registration approved (${res.draft.facilityId}).`
          : res.draft.status === "rejected"
          ? "HFR Registration rejected."
          : `Submitted to HFR (${res.draft.trackingId}).`
      );
      onChanged?.({
        location: pickedLocation,
        locationId: selectedLocObj?.id,
        facilityId: res.draft.facilityId,
        patientDisplayName: res.draft.patientDisplayName,
      });
      if (res.draft.status === "approved") {
        onClose();
      } else {
        setView("status");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckSubmittedStatus = async (overrideSim?: M4SimScenario) => {
    const sim = overrideSim ?? (pendingSim !== "default" ? pendingSim : getM4SimScenario());
    if (sim === "facility_approved" && draft.status === "submitted") {
      const approved = saveFacilityRegistrationDraft(orgId, {
        ...draft,
        status: "approved",
        facilityId: draft.facilityId || `IN07${Math.floor(10000000 + Math.random() * 89999999)}`,
      });
      const disp = (
        approved.patientDisplayName ||
        approved.location.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 15)
      ).trim();
      const linkRes = await abdm.linkBothFacilityRoles(orgId, approved.location, disp);
      setDraft(linkRes.draft);
      toast.success(`HFR Registration approved (${approved.facilityId}).`);
      onChanged?.({
        location: approved.location,
        locationId: selectedLocObj?.id,
        facilityId: approved.facilityId,
        patientDisplayName: disp,
        hipLinked: linkRes.draft.hipLinked,
        hiuLinked: linkRes.draft.hiuLinked,
        hipError: linkRes.hipError,
        hiuError: linkRes.hiuError,
      });
      onClose();
      return;
    }
    if (sim === "facility_rejected" && draft.status === "submitted") {
      const rejected = saveFacilityRegistrationDraft(orgId, {
        ...draft,
        status: "rejected",
        rejectionReason:
          "Simulated ABDM rejection: Address proof image unclear. Please update and resubmit.",
      });
      setDraft(rejected);
      toast.error("HFR Registration rejected.");
      onChanged?.({ location: rejected.location });
      return;
    }
    if (!overrideSim) {
      toast.info(`Current status: ${draft.status} (${draft.trackingId || "pending"}).`);
    }
  };

  const applyLocationToDraft = (
    base: FacilityRegistrationDraft,
    locName: string
  ): FacilityRegistrationDraft => {
    const locObj = availableLocations.find((l) => l.name === locName);
    const matchedState = locObj?.state
      ? M4_STATES.find((s) => s.name.toLowerCase() === locObj.state!.toLowerCase())
      : undefined;
    const matchedDistrict =
      matchedState && locObj?.city
        ? matchedState.districts.find(
            (d) =>
              d.name.toLowerCase() === locObj.city!.toLowerCase() ||
              d.name.toLowerCase().includes(locObj.city!.toLowerCase())
          )
        : undefined;
    return {
      ...base,
      location: locName,
      name: locName || base.name,
      addressLine1: locObj?.address ?? "",
      state: matchedState?.name ?? "",
      district: matchedDistrict?.name ?? "",
      subDistrict: "",
      pincode: locObj?.zip ?? "",
      workingDays:
        locObj?.workingDays && locObj.workingDays.length > 0
          ? locObj.workingDays
          : base.workingDays,
      openingHours: locObj?.openingHours ?? base.openingHours,
      publicMobile: locObj?.phone ?? base.publicMobile,
      publicEmail: locObj?.email ?? base.publicEmail,
      patientDisplayName: locName.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 15),
    };
  };

  const renderLocationPicker = (locked: boolean) => (
    <div>
      <label className={LABEL_CLS}>MantraAssist Location *</label>
      <select
        value={pickedLocation}
        disabled={locked}
        onChange={(e) => {
          const val = e.target.value;
          setPickedLocation(val);
          setDraft((d) => applyLocationToDraft(d, val));
        }}
        className={INPUT_CLS}
      >
        <option value="">Select location</option>
        {availableLocations.map((loc) => {
          const isUsed = usedSet.has(loc.name.trim().toLowerCase()) && loc.name !== locationName;
          return (
            <option key={loc.id} value={loc.name} disabled={isUsed}>
              {loc.name}
              {isUsed ? " (Already used)" : ""}
            </option>
          );
        })}
      </select>
    </div>
  );

  const handleApplySim = async () => {
    setSimState(pendingSim);
    setM4SimScenario(pendingSim);
    if (
      draft.status === "submitted" &&
      (pendingSim === "facility_approved" || pendingSim === "facility_rejected")
    ) {
      await handleCheckSubmittedStatus(pendingSim);
      return;
    }
    toast.success(`Simulation applied: ${pendingSim.replace(/_/g, " ")}`);
  };

  const renderDevSimHeader = () => {
    if (!import.meta.env.DEV) return undefined;
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-fg-muted whitespace-nowrap">
          Simulate:
        </span>
        <select
          aria-label="DEV Simulate M4 HFR"
          value={pendingSim}
          onChange={(e) => setPendingSim(e.target.value as M4SimScenario)}
          className="h-7 px-2 text-[11px] bg-surface border border-line rounded-md text-fg"
        >
          <option value="default">Default (auto)</option>
          <option value="facility_found">Facility found</option>
          <option value="facility_not_found">Facility not found</option>
          <option value="facility_already_registered">Facility already registered</option>
          <option value="facility_approved">Registration approved</option>
          <option value="facility_rejected">Registration rejected</option>
          <option value="link_success">HIP/HIU link success</option>
          <option value="link_failure">Both HIP &amp; HIU link fail</option>
          <option value="link_hip_failure">Only HIP link fails</option>
          <option value="link_hiu_failure">Only HIU link fails</option>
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
    );
  };

  const title =
    view === "register"
      ? "Register Health Facility (HFR)"
      : view === "status"
      ? "Facility Registration Status"
      : "Find facility";

  const subtitle =
    view === "register"
      ? "Register a new facility on ABDM HFR and link it to a MantraAssist location"
      : view === "status"
      ? `${pickedLocation || draft.location} · ${draft.trackingId || "HFR Registration"}`
      : "Search ABDM HFR by Facility ID, or name, ownership, state and district";

  return (
    <>
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      zIndex={700}
      title={title}
      subtitle={subtitle}
      icon={view === "search" ? <Search className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
      headerRight={renderDevSimHeader()}
      width="max-w-3xl"
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2">
            {view === "register" && hasHpid && (
              <Button variant="outline" size="sm" onClick={handleSaveDraft}>
                Save draft
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {view === "register" && step > 1 && (
              <Button variant="outline" size="sm" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                Back
              </Button>
            )}
            {view === "register" && step < 3 && hasHpid && (
              <Button variant="primary" size="sm" onClick={handleNextStep}>
                Next step
              </Button>
            )}
            {view === "register" && step === 3 && hasHpid && (
              <Button variant="primary" size="sm" disabled={busy} onClick={handleSubmitRegistration}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Submit to HFR</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <AbdmNotice problem={actionError ? { message: actionError } : null} />

        {/* VIEW 1: FIND FACILITY (DEFAULT) */}
        {view === "search" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-line rounded-xl p-3.5 bg-surface">
              <div className="sm:col-span-2">
                <label className={LABEL_CLS}>HFR Facility ID (optional)</label>
                <input
                  type="text"
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value.toUpperCase().slice(0, 12))}
                  placeholder="e.g. IN0710001234"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Facility name</label>
                <input
                  type="text"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder="Clinic or hospital name"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Ownership</label>
                <select
                  value={searchOwnership}
                  onChange={(e) => setSearchOwnership(e.target.value)}
                  className={INPUT_CLS}
                >
                  <option value="">Any ownership</option>
                  {M4_OWNERSHIPS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>State</label>
                <select
                  value={searchState}
                  onChange={(e) => {
                    setSearchState(e.target.value);
                    setSearchDistrict("");
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">Any state</option>
                  {M4_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>District</label>
                <select
                  value={searchDistrict}
                  onChange={(e) => setSearchDistrict(e.target.value)}
                  className={INPUT_CLS}
                  disabled={!searchState}
                >
                  <option value="">Any district</option>
                  {searchDistrictOptions.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 flex items-center justify-end gap-2.5 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActionError(null);
                    setView("register");
                  }}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Register facility</span>
                </Button>
                <Button variant="primary" size="sm" disabled={busy} onClick={handleSearch}>
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Find facility</span>
                </Button>
              </div>
            </div>

            {searchResults !== null && (
              <div className="space-y-3">
                {searchResults.length === 0 ? (
                  <div className="border border-dashed border-line rounded-xl p-5 text-center space-y-2">
                    <p className="text-xs font-semibold text-fg">No matching facility found in HFR</p>
                    <p className="text-[11px] text-fg-muted">
                      Verify the Facility ID or details, or register your facility below.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setView("register");
                      }}
                      className="text-xs font-semibold text-primary-600 hover:underline cursor-pointer"
                    >
                      Not listed? Register facility
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-fg">
                      Matching facilities ({searchResults.length})
                    </div>
                    {searchResults.map((item) => {
                      const isPicked = selectedHfr?.facilityId === item.facilityId;
                      return (
                        <button
                          key={item.facilityId}
                          type="button"
                          onClick={() => {
                            setSelectedHfr(item);
                            if (!foundDisplayName) {
                              setFoundDisplayName(
                                item.name.replace(/[^A-Za-z0-9 ]/g, "").slice(0, 15).trim()
                              );
                            }
                          }}
                          className={`w-full text-left border rounded-xl p-3 transition-colors cursor-pointer ${
                            isPicked
                              ? "border-primary-500 bg-primary-50/40"
                              : "border-line bg-surface hover:bg-surface-subtle"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-fg">{item.name}</span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-subtle border border-line">
                              {item.facilityId}
                            </span>
                          </div>
                          <div className="text-[11px] text-fg-muted mt-1">
                            {item.ownership} · {item.facilityType} · {item.district}, {item.state} ({item.pincode})
                          </div>
                        </button>
                      );
                    })}

                    {selectedHfr && (
                      <div className="border border-line rounded-xl p-3.5 bg-surface-subtle/40 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {renderLocationPicker(false)}
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-fg-secondary">
                                Name shown to patients *
                              </label>
                              <span className="text-[10px] text-fg-subtle tabular-nums">
                                {foundDisplayName.length}/15
                              </span>
                            </div>
                            <input
                              type="text"
                              maxLength={15}
                              value={foundDisplayName}
                              onChange={(e) => setFoundDisplayName(e.target.value.slice(0, 15))}
                              placeholder="Max 15 chars, no symbols"
                              className={INPUT_CLS}
                            />
                            {foundDisplayName && !isValidPatientDisplayName(foundDisplayName) && (
                              <p className="text-[11px] text-danger-fg-600 mt-0.5">
                                Max 15 characters, letters, numbers and spaces only.
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={
                              busy ||
                              !pickedLocation.trim() ||
                              !isValidPatientDisplayName(foundDisplayName)
                            }
                            onClick={handleSaveFoundFacility}
                          >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            <span>Save</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: REGISTER FACILITY (3 STEPS) */}
        {view === "register" && (
          <div className="space-y-4">
            {!hasHpid ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5 text-xs text-amber-900">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>HPID required to register a facility</span>
                </div>
                <p className="leading-relaxed">
                  Only a logged-in team member with a linked Healthcare Professionals ID (HPID) can submit a new HFR facility registration. Link or create your HPID first.
                </p>
                <Button variant="outline" size="sm" onClick={() => setHprDrawerOpen(true)}>
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Create / Link HPR</span>
                </Button>
              </div>
            ) : (
              <>
                <div className="border border-line rounded-xl p-3.5 bg-surface-subtle/40">
                  {renderLocationPicker(Boolean(locationName))}
                </div>

                {/* Stepper */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { num: 1, label: "1. Basic & Address" },
                    { num: 2, label: "2. Services & Type" },
                    { num: 3, label: "3. Beds & Submit" },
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

                {/* STEP 1 */}
                {step === 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-line rounded-xl p-4 bg-surface">
                    <div>
                      <label className={LABEL_CLS}>Facility Name *</label>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Operational Status *</label>
                      <select
                        value={draft.operationalStatus}
                        onChange={(e) => setDraft((d) => ({ ...d, operationalStatus: e.target.value }))}
                        className={INPUT_CLS}
                      >
                        {M4_OPERATIONAL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-fg-secondary">Address Line 1 *</label>
                        {selectedLocObj?.address && (
                          <span className="text-[10px] text-fg-muted">From location</span>
                        )}
                      </div>
                      <input
                        type="text"
                        readOnly={Boolean(selectedLocObj?.address)}
                        value={draft.addressLine1}
                        onChange={(e) => setDraft((d) => ({ ...d, addressLine1: e.target.value }))}
                        className={`${INPUT_CLS} ${selectedLocObj?.address ? "bg-surface-subtle text-fg-muted" : ""}`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Address Line 2 (optional)</label>
                      <input
                        type="text"
                        value={draft.addressLine2 ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, addressLine2: e.target.value }))}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>State *</label>
                      <select
                        value={draft.state}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            state: e.target.value,
                            district: "",
                            subDistrict: "",
                          }))
                        }
                        className={INPUT_CLS}
                      >
                        <option value="">Select state</option>
                        {M4_STATES.map((s) => (
                          <option key={s.code} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL_CLS}>District *</label>
                      <select
                        value={draft.district}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            district: e.target.value,
                            subDistrict: "",
                          }))
                        }
                        className={INPUT_CLS}
                        disabled={!draft.state}
                      >
                        <option value="">Select district</option>
                        {districtOptions.map((dist) => (
                          <option key={dist.name} value={dist.name}>
                            {dist.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Sub-district *</label>
                      {subDistrictOptions.length > 0 ? (
                        <select
                          value={draft.subDistrict}
                          onChange={(e) => setDraft((d) => ({ ...d, subDistrict: e.target.value }))}
                          className={INPUT_CLS}
                        >
                          <option value="">Select sub-district</option>
                          {subDistrictOptions.map((sd) => (
                            <option key={sd} value={sd}>
                              {sd}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={draft.subDistrict}
                          onChange={(e) => setDraft((d) => ({ ...d, subDistrict: e.target.value }))}
                          className={INPUT_CLS}
                        />
                      )}
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Pincode *</label>
                      <input
                        type="text"
                        maxLength={6}
                        value={draft.pincode}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Latitude *</label>
                      <input
                        type="text"
                        value={draft.latitude}
                        onChange={(e) => setDraft((d) => ({ ...d, latitude: e.target.value }))}
                        placeholder="e.g. 12.9716"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Longitude *</label>
                      <input
                        type="text"
                        value={draft.longitude}
                        onChange={(e) => setDraft((d) => ({ ...d, longitude: e.target.value }))}
                        placeholder="e.g. 77.5946"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-fg-secondary">
                          Working Days {draft.operationalStatus === "Functional" ? "*" : "(optional)"}
                        </label>
                        {selectedLocObj?.workingDays && selectedLocObj.workingDays.length > 0 && (
                          <span className="text-[10px] text-fg-muted">From location</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {M4_WORKING_DAYS.map((day) => {
                          const active = draft.workingDays.includes(day);
                          const lockedDays = Boolean(selectedLocObj?.workingDays && selectedLocObj.workingDays.length > 0);
                          return (
                            <button
                              key={day}
                              type="button"
                              disabled={lockedDays}
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  workingDays: active
                                    ? d.workingDays.filter((x) => x !== day)
                                    : [...d.workingDays, day],
                                }))
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                                lockedDays ? "opacity-80 cursor-not-allowed" : "cursor-pointer"
                              } ${
                                active
                                  ? "bg-primary-500 text-white border-primary-500"
                                  : "bg-surface text-fg-secondary border-line"
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className={LABEL_CLS}>
                        Opening Hours {draft.operationalStatus === "Functional" ? "*" : "(optional)"}
                      </label>
                      <input
                        type="text"
                        value={draft.openingHours}
                        onChange={(e) => setDraft((d) => ({ ...d, openingHours: e.target.value }))}
                        placeholder="09:00 - 18:00"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Address Proof Type *</label>
                      <select
                        value={draft.addressProofType}
                        onChange={(e) => setDraft((d) => ({ ...d, addressProofType: e.target.value }))}
                        className={INPUT_CLS}
                      >
                        <option value="">Select document type</option>
                        {M4_ADDRESS_PROOF_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Address Proof File *</label>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setDraft((d) => ({ ...d, addressProofFileName: f.name }));
                        }}
                        className="text-[11px] text-fg-secondary"
                      />
                      {draft.addressProofFileName && (
                        <p className="text-[10px] text-fg-muted mt-0.5">
                          Selected: {draft.addressProofFileName}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Public Mobile (optional)</label>
                      <input
                        type="tel"
                        value={draft.publicMobile ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, publicMobile: e.target.value }))}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Public Email (optional)</label>
                      <input
                        type="email"
                        value={draft.publicEmail ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, publicEmail: e.target.value }))}
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                )}

                {/* STEP 2 */}
                {step === 2 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-line rounded-xl p-4 bg-surface">
                    <div>
                      <label className={LABEL_CLS}>Ownership *</label>
                      <select
                        value={draft.ownership}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            ownership: e.target.value,
                            govSubtype: e.target.value === "Government" ? d.govSubtype : "",
                            centralSubtype: "",
                          }))
                        }
                        className={INPUT_CLS}
                      >
                        {M4_OWNERSHIPS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>

                    {draft.ownership === "Government" && (
                      <div>
                        <label className={LABEL_CLS}>Government Subtype *</label>
                        <select
                          value={draft.govSubtype ?? ""}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              govSubtype: e.target.value,
                              centralSubtype:
                                e.target.value === "Central Government" ? d.centralSubtype : "",
                            }))
                          }
                          className={INPUT_CLS}
                        >
                          <option value="">Select subtype</option>
                          {M4_GOV_SUBTYPES.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {draft.ownership === "Government" &&
                      draft.govSubtype === "Central Government" && (
                        <div>
                          <label className={LABEL_CLS}>Central Subtype *</label>
                          <select
                            value={draft.centralSubtype ?? ""}
                            onChange={(e) => setDraft((d) => ({ ...d, centralSubtype: e.target.value }))}
                            className={INPUT_CLS}
                          >
                            <option value="">Select central subtype</option>
                            {M4_CENTRAL_SUBTYPES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                    <div>
                      <label className={LABEL_CLS}>System of Medicine *</label>
                      <select
                        value={draft.systemOfMedicine}
                        onChange={(e) => setDraft((d) => ({ ...d, systemOfMedicine: e.target.value }))}
                        className={INPUT_CLS}
                      >
                        {M4_SYSTEMS_OF_MEDICINE.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Facility Type *</label>
                      <select
                        value={draft.facilityType}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            facilityType: e.target.value,
                            facilitySubtype: "",
                          }))
                        }
                        className={INPUT_CLS}
                      >
                        {Object.keys(M4_FACILITY_TYPES).map((ft) => (
                          <option key={ft} value={ft}>
                            {ft}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Facility Subtype *</label>
                      <select
                        value={draft.facilitySubtype}
                        onChange={(e) => setDraft((d) => ({ ...d, facilitySubtype: e.target.value }))}
                        className={INPUT_CLS}
                      >
                        <option value="">Select subtype</option>
                        {facilitySubtypes.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className={LABEL_CLS}>Type of Service *</label>
                      <div className="flex flex-wrap gap-1.5">
                        {M4_SERVICE_TYPES.map((st) => {
                          const active = draft.serviceTypes.includes(st);
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  serviceTypes: active
                                    ? d.serviceTypes.filter((x) => x !== st)
                                    : [...d.serviceTypes, st],
                                }))
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                                active
                                  ? "bg-primary-500 text-white border-primary-500"
                                  : "bg-surface text-fg-secondary border-line"
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="sm:col-span-2 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.offersSpecialities}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, offersSpecialities: e.target.checked }))
                          }
                        />
                        <span>Specialities offered at this facility</span>
                      </label>
                      {draft.offersSpecialities && (
                        <div className="flex flex-wrap gap-1.5">
                          {M4_SPECIALITIES.map((sp) => {
                            const active = draft.specialities.includes(sp);
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() =>
                                  setDraft((d) => ({
                                    ...d,
                                    specialities: active
                                      ? d.specialities.filter((x) => x !== sp)
                                      : [...d.specialities, sp],
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                                  active
                                    ? "bg-primary-500 text-white border-primary-500"
                                    : "bg-surface text-fg-secondary border-line"
                                }`}
                              >
                                {sp}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label className={LABEL_CLS}>Programme IDs (optional)</label>
                      <div className="flex flex-wrap gap-1.5">
                        {M4_PROGRAMME_IDS.map((pid) => {
                          const active = draft.programmeIds.includes(pid);
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  programmeIds: active
                                    ? d.programmeIds.filter((x) => x !== pid)
                                    : [...d.programmeIds, pid],
                                }))
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                                active
                                  ? "bg-primary-500 text-white border-primary-500"
                                  : "bg-surface text-fg-secondary border-line"
                              }`}
                            >
                              {pid}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3 */}
                {step === 3 && (
                  <div className="space-y-3 border border-line rounded-xl p-4 bg-surface">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_CLS}>Total Beds *</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.totalBeds}
                          onChange={(e) => setDraft((d) => ({ ...d, totalBeds: Number(e.target.value) }))}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Total Ventilators *</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.totalVentilators}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, totalVentilators: Number(e.target.value) }))
                          }
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>ICU Beds (optional)</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.icuBeds ?? 0}
                          onChange={(e) => setDraft((d) => ({ ...d, icuBeds: Number(e.target.value) }))}
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>General Beds (optional)</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.generalBeds ?? 0}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, generalBeds: Number(e.target.value) }))
                          }
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Dental Chairs (optional)</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.dentalChairs ?? 0}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, dentalChairs: Number(e.target.value) }))
                          }
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-surface-subtle p-3 border border-line space-y-2">
                      <p className="text-[11px] text-fg-secondary leading-relaxed">
                        {M4_FACILITY_DECLARATION_PLACEHOLDER}
                      </p>
                      <label className="flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.declarationAgreed}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, declarationAgreed: e.target.checked }))
                          }
                        />
                        <span>I accept the declaration above *</span>
                      </label>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* VIEW 3: SUBMITTED / REJECTED STATUS */}
        {view === "status" && (
          <div className="border border-line rounded-xl p-4 bg-surface space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="text-xs font-bold text-fg">{draft.name || draft.location}</div>
                <div className="text-[11px] text-fg-muted mt-0.5">
                  {draft.trackingId ? `Tracking ID: ${draft.trackingId}` : "Pending tracking ID"}
                  {draft.facilityId ? ` · Facility ID: ${draft.facilityId}` : ""}
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-line bg-surface-subtle capitalize">
                {draft.status}
              </span>
            </div>

            {draft.status === "rejected" && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-2">
                <div>{draft.rejectionReason || "HFR rejected this registration."}</div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStep(1);
                    setView("register");
                  }}
                >
                  Edit registration
                </Button>
              </div>
            )}

            {draft.status === "submitted" && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 space-y-2">
                <div>
                  Your facility registration ({draft.trackingId}) is pending HFR verification.
                </div>
                <Button variant="outline" size="sm" onClick={() => handleCheckSubmittedStatus()}>
                  Check status
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </DrawerShell>
    <MemberHprDrawer
      isOpen={hprDrawerOpen}
      onClose={() => setHprDrawerOpen(false)}
      orgId={orgId}
      initialMemberId={currentMemberId}
    />
  </>
  );
};
