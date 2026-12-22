import React, { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, ChevronDown, Copy, PlusCircle, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import BookingSelect, { type BookingSelectOption } from "../../../../components/appointments/booking/BookingSelect";
import { SelectFieldsModal } from "../../../../components/help/FieldManager";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import { useFieldRegistry } from "../../../../context/FieldRegistryContext";
import { useContactCategories } from "../../../../../lib/contactCategoriesStore";
import {
  addLeadSources,
  buildDefaultMappings,
  connectMockGoogleAccount,
  connectMockMetaAccount,
  defaultFollowUpConfig,
  getActiveOrgId,
  GOOGLE_SAMPLE_QUESTIONS,
  ingestSimulatedLead,
  useAdLeadSources,
  type AdPlatform,
  type DuplicateRule,
  type FieldMappingItem,
  type LeadFormQuestion,
  type LeadSourceFollowUp,
} from "../../../../../lib/adLeadSourcesStore";

interface AddLeadSourceDrawerProps {
  isOpen: boolean;
  initialPlatform?: AdPlatform;
  onClose: () => void;
}

interface PerFormDraft {
  formId: string;
  formName: string;
  ads: string[];
  questions: LeadFormQuestion[];
  defaultCountryCode: string;
  mappings: FieldMappingItem[];
  destinationCategory: string;
  duplicateRule: DuplicateRule;
  followUp: LeadSourceFollowUp;
}

const COUNTRY_CODE_OPTS: BookingSelectOption[] = [
  { value: "+1", label: "+1 (US / Canada)" },
  { value: "+91", label: "+91 (India)" },
  { value: "+44", label: "+44 (UK)" },
  { value: "+971", label: "+971 (UAE)" },
  { value: "+61", label: "+61 (Australia)" },
];

export default function AddLeadSourceDrawer({
  isOpen,
  initialPlatform,
  onClose,
}: AddLeadSourceDrawerProps) {
  const orgId = getActiveOrgId();
  const { accounts, googleAccounts } = useAdLeadSources(orgId);
  const { getAllFields } = useFieldRegistry();
  const contactCategories = useContactCategories();

  const [step, setStep] = useState<"source" | "mapping" | "followup">("source");
  const [platform, setPlatform] = useState<AdPlatform>(initialPlatform || "facebook");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [selectedPageId, setSelectedPageId] = useState<string>("");
  const [selectedFormIds, setSelectedFormIds] = useState<string[]>([]);
  const [syncFutureForms, setSyncFutureForms] = useState(false);
  const [importPast90Days, setImportPast90Days] = useState(false);
  const [destinationCategory, setDestinationCategory] = useState<string>("Lead");
  const [duplicateRule, setDuplicateRule] = useState<DuplicateRule>("update");

  // Google Ads state
  const [selectedGoogleFormId, setSelectedGoogleFormId] = useState<string>("");
  const [googleFormName, setGoogleFormName] = useState("");
  const [googleWebhookId] = useState(() => `gads_${Date.now().toString(36)}`);
  const [googleKey] = useState(() => `gk_${Math.random().toString(36).slice(2, 14)}`);
  const [googleTestVerified, setGoogleTestVerified] = useState(false);

  // Per-form drafts for Step 2 & Step 3
  const [formDrafts, setFormDrafts] = useState<Record<string, PerFormDraft>>({});
  const [activeDraftFormId, setActiveDraftFormId] = useState<string>("");
  const [applyToAllForms, setApplyToAllForms] = useState(true);
  const [selectFieldTargetQId, setSelectFieldTargetQId] = useState<string | null>(null);

  const connectedSourceOptions = useMemo<BookingSelectOption[]>(() => {
    const opts: BookingSelectOption[] = [];
    if (accounts.length > 0) {
      opts.push({ value: "facebook", label: "Facebook Lead Ads" });
      opts.push({ value: "instagram", label: "Instagram Lead Ads" });
    }
    if (googleAccounts.length > 0) {
      opts.push({ value: "google", label: "Google Ads" });
    }
    return opts;
  }, [accounts.length, googleAccounts.length]);

  useEffect(() => {
    if (!isOpen) return;
    setStep("source");
    const defaultPlatform: AdPlatform =
      initialPlatform ||
      (accounts.length > 0 ? "facebook" : googleAccounts.length > 0 ? "google" : "facebook");
    setPlatform(defaultPlatform);
    if (defaultPlatform === "google") {
      const gAcc = googleAccounts[0];
      setSelectedAccountId(gAcc?.id || "");
      setSelectedGoogleFormId(gAcc?.sampleForms[0]?.id || "");
      setGoogleFormName(gAcc?.sampleForms[0]?.name || "");
    } else {
      const mAcc = accounts[0];
      setSelectedAccountId(mAcc?.id || "");
      const pg = mAcc?.pages[0];
      setSelectedPageId(pg?.id || "");
      setSelectedFormIds(pg?.forms[0] ? [pg.forms[0].id] : []);
    }
    setSyncFutureForms(false);
    setImportPast90Days(false);
    setDestinationCategory(categoryOptions[0]?.value || "Lead");
    setDuplicateRule("update");
    setGoogleTestVerified(false);
    setFormDrafts({});
    setActiveDraftFormId("");
    setApplyToAllForms(true);
  }, [isOpen, initialPlatform]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null,
    [accounts, selectedAccountId]
  );

  const activeGoogleAccount = useMemo(
    () => googleAccounts.find((a) => a.id === selectedAccountId) || googleAccounts[0] || null,
    [googleAccounts, selectedAccountId]
  );

  const activePage = useMemo(() => {
    if (!activeAccount) return null;
    return activeAccount.pages.find((p) => p.id === selectedPageId) || activeAccount.pages[0] || null;
  }, [activeAccount, selectedPageId]);

  const contactFieldOptions = useMemo<BookingSelectOption[]>(() => {
    const sysOpts: BookingSelectOption[] = [
      { value: "", label: "Skip this question" },
      { value: "__consent__", label: "Lead Consent (Opt-in)" },
      { value: "name", label: "Contact Name" },
      { value: "phone", label: "Phone Number" },
      { value: "email", label: "Email Address" },
      { value: "location", label: "City / Location" },
      { value: "companyName", label: "Company Name" },
    ];
    const seen = new Set(sysOpts.map((o) => o.value));
    const regFields = getAllFields("client") || [];
    for (const f of regFields) {
      if (!seen.has(f.key)) {
        seen.add(f.key);
        sysOpts.push({ value: f.key, label: f.label });
      }
    }
    return sysOpts;
  }, [getAllFields]);

  const categoryOptions = useMemo<BookingSelectOption[]>(() => {
    const names = [...contactCategories];
    if (!names.includes("Lead")) names.unshift("Lead");
    return names.map((name) => ({ value: name, label: name }));
  }, [contactCategories]);

  const prepareFormDrafts = () => {
    const defaultCat = destinationCategory || categoryOptions[0]?.value || "Lead";
    const nextDrafts: Record<string, PerFormDraft> = {};
    if (platform === "google") {
      const fId = googleWebhookId;
      nextDrafts[fId] = formDrafts[fId] || {
        formId: fId,
        formName: googleFormName.trim() || "Google Ads Lead Form",
        ads: ["Search · High Intent Clinics"],
        questions: GOOGLE_SAMPLE_QUESTIONS,
        defaultCountryCode: "+1",
        mappings: buildDefaultMappings(GOOGLE_SAMPLE_QUESTIONS),
        destinationCategory: defaultCat,
        duplicateRule,
        followUp: defaultFollowUpConfig(),
      };
      setFormDrafts(nextDrafts);
      setActiveDraftFormId(fId);
      return;
    }

    const forms = activePage?.forms.filter((f) => selectedFormIds.includes(f.id)) || [];
    for (const f of forms) {
      nextDrafts[f.id] = formDrafts[f.id] || {
        formId: f.id,
        formName: f.name,
        ads: f.ads,
        questions: f.questions,
        defaultCountryCode: "+1",
        mappings: buildDefaultMappings(f.questions),
        destinationCategory: defaultCat,
        duplicateRule,
        followUp: defaultFollowUpConfig(),
      };
    }
    setFormDrafts(nextDrafts);
    if (forms[0]) setActiveDraftFormId(forms[0].id);
  };

  const draftList = Object.values(formDrafts);
  const currentDraft = formDrafts[activeDraftFormId] || draftList[0] || null;

  const patchCurrentDraft = (patch: Partial<PerFormDraft>, applyFollowUpAll = false) => {
    if (!currentDraft) return;
    setFormDrafts((prev) => {
      const updated = { ...prev };
      if (applyFollowUpAll && applyToAllForms && (patch.destinationCategory || patch.duplicateRule || patch.followUp)) {
        for (const k of Object.keys(updated)) {
          updated[k] = {
            ...updated[k],
            ...(patch.destinationCategory ? { destinationCategory: patch.destinationCategory } : {}),
            ...(patch.duplicateRule ? { duplicateRule: patch.duplicateRule } : {}),
            ...(patch.followUp ? { followUp: patch.followUp } : {}),
          };
        }
      } else {
        updated[currentDraft.formId] = { ...currentDraft, ...patch };
      }
      return updated;
    });
  };

  const handleSaveAll = () => {
    const drafts = Object.values(formDrafts);
    if (drafts.length === 0) return;
    const webhookUrl = `https://app.mantraassist.com/api/webhooks/google-leads/${googleWebhookId}`;
    const created = addLeadSources(
      drafts.map((d) => ({
        orgId,
        platform,
        accountId: platform === "google" ? activeGoogleAccount?.id : activeAccount?.id,
        accountName: platform === "google" ? (activeGoogleAccount?.accountName || "Google Ads") : activeAccount?.accountName,
        pageId: platform === "google" ? undefined : activePage?.id,
        pageName: platform === "google" ? undefined : activePage?.name,
        formId: d.formId,
        formName: d.formName,
        syncFutureForms: platform === "google" ? false : syncFutureForms,
        importPast90Days: platform === "google" ? false : importPast90Days,
        webhookUrl: platform === "google" ? (activeGoogleAccount?.webhookUrl || webhookUrl) : undefined,
        googleKey: platform === "google" ? (activeGoogleAccount?.googleKey || googleKey) : undefined,
        testLeadVerified: platform === "google" ? googleTestVerified : undefined,
        defaultCountryCode: d.defaultCountryCode,
        mappings: d.mappings,
        destinationCategory: d.destinationCategory,
        duplicateRule: d.duplicateRule,
        followUp: d.followUp,
        active: true,
        adsUsingForm: d.ads,
      }))
    );

    if (platform !== "google" && importPast90Days) {
      for (const src of created) {
        ingestSimulatedLead(src, { isTest: false, isImported: true });
      }
    }

    toast.success(`Added ${created.length} lead source${created.length === 1 ? "" : "s"}`);
    onClose();
  };

  const canGoNextFromSource =
    platform === "google"
      ? Boolean(activeGoogleAccount && googleFormName.trim())
      : Boolean(activeAccount && activePage && selectedFormIds.length > 0 && (platform !== "instagram" || Boolean(activePage.instagramAccount)));

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title="Add Lead Source"
        subtitle={
          step === "source"
            ? "Step 1 of 2 · Configure Source & Destination"
            : "Step 2 of 2 · Field Mapping"
        }
        icon={<PlusCircle className="w-5 h-5 text-fg-secondary" />}
        width="max-w-[680px]"
        zIndex={650}
        bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-surface-subtle/50"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={() => {
                if (step === "source") onClose();
                else if (step === "mapping") setStep("source");
                else setStep("mapping");
              }}
              className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-muted rounded-xl transition-colors cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {step === "source" ? "Cancel" : "Back"}
            </button>

            <div className="flex items-center gap-2">
              {step === "source" && (
                <button
                  type="button"
                  disabled={!canGoNextFromSource}
                  onClick={() => {
                    prepareFormDrafts();
                    setStep("mapping");
                  }}
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-primary hover:bg-primary/90 disabled:opacity-45 rounded-xl shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <span>Continue to Mapping</span>
                </button>
              )}
              {step === "mapping" && (
                <button
                  type="button"
                  onClick={handleSaveAll}
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-primary hover:bg-primary/90 rounded-xl shadow-xs transition-all cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <Check className="w-4 h-4" />
                  <span>Save Lead Source{draftList.length > 1 ? "s" : ""}</span>
                </button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-3.5 animate-in fade-in duration-150" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* ── STEP 1: Choose Source -> Connected Account -> Page / Form (all dropdowns) ── */}
        {step === "source" && (
          <div className="space-y-4">
            {connectedSourceOptions.length === 0 ? (
              <div className="bg-surface border border-dashed border-line-strong rounded-2xl p-6 text-center space-y-3">
                <div className="text-sm font-semibold text-fg">No connected marketing integrations yet</div>
                <p className="m-0 text-xs text-fg-muted max-w-md mx-auto">
                  Connect an account in Facebook Lead Ads, Instagram Lead Ads, or Google Ads first, or quick-connect below to get started.
                </p>
                <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const acc = connectMockMetaAccount(orgId);
                      setPlatform("facebook");
                      setSelectedAccountId(acc.id);
                      const pg = acc.pages[0];
                      setSelectedPageId(pg?.id || "");
                      setSelectedFormIds(pg?.forms[0] ? [pg.forms[0].id] : []);
                      toast.success(`Connected ${acc.accountName}`);
                    }}
                    className="h-9 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold cursor-pointer"
                  >
                    Connect Facebook
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const acc = connectMockGoogleAccount(undefined, orgId);
                      setPlatform("google");
                      setSelectedAccountId(acc.id);
                      setSelectedGoogleFormId(acc.sampleForms[0]?.id || "");
                      setGoogleFormName(acc.sampleForms[0]?.name || "");
                      toast.success(`Connected ${acc.accountName}`);
                    }}
                    className="h-9 px-4 rounded-xl border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
                  >
                    Connect Google Ads
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Section 1: Source */}
                <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                    Source
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                      <span>Select Source</span>
                      <InfoTooltip text="Choose the connected ad platform to pull lead form submissions from." />
                    </label>
                    <BookingSelect
                      label="Select Source"
                      roundedClassName="rounded-lg"
                      value={platform}
                      options={connectedSourceOptions}
                      onChange={(next) => {
                        const p = next as AdPlatform;
                        setPlatform(p);
                        if (p === "google") {
                          const gAcc = googleAccounts[0];
                          setSelectedAccountId(gAcc?.id || "");
                          setSelectedGoogleFormId(gAcc?.sampleForms[0]?.id || "");
                          setGoogleFormName(gAcc?.sampleForms[0]?.name || "");
                        } else {
                          const mAcc = accounts[0];
                          setSelectedAccountId(mAcc?.id || "");
                          const pg = mAcc?.pages[0];
                          setSelectedPageId(pg?.id || "");
                          setSelectedFormIds(pg?.forms[0] ? [pg.forms[0].id] : []);
                        }
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                      <span>Connected Account</span>
                      <InfoTooltip text="Select which connected ad account owns the page or lead form." />
                    </label>
                    {platform !== "google" ? (
                      <BookingSelect
                        label="Connected Account"
                        roundedClassName="rounded-lg"
                        value={activeAccount?.id || ""}
                        options={accounts.map((a) => ({
                          value: a.id,
                          label: a.accountName,
                          meta: `${a.pages.length} Page${a.pages.length === 1 ? "" : "s"} · ${a.email}`,
                        }))}
                        onChange={(accId) => {
                          setSelectedAccountId(accId);
                          const nextAcc = accounts.find((a) => a.id === accId);
                          const nextPg = nextAcc?.pages[0];
                          setSelectedPageId(nextPg?.id || "");
                          setSelectedFormIds(nextPg?.forms[0] ? [nextPg.forms[0].id] : []);
                        }}
                      />
                    ) : (
                      <BookingSelect
                        label="Connected Account"
                        roundedClassName="rounded-lg"
                        value={activeGoogleAccount?.id || ""}
                        options={googleAccounts.map((a) => ({
                          value: a.id,
                          label: a.accountName,
                          meta: `Customer ID: ${a.customerId}`,
                        }))}
                        onChange={(accId) => {
                          setSelectedAccountId(accId);
                          const nextAcc = googleAccounts.find((a) => a.id === accId);
                          setSelectedGoogleFormId(nextAcc?.sampleForms[0]?.id || "");
                          setGoogleFormName(nextAcc?.sampleForms[0]?.name || "");
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* Section 2: Page & Form */}
                {platform !== "google" && activeAccount && (
                  <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                      Page &amp; Form
                    </div>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                        <span>Facebook Page</span>
                        <InfoTooltip text="Select the Page whose Instant Forms you want to capture." />
                      </label>
                      <BookingSelect
                        label="Facebook Page"
                        roundedClassName="rounded-lg"
                        value={activePage?.id || ""}
                        options={activeAccount.pages.map((pg) => ({
                          value: pg.id,
                          label: pg.name,
                          meta: pg.instagramAccount ? `IG: ${pg.instagramAccount}` : "No Instagram account linked",
                        }))}
                        onChange={(pgId) => {
                          setSelectedPageId(pgId);
                          const nextPg = activeAccount.pages.find((p) => p.id === pgId);
                          setSelectedFormIds(nextPg?.forms[0] ? [nextPg.forms[0].id] : []);
                        }}
                      />
                    </div>

                    {activePage && (
                      <div className="space-y-1.5">
                        <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                          <span>Lead Form</span>
                          <InfoTooltip text="Choose the Instant Form to sync into Contacts." />
                        </label>
                        <BookingSelect
                          label="Lead Form"
                          roundedClassName="rounded-lg"
                          value={selectedFormIds[0] || ""}
                          options={activePage.forms.map((frm) => ({
                            value: frm.id,
                            label: frm.name,
                            meta: `${frm.questions.length} questions · ${frm.ads.length} ad${frm.ads.length === 1 ? "" : "s"}`,
                          }))}
                          onChange={(frmId) => setSelectedFormIds(frmId ? [frmId] : [])}
                        />
                      </div>
                    )}
                  </div>
                )}

                {platform === "google" && activeGoogleAccount && (
                  <div className="border border-line rounded-lg bg-surface p-4 space-y-3.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                      Form &amp; Webhook
                    </div>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                        <span>Lead Form</span>
                        <InfoTooltip text="Select the Google Ads lead form asset to receive submissions from." />
                      </label>
                      <BookingSelect
                        label="Lead Form"
                        roundedClassName="rounded-lg"
                        value={selectedGoogleFormId}
                        options={activeGoogleAccount.sampleForms.map((frm) => ({
                          value: frm.id,
                          label: frm.name,
                        }))}
                        onChange={(frmId) => {
                          setSelectedGoogleFormId(frmId);
                          const found = activeGoogleAccount.sampleForms.find((f) => f.id === frmId);
                          if (found) setGoogleFormName(found.name);
                        }}
                      />
                    </div>

                    <div className="flex items-center gap-2 bg-surface-subtle border border-line rounded-lg px-3 py-2">
                      <code className="text-xs text-fg-soft flex-1 break-all">
                        {activeGoogleAccount.webhookUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(activeGoogleAccount.webhookUrl);
                          toast.success("Webhook URL copied");
                        }}
                        className="h-7 px-2.5 rounded-lg border border-line bg-surface text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setGoogleTestVerified(true);
                          toast.success("Simulated Google Ads test lead received (is_test = true)");
                        }}
                        className="h-9 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-primary-fg-600" />
                        <span>Simulate test lead</span>
                      </button>
                      {googleTestVerified && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-success-fg-700-alt">
                          <CheckCircle2 className="w-4 h-4" /> Test lead received
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Section 3: Sync & History (Meta) */}
                {platform !== "google" && activeAccount && (
                  <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                      Sync &amp; History
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-line bg-surface">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-medium text-fg">Auto-sync future forms</span>
                        <InfoTooltip text="Automatically add new forms created on this Page later (paused until configured)." />
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={syncFutureForms}
                        onClick={() => setSyncFutureForms((v) => !v)}
                        className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                          syncFutureForms ? "bg-brand" : "bg-surface-stronger"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
                            syncFutureForms ? "translate-x-5" : ""
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-line bg-surface">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-medium text-fg">Import last 90 days</span>
                        <InfoTooltip text="When enabled, also imports leads from the last 90 days (never triggers calls or messages). Otherwise captures new leads only." />
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={importPast90Days}
                        onClick={() => setImportPast90Days((v) => !v)}
                        className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                          importPast90Days ? "bg-brand" : "bg-surface-stronger"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
                            importPast90Days ? "translate-x-5" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                )}

                {/* Section 4: Destination */}
                <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                    Destination
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                      <span>Contact Category</span>
                      <InfoTooltip text="New leads from this form will be saved in this contact category." />
                    </label>
                    <BookingSelect
                      label="Contact Category"
                      roundedClassName="rounded-lg"
                      value={destinationCategory}
                      options={categoryOptions}
                      onChange={setDestinationCategory}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                      <span>Duplicate Handling</span>
                      <InfoTooltip text="Rule applied when a lead matches an existing contact by phone or email." />
                    </label>
                    <BookingSelect
                      label="Duplicate Handling"
                      roundedClassName="rounded-lg"
                      value={duplicateRule}
                      options={[
                        { value: "update", label: "Update existing (default)" },
                        { value: "create", label: "Create new contact" },
                        { value: "skip", label: "Skip duplicate" },
                      ]}
                      onChange={(v) => setDuplicateRule(v as DuplicateRule)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 2: Field Mapping (per form) ── */}
        {step === "mapping" && currentDraft && (
          <div className="space-y-4">
            {draftList.length > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {draftList.map((d) => (
                  <button
                    key={d.formId}
                    type="button"
                    onClick={() => setActiveDraftFormId(d.formId)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      d.formId === currentDraft.formId
                        ? "bg-primary-50 border-brand text-primary-fg-700"
                        : "bg-surface border-line text-fg-secondary"
                    }`}
                  >
                    {d.formName}
                  </button>
                ))}
              </div>
            )}

            {/* Separate Default Country Code section */}
            <div className="border border-line rounded-lg bg-surface p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                Phone Formatting
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
                  <span>Default Country Code</span>
                  <InfoTooltip text="Applied when a lead submits a phone number without a country code." />
                </label>
                <BookingSelect
                  label="Default Country Code"
                  roundedClassName="rounded-lg"
                  value={currentDraft.defaultCountryCode}
                  options={COUNTRY_CODE_OPTS}
                  onChange={(v) => patchCurrentDraft({ defaultCountryCode: v })}
                />
              </div>
            </div>

            <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
              <div>
                <div className="text-[13px] font-semibold text-fg">
                  Map Questions · {currentDraft.formName}
                </div>
                <p className="m-0 text-[11px] text-fg-muted mt-0.5">
                  Select a Contact field for each question or skip it.
                </p>
              </div>

              <div className="divide-y divide-line border border-line rounded-lg overflow-hidden">
                {currentDraft.mappings.map((m) => {
                  const matchedOpt = contactFieldOptions.find((o) => o.value === m.targetFieldKey);
                  const displayLabel = m.targetFieldKey
                    ? matchedOpt?.label || m.targetFieldKey
                    : "Skip this question";
                  return (
                    <div
                      key={m.questionId}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_260px] gap-3 items-center p-3.5 bg-surface"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-fg truncate">{m.questionLabel}</div>
                        <div className="text-[11px] text-fg-muted font-mono truncate">{m.questionKey}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectFieldTargetQId(m.questionId)}
                          className={`flex-1 h-9 px-3 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            m.targetFieldKey
                              ? "border-line bg-surface text-fg font-medium hover:border-line-strong"
                              : "border-dashed border-line-strong bg-surface-subtle text-fg-muted hover:border-brand"
                          }`}
                        >
                          <span className="truncate">{displayLabel}</span>
                          <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                        </button>
                        {m.targetFieldKey && (
                          <button
                            type="button"
                            onClick={() =>
                              patchCurrentDraft({
                                mappings: currentDraft.mappings.map((item) =>
                                  item.questionId === m.questionId ? { ...item, targetFieldKey: "" } : item
                                ),
                              })
                            }
                            title="Skip this question"
                            className="h-9 w-9 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-muted hover:text-fg flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl bg-surface-subtle border border-line p-3 text-[11px] text-fg-muted">
                <strong className="text-fg-secondary">Saved automatically on every lead:</strong> Source, Platform, Organic/Paid, Campaign, Ad Set, Ad, Form, External Lead ID, and Submitted Time.
              </div>
            </div>
          </div>
        )}

        </div>
      </DrawerShell>

      {selectFieldTargetQId && currentDraft && (
        <SelectFieldsModal
          onlyModules={["client"]}
          currentFieldKeys={(() => {
            const target = currentDraft.mappings.find((m) => m.questionId === selectFieldTargetQId);
            return target?.targetFieldKey ? [target.targetFieldKey] : [];
          })()}
          onClose={() => setSelectFieldTargetQId(null)}
          onApply={(keys) => {
            const chosenKey = keys[keys.length - 1] || keys[0] || "";
            if (chosenKey) {
              patchCurrentDraft({
                mappings: currentDraft.mappings.map((m) =>
                  m.questionId === selectFieldTargetQId ? { ...m, targetFieldKey: chosenKey } : m
                ),
              });
            }
            setSelectFieldTargetQId(null);
          }}
        />
      )}
    </>
  );
}
