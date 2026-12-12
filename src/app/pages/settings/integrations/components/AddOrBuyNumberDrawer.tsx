import React, { useEffect, useMemo, useState } from "react";
import { Check, FileCheck2, Globe, Search, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../../../../components/ui/DrawerShell";
import { HowItWorksButton } from "../../../../components/help/HowItWorksModal";
import { UpgradeFeatureDrawer } from "../../../../components/billing/UpgradeFeatureDrawer";
import {
  getFeatureUpgradeContent,
  useFeatureUpgradeCms,
} from "../../../../../lib/featureUpgradeCmsStore";

export type AddOrBuyMode = "add" | "buy";
export type TelephonyProviderName =
  | "Twilio"
  | "Plivo"
  | "VoiceLink"
  | "Tata Tele"
  | "Exotel"
  | "Zadarma"
  | "Other Provider";

export interface TelephonySipCredential {
  id: string;
  name: string;
  apiKey: string;
  apiSecret: string;
}

const PROVIDER_NAME_TO_ID: Record<TelephonyProviderName, string> = {
  Twilio: "twilio",
  Plivo: "plivo",
  VoiceLink: "voicelink",
  "Tata Tele": "tata-tele",
  Exotel: "exotel",
  Zadarma: "zadarma",
  "Other Provider": "other-telephony",
};

export function getStoredTelephonySips(providerId: string): TelephonySipCredential[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`mantra_telephony_sips_${providerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredTelephonySips(
  providerId: string,
  sips: TelephonySipCredential[]
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`mantra_telephony_sips_${providerId}`, JSON.stringify(sips));
  } catch {
    // ignore storage errors
  }
}

export interface CreatedPhoneNumberPayload {
  label: string;
  phoneNumber: string;
  country: string;
  priority: number;
  provider: TelephonyProviderName;
  sipName?: string;
  inboundOutbound: "Inbound" | "Outbound";
  verified: boolean;
}

interface AddOrBuyNumberDrawerProps {
  isOpen: boolean;
  initialMode?: AddOrBuyMode;
  initialProvider?: TelephonyProviderName;
  defaultDirection?: "inbound" | "outbound";
  onClose: () => void;
  onCreateNumber: (payload: CreatedPhoneNumberPayload) => void;
  onOpenProviderConfig?: (providerId: string) => void;
}

type BuyCountryCode = "IN" | "US" | "UK";
type BuyStep = 1 | 2 | 3;

interface AvailableNumberOption {
  id: string;
  number: string;
  country: BuyCountryCode;
  type: "Local" | "Toll-Free" | "Mobile";
  region: string;
  city: string;
  voice: boolean;
  sms: boolean;
}

const AVAILABLE_NUMBERS_CATALOG: AvailableNumberOption[] = [
  // US
  { id: "us-1", number: "+15743828950", country: "US", type: "Local", region: "Indiana", city: "Fixed · Macy", voice: true, sms: true },
  { id: "us-2", number: "+17045745199", country: "US", type: "Local", region: "North Carolina", city: "Fixed · Charlotte", voice: true, sms: true },
  { id: "us-3", number: "+17045409985", country: "US", type: "Local", region: "North Carolina", city: "Fixed · Charlotte", voice: true, sms: true },
  { id: "us-4", number: "+14065185446", country: "US", type: "Local", region: "Montana", city: "Fixed · Gallatin Gateway", voice: true, sms: true },
  { id: "us-5", number: "+15122540095", country: "US", type: "Local", region: "Texas", city: "Fixed · Austin", voice: true, sms: true },
  { id: "us-6", number: "+18005550192", country: "US", type: "Toll-Free", region: "National", city: "Toll-Free · US", voice: true, sms: true },
  { id: "us-7", number: "+14155550188", country: "US", type: "Mobile", region: "California", city: "Mobile · San Francisco", voice: true, sms: true },
  // India
  { id: "in-1", number: "+912250148820", country: "IN", type: "Local", region: "Maharashtra", city: "Fixed · Mumbai", voice: true, sms: false },
  { id: "in-2", number: "+918045681290", country: "IN", type: "Local", region: "Karnataka", city: "Fixed · Bengaluru", voice: true, sms: false },
  { id: "in-3", number: "+911140893310", country: "IN", type: "Local", region: "Delhi NCR", city: "Fixed · New Delhi", voice: true, sms: false },
  { id: "in-4", number: "+9118001204455", country: "IN", type: "Toll-Free", region: "National", city: "Toll-Free · India", voice: true, sms: false },
  { id: "in-5", number: "+919820145590", country: "IN", type: "Mobile", region: "Maharashtra", city: "Mobile · Mumbai", voice: true, sms: true },
  // UK
  { id: "uk-1", number: "+442079460821", country: "UK", type: "Local", region: "London", city: "Fixed · London", voice: true, sms: true },
  { id: "uk-2", number: "+441618504410", country: "UK", type: "Local", region: "Manchester", city: "Fixed · Manchester", voice: true, sms: true },
  { id: "uk-3", number: "+448000885512", country: "UK", type: "Toll-Free", region: "National", city: "Toll-Free · UK", voice: true, sms: false },
];

const REGION_OPTIONS_BY_COUNTRY: Record<BuyCountryCode, string[]> = {
  US: ["All Regions", "Texas", "North Carolina", "California", "Indiana", "Montana", "National"],
  IN: ["All Regions", "Maharashtra", "Karnataka", "Delhi NCR", "National"],
  UK: ["All Regions", "London", "Manchester", "National"],
};

export default function AddOrBuyNumberDrawer({
  isOpen,
  initialMode = "add",
  initialProvider = "Twilio",
  defaultDirection = "outbound",
  onClose,
  onCreateNumber,
  onOpenProviderConfig,
}: AddOrBuyNumberDrawerProps) {
  const [mode, setMode] = useState<AddOrBuyMode>(initialMode);

  // Add Existing Number state
  const [provider, setProvider] = useState<TelephonyProviderName>(initialProvider);
  const [selectedSipId, setSelectedSipId] = useState<string>("");
  const [direction, setDirection] = useState<"inbound" | "outbound">(defaultDirection);
  const [label, setLabel] = useState("");
  const [countryCode, setCountryCode] = useState("US");
  const [phoneNumber, setPhoneNumber] = useState("");

  // Buy Number 3-step state
  const [buyStep, setBuyStep] = useState<BuyStep>(1);
  const [buyCountry, setBuyCountry] = useState<BuyCountryCode>("US");
  const [buyProvider, setBuyProvider] = useState<TelephonyProviderName>(
    initialProvider === "Plivo" || initialProvider === "VoiceLink" ? initialProvider : "VoiceLink"
  );
  const [buyNumberType, setBuyNumberType] = useState<"Local" | "Toll-Free" | "Mobile">("Local");
  const [buyRegion, setBuyRegion] = useState<string>("All Regions");
  const [buyDigitsFilter, setBuyDigitsFilter] = useState("");
  const [buyFriendlyLabel, setBuyFriendlyLabel] = useState("");
  const [selectedBuyNumberId, setSelectedBuyNumberId] = useState<string>("");
  const [showHowItWorksDrawer, setShowHowItWorksDrawer] = useState(false);
  const { entries: _cmsEntries } = useFeatureUpgradeCms();

  // India KYC state (Step 2)
  const [kycAlias, setKycAlias] = useState("");
  const [kycEntityType, setKycEntityType] = useState<"Business" | "Individual">("Business");
  const [kycBusinessName, setKycBusinessName] = useState("");
  const [kycContactName, setKycContactName] = useState("");
  const [kycEmail, setKycEmail] = useState("");
  const [kycAddress, setKycAddress] = useState("");
  const [kycCity, setKycCity] = useState("");
  const [kycState, setKycState] = useState("");
  const [kycPostalCode, setKycPostalCode] = useState("");
  const [kycSignatory, setKycSignatory] = useState("");
  const [kycRegDocName, setKycRegDocName] = useState("");
  const [kycGstDocName, setKycGstDocName] = useState("");
  const [kycSubmitted, setKycSubmitted] = useState(false);

  const providerSips = useMemo(() => {
    if (!isOpen) return [];
    const providerId = PROVIDER_NAME_TO_ID[provider];
    return providerId ? getStoredTelephonySips(providerId) : [];
  }, [isOpen, provider]);

  useEffect(() => {
    if (providerSips.length > 0) {
      if (!providerSips.some((s) => s.id === selectedSipId)) {
        setSelectedSipId(providerSips[0].id);
      }
    } else {
      setSelectedSipId("");
    }
  }, [providerSips, selectedSipId]);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setDirection(defaultDirection);
    setProvider(initialProvider);
    setBuyProvider(
      initialProvider === "Plivo" || initialProvider === "VoiceLink" || initialProvider === "Twilio"
        ? initialProvider
        : "VoiceLink"
    );
    setBuyStep(1);
    setBuyRegion("All Regions");
    setBuyDigitsFilter("");
    setSelectedBuyNumberId("");
  }, [isOpen, initialMode, initialProvider, defaultDirection]);

  const filteredBuyNumbers = useMemo(() => {
    const digits = buyDigitsFilter.trim().toLowerCase();
    return AVAILABLE_NUMBERS_CATALOG.filter((item) => {
      if (item.country !== buyCountry) return false;
      if (item.type !== buyNumberType) return false;
      if (buyRegion !== "All Regions" && item.region !== buyRegion) return false;
      if (digits && !`${item.number} ${item.city} ${item.region}`.toLowerCase().includes(digits)) {
        return false;
      }
      return true;
    });
  }, [buyCountry, buyNumberType, buyRegion, buyDigitsFilter]);

  useEffect(() => {
    if (filteredBuyNumbers.length > 0) {
      if (!filteredBuyNumbers.some((n) => n.id === selectedBuyNumberId)) {
        setSelectedBuyNumberId(filteredBuyNumbers[0].id);
      }
    } else {
      setSelectedBuyNumberId("");
    }
  }, [filteredBuyNumbers, selectedBuyNumberId]);

  const handleAddExistingSubmit = () => {
    if (!label.trim()) {
      toast.error(direction === "inbound" ? "Trunk Name is required" : "Label is required");
      return;
    }
    if (!phoneNumber.trim()) {
      toast.error("Phone number is required");
      return;
    }
    const chosenSip = providerSips.find((s) => s.id === selectedSipId);
    onCreateNumber({
      label: label.trim(),
      phoneNumber: phoneNumber.trim(),
      country: countryCode,
      priority: 1,
      provider,
      sipName: chosenSip?.name,
      inboundOutbound: direction === "inbound" ? "Inbound" : "Outbound",
      verified: countryCode === "US",
    });
    setLabel("");
    setPhoneNumber("");
    onClose();
    toast.success(
      direction === "inbound" ? "Inbound trunk added successfully" : "Number added successfully"
    );
  };

  const handleBuyStep1Continue = () => {
    setBuyRegion("All Regions");
    if (buyCountry === "IN" && !kycSubmitted) {
      setBuyStep(2);
    } else {
      setBuyStep(3);
    }
  };

  const handleSubmitKyc = () => {
    if (
      !kycBusinessName.trim() ||
      !kycContactName.trim() ||
      !kycEmail.trim() ||
      !kycAddress.trim() ||
      !kycCity.trim() ||
      !kycState.trim() ||
      !kycPostalCode.trim() ||
      !kycSignatory.trim()
    ) {
      toast.error("Please complete all required KYC fields for India (+91)");
      return;
    }
    setKycSubmitted(true);
    toast.success("KYC application submitted for review");
    setBuyStep(3);
  };

  const handleBuyAndActivate = () => {
    const chosen = filteredBuyNumbers.find((n) => n.id === selectedBuyNumberId);
    if (!chosen) {
      toast.error("Please select a phone number to buy");
      return;
    }
    if (!buyFriendlyLabel.trim()) {
      toast.error("Friendly Label is required");
      return;
    }
    onCreateNumber({
      label: buyFriendlyLabel.trim(),
      phoneNumber: chosen.number,
      country: buyCountry,
      priority: 1,
      provider: buyProvider,
      inboundOutbound: "Inbound",
      verified: true,
    });
    setBuyFriendlyLabel("");
    onClose();
    toast.success(`${chosen.number} purchased & activated via ${buyProvider}`);
  };

  const footer =
    mode === "add" ? (
      <div className="flex items-center justify-end gap-2.5 w-full">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt2 hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleAddExistingSubmit}
          className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          Add Number
        </button>
      </div>
    ) : buyStep === 1 ? (
      <div className="flex items-center justify-end gap-2.5 w-full">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt2 hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleBuyStep1Continue}
          className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          Continue
        </button>
      </div>
    ) : buyStep === 2 ? (
      <div className="flex items-center justify-between gap-2.5 w-full">
        <button
          type="button"
          onClick={() => setBuyStep(1)}
          className="px-4 py-2 border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt2 hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleSubmitKyc}
          className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          Submit KYC for Review
        </button>
      </div>
    ) : (
      <div className="flex items-center justify-between gap-2.5 w-full">
        <button
          type="button"
          onClick={() => setBuyStep(buyCountry === "IN" && !kycSubmitted ? 2 : 1)}
          className="px-4 py-2 border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt2 hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleBuyAndActivate}
          className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        >
          Buy &amp; Activate Number
        </button>
      </div>
    );

  const numberFeatureKey = mode === "add" ? "telephony.Add number" : "telephony.Buy number";
  const numberFeatureLabel = mode === "add" ? "Add number" : "Buy number";
  const hasNumberHowItWorks = Boolean(
    getFeatureUpgradeContent(numberFeatureKey, numberFeatureLabel)
  );

  return (
    <>
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "add" ? "Add Number" : "Buy Phone Number"}
      subtitle={
        mode === "add"
          ? "Assign an existing phone number to one of your connected telephony providers."
          : "Complete regulatory KYC when required, pick a number, and activate AI calling automatically."
      }
      headerRight={
        hasNumberHowItWorks ? (
          <HowItWorksButton
            label={mode === "add" ? "How Add Number Works" : "How Buy Number Works"}
            onClick={() => setShowHowItWorksDrawer(true)}
          />
        ) : undefined
      }
      width="max-w-[560px]"
      zIndex={2000}
      bodyClassName="p-5 space-y-5 bg-surface"
      footer={footer}
    >
      {mode === "add" ? (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              Telephony Provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as TelephonyProviderName)}
              className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
            >
              <option value="Twilio">Twilio</option>
              <option value="Plivo">Plivo</option>
              <option value="VoiceLink">VoiceLink</option>
              <option value="Tata Tele">Tata Tele</option>
              <option value="Exotel">Exotel</option>
              <option value="Zadarma">Zadarma</option>
              <option value="Other Provider">Other Provider</option>
            </select>
          </div>

          {(provider === "Plivo" || provider === "VoiceLink") && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border border-line bg-surface-subtle/80">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-fg">
                  Need a new {provider} number?
                </div>
                <div className="text-[11px] text-fg-muted mt-0.5">
                  Buy and activate a phone number directly via {provider}.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBuyProvider(provider);
                  setBuyStep(1);
                  setMode("buy");
                }}
                className="h-8 px-3.5 rounded-lg bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Buy Number
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              SIP Connection
            </label>
            {providerSips.length > 0 ? (
              <select
                value={selectedSipId}
                onChange={(e) => setSelectedSipId(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
              >
                {providerSips.map((sip) => (
                  <option key={sip.id} value={sip.id}>
                    {sip.name} ({sip.apiKey.slice(0, 6)}••••)
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3.5 py-3 rounded-xl border border-dashed border-line-strong bg-surface-subtle flex items-center justify-between gap-3">
                <span className="text-xs text-fg-tertiary">
                  No SIP credentials added yet for {provider}.
                </span>
                {onOpenProviderConfig && (
                  <button
                    type="button"
                    onClick={() => {
                      const providerId = PROVIDER_NAME_TO_ID[provider];
                      onClose();
                      if (providerId) onOpenProviderConfig(providerId);
                    }}
                    className="h-8 px-3 rounded-lg border border-line-strong bg-surface hover:bg-surface-muted text-xs font-semibold text-fg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    + Add SIP
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              Direction
            </label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "inbound" | "outbound")}
              className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
            >
              <option value="outbound">Outbound</option>
              <option value="inbound">Inbound</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              {direction === "inbound" ? "Trunk Name *" : "Label *"}
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={direction === "inbound" ? "e.g. Primary Support Line" : "e.g. US Sales Line"}
              className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              Country
            </label>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
            >
              <option value="US">United States (+1)</option>
              <option value="IN">India (+91)</option>
              <option value="UK">United Kingdom (+44)</option>
              <option value="AU">Australia (+61)</option>
              <option value="CA">Canada (+1)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              Phone Number *
            </label>
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+1 (415) 555-0199"
              className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-mono text-fg-soft outline-none focus:border-brand"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 3-Step Stepper */}
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { n: 1 as BuyStep, label: "Country & Type", show: true },
              { n: 2 as BuyStep, label: "KYC Verification", show: buyCountry === "IN" },
              { n: 3 as BuyStep, label: "Select & Activate", show: true },
            ]
              .filter((s) => s.show)
              .map((step, idx) => {
                const isActive = buyStep === step.n;
                const isDone = buyStep > step.n;
                return (
                  <div
                    key={step.n}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      isActive
                        ? "border-brand bg-primary-50 text-primary-fg-700-alt"
                        : isDone
                          ? "border-success-200 bg-success-50 text-success-fg-700"
                          : "border-line bg-surface text-fg-muted"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                        isActive
                          ? "bg-brand text-fg-on-emphasis"
                          : isDone
                            ? "bg-success-600 text-fg-on-emphasis"
                            : "bg-surface-strong text-fg-tertiary"
                      }`}
                    >
                      {isDone ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                    </span>
                    <span>{step.label}</span>
                  </div>
                );
              })}
          </div>

          {/* Step 1: Country & Type (Vertically stacked rectangular cards) */}
          {buyStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-fg-soft mb-2">
                  Select Country
                </label>
                <div className="flex flex-col gap-2.5">
                  {[
                    {
                      code: "IN" as BuyCountryCode,
                      label: "India (+91)",
                      badge: "KYC Required",
                      badgeStyle: "bg-warning-50 text-warning-fg-700 border border-warning-200/80",
                    },
                    {
                      code: "US" as BuyCountryCode,
                      label: "United States (+1)",
                      badge: "Instant Activation",
                      badgeStyle: "bg-success-50 text-success-fg-700 border border-success-200/80",
                    },
                    {
                      code: "UK" as BuyCountryCode,
                      label: "United Kingdom (+44)",
                      badge: "Instant Activation",
                      badgeStyle: "bg-success-50 text-success-fg-700 border border-success-200/80",
                    },
                  ].map((c) => {
                    const selected = buyCountry === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setBuyCountry(c.code)}
                        className={`w-full flex items-center justify-between gap-2 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? "border-brand bg-primary-50/40 ring-1 ring-brand/20"
                            : "border-line bg-surface hover:border-line-strong"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-xs font-semibold text-fg">
                          <Globe className="w-4 h-4 text-brand-fg" />
                          {c.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${c.badgeStyle}`}>
                          {c.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-soft mb-1.5">
                  Provisioning Provider
                </label>
                <select
                  value={buyProvider}
                  onChange={(e) => setBuyProvider(e.target.value as TelephonyProviderName)}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
                >
                  <option value="VoiceLink">VoiceLink (Managed Provisioning)</option>
                  <option value="Plivo">Plivo</option>
                  <option value="Twilio">Twilio</option>
                </select>
              </div>
            </div>
          )}

          {/* Step 2: KYC Verification (India only, clean vertical stack) */}
          {buyStep === 2 && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand-fg" />
                  <h4 className="m-0 text-xs font-bold uppercase tracking-wider text-fg-soft">
                    Submit New KYC Application (India +91)
                  </h4>
                </div>
                {kycSubmitted && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-success-50 text-success-fg-700">
                    Submitted
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Application Alias
                  </label>
                  <input
                    type="text"
                    value={kycAlias}
                    onChange={(e) => setKycAlias(e.target.value)}
                    placeholder="e.g. Acme India Support Line"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Entity Type
                  </label>
                  <select
                    value={kycEntityType}
                    onChange={(e) => setKycEntityType(e.target.value as "Business" | "Individual")}
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand bg-surface"
                  >
                    <option value="Business">Business</option>
                    <option value="Individual">Individual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Legal Business Name *
                  </label>
                  <input
                    type="text"
                    value={kycBusinessName}
                    onChange={(e) => setKycBusinessName(e.target.value)}
                    placeholder="Registered company name"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Authorized Contact Name *
                  </label>
                  <input
                    type="text"
                    value={kycContactName}
                    onChange={(e) => setKycContactName(e.target.value)}
                    placeholder="Full name of authorized signatory"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Contact Email *
                  </label>
                  <input
                    type="email"
                    value={kycEmail}
                    onChange={(e) => setKycEmail(e.target.value)}
                    placeholder="compliance@company.com"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Registered Address *
                  </label>
                  <input
                    type="text"
                    value={kycAddress}
                    onChange={(e) => setKycAddress(e.target.value)}
                    placeholder="Street address matching business proof"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    value={kycCity}
                    onChange={(e) => setKycCity(e.target.value)}
                    placeholder="e.g. Mumbai"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    State / Province *
                  </label>
                  <input
                    type="text"
                    value={kycState}
                    onChange={(e) => setKycState(e.target.value)}
                    placeholder="e.g. Maharashtra"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Postal Code *
                  </label>
                  <input
                    type="text"
                    value={kycPostalCode}
                    onChange={(e) => setKycPostalCode(e.target.value)}
                    placeholder="e.g. 400001"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                    Authorized Signatory Name *
                  </label>
                  <input
                    type="text"
                    value={kycSignatory}
                    onChange={(e) => setKycSignatory(e.target.value)}
                    placeholder="Name on signatory seal/letter"
                    className="w-full h-9 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                  Required Compliance Documents
                </span>

                {[
                  { label: "Registration Certificate", fileName: kycRegDocName, setFile: setKycRegDocName },
                  { label: "GST Certificate", fileName: kycGstDocName, setFile: setKycGstDocName },
                ].map((doc) => (
                  <div
                    key={doc.label}
                    className="border border-line rounded-xl p-3 flex items-center justify-between gap-3 bg-surface-subtle/50"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCheck2 className="w-4 h-4 text-fg-muted shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-fg-soft">{doc.label}</div>
                        <div className="text-[11px] text-fg-muted truncate">
                          {doc.fileName || "PDF, PNG, JPEG (max 5 MB)"}
                        </div>
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg-secondary cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{doc.fileName ? "Change" : "Upload"}</span>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) doc.setFile(f.name);
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Select & Activate (3 stacked dropdowns + available numbers) */}
          {buyStep === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
                  Friendly Label *
                </label>
                <input
                  type="text"
                  value={buyFriendlyLabel}
                  onChange={(e) => setBuyFriendlyLabel(e.target.value)}
                  placeholder="e.g. India Sales & Support"
                  className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
                />
              </div>

              {/* Three dropdowns one by one */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-fg-secondary mb-1">
                    1. Provider
                  </label>
                  <select
                    value={buyProvider}
                    onChange={(e) => setBuyProvider(e.target.value as TelephonyProviderName)}
                    className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
                  >
                    <option value="VoiceLink">VoiceLink</option>
                    <option value="Plivo">Plivo</option>
                    <option value="Twilio">Twilio</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-fg-secondary mb-1">
                    2. Number Type
                  </label>
                  <select
                    value={buyNumberType}
                    onChange={(e) =>
                      setBuyNumberType(e.target.value as "Local" | "Toll-Free" | "Mobile")
                    }
                    className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
                  >
                    <option value="Local">Local</option>
                    <option value="Toll-Free">Toll-Free</option>
                    <option value="Mobile">Mobile</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-fg-secondary mb-1">
                    3. Region / Area
                  </label>
                  <select
                    value={buyRegion}
                    onChange={(e) => setBuyRegion(e.target.value)}
                    className="w-full h-10 px-3 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft outline-none focus:border-brand"
                  >
                    {REGION_OPTIONS_BY_COUNTRY[buyCountry].map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Area code / digits search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={buyDigitsFilter}
                  onChange={(e) => setBuyDigitsFilter(e.target.value)}
                  placeholder="Filter by digits, area code, or city..."
                  className="w-full h-9 pl-9 pr-3 bg-surface-subtle border border-line rounded-xl text-xs text-fg-soft outline-none focus:border-brand"
                />
              </div>

              {/* Available Numbers List */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {filteredBuyNumbers.length === 0 ? (
                  <div className="border border-dashed border-line rounded-xl p-6 text-center text-xs text-fg-muted">
                    No numbers match your selected filters. Try changing Number Type or Region.
                  </div>
                ) : (
                  filteredBuyNumbers.map((item) => {
                    const isSelected = selectedBuyNumberId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedBuyNumberId(item.id)}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-brand bg-primary-50/40 ring-1 ring-brand/20"
                            : "border-line bg-surface hover:border-line-strong"
                        }`}
                      >
                        <div>
                          <div
                            className="text-xs font-semibold text-fg tabular-nums"
                            style={{ fontFamily: "'JetBrains Mono', monospace" }}
                          >
                            {item.number}
                          </div>
                          <div className="text-[11px] text-fg-muted mt-0.5">{item.city}</div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.voice && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-success-50 text-success-fg-700 border border-success-200/80">
                              Voice
                            </span>
                          )}
                          {item.sms && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-muted text-fg-tertiary border border-line/80">
                              SMS
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </DrawerShell>

    <UpgradeFeatureDrawer
      gate={
        showHowItWorksDrawer
          ? {
              allowed: false,
              moduleId: numberFeatureKey,
              moduleName: numberFeatureLabel,
              targetCategory: "Telephony",
              targetTier: "Included",
            }
          : null
      }
      featureLabel={numberFeatureLabel}
      showUpgradeBanner={false}
      onClose={() => setShowHowItWorksDrawer(false)}
      onExplorePlans={() => setShowHowItWorksDrawer(false)}
    />
    </>
  );
}
