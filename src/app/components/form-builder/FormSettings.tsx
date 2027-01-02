import React, { useState } from "react";
import { Link } from "react-router";
import { ChevronDown, Plus, Trash2, AlertCircle, ExternalLink } from "lucide-react";
import { InfoTooltip } from "../help/InfoTooltip";
import ProcessStageSelect from "../ui/ProcessStageSelect";
import { useContactCategories } from "../../../lib/contactCategoriesStore";
import { useOrganization } from "../../context/OrganizationContext";
import { AVAILABLE_CONNECTED_ACCOUNTS } from "../../../lib/emailAgentStore";
import { getStoredWhatsAppNumbers } from "../../../lib/useWhatsAppNumbers";
import { getStoredTemplates } from "../../../lib/useWhatsappTemplates";
import { getStoredPhoneNumbers } from "../../../lib/telephonyAdminStore";
import { getStoredMailboxAccounts } from "../../../lib/mailboxStore";
import {
  getStoredForms,
  type FormRecordMode,
  type FormCheckBy,
  type FormSubmissionBehavior,
  type FormFieldMapping,
  type FormConfirmationChannels,
  type PostSubmitWorkflowStep,
} from "../../../data/forms";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

export interface FormSettingsProps {
  formTitle: string;
  formDescription: string;
  onTitleChange: (title: string) => void;
  onDescriptionChange: (description: string) => void;
  onPreview?: () => void;
  onPublish?: () => void;
  autoCreateClient: boolean;
  onAutoCreateClientChange: (val: boolean) => void;
  autoCreateProcessId: string;
  onAutoCreateProcessIdChange: (val: string) => void;
  autoCreateStageId: string;
  onAutoCreateStageIdChange: (val: string) => void;
  createContactIfMissing?: boolean;
  onCreateContactIfMissingChange?: (val: boolean) => void;
  contactCategory?: string;
  onContactCategoryChange?: (val: string) => void;
  customUrlSlug?: string;
  onCustomUrlSlugChange?: (val: string) => void;
  backgroundTheme?: "light" | "dark";
  onBackgroundThemeChange?: (val: "light" | "dark") => void;
  typography?: string;
  onTypographyChange?: (val: string) => void;
  buttonColor?: string;
  onButtonColorChange?: (val: string) => void;
  formLogo?: string;
  onFormLogoChange?: (val: string) => void;
  submitButtonText?: string;
  onSubmitButtonTextChange?: (val: string) => void;
  enableMultiStep?: boolean;
  onEnableMultiStepChange?: (val: boolean) => void;
  progressBar?: string;
  onProgressBarChange?: (val: string) => void;
  progressTracking?: "page" | "field";
  onProgressTrackingChange?: (val: "page" | "field") => void;
  prevButtonText?: string;
  onPrevButtonTextChange?: (val: string) => void;
  nextButtonText?: string;
  onNextButtonTextChange?: (val: string) => void;
  activeTab?: "general" | "appearance" | "multiStep" | "confirmation";
  hideTabs?: boolean;
  currentFormId?: number | string;
  formFields?: Array<{ id?: number | string; name?: string; label?: string; type?: string; sourceFieldKey?: string }>;
  recordMode?: FormRecordMode;
  onRecordModeChange?: (val: FormRecordMode) => void;
  checkBy?: FormCheckBy;
  onCheckByChange?: (val: FormCheckBy) => void;
  useOrgLogo?: boolean;
  onUseOrgLogoChange?: (val: boolean) => void;
  submissionBehavior?: FormSubmissionBehavior;
  onSubmissionBehaviorChange?: (val: FormSubmissionBehavior) => void;
  showConfirmationMessage?: boolean;
  onShowConfirmationMessageChange?: (val: boolean) => void;
  successMessage?: string;
  onSuccessMessageChange?: (val: string) => void;
  redirectUrl?: string;
  onRedirectUrlChange?: (val: string) => void;
  redirectPage?: string;
  onRedirectPageChange?: (val: string) => void;
  redirectWebformId?: string;
  onRedirectWebformIdChange?: (val: string) => void;
  redirectFieldMappings?: FormFieldMapping[];
  onRedirectFieldMappingsChange?: (val: FormFieldMapping[]) => void;
  confirmationChannels?: FormConfirmationChannels;
  onConfirmationChannelsChange?: (val: FormConfirmationChannels) => void;
  postSubmitWorkflows?: PostSubmitWorkflowStep[];
  onPostSubmitWorkflowsChange?: (val: PostSubmitWorkflowStep[]) => void;
}

// Helper component for Section Card (defined at module scope so inputs never remount on re-render)
function SectionCard({
  title,
  info,
  statusPill,
  children,
}: {
  id: string;
  title: string;
  info?: string;
  statusPill?: { label: string; isOn: boolean };
  children: React.ReactNode;
}) {
  return (
    <div className="border border-line rounded-[12px] bg-surface shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-line bg-surface-subtle/60">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {title}
          </span>
          {info && <InfoTooltip text={info} />}
        </div>
        {statusPill && (
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${statusPill.isOn
              ? "bg-success-50 text-success-fg-600-alt border-success-200-alt"
              : "bg-surface-muted text-fg-muted-alt2 border-line"
              }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {statusPill.label}
          </span>
        )}
      </div>
      <div className="p-4 space-y-3">
        {children}
      </div>
    </div>
  );
}

// Helper component for Toggle Sub-Card
function ToggleSubCard({
  label,
  desc,
  info,
  isOn,
  onToggle,
}: {
  label: string;
  desc?: string;
  info?: string;
  isOn: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs flex items-center justify-between gap-3">
      <div className="space-y-0.5 pr-2">
        <div className="flex items-center gap-1.5">
          <label
            className="text-[13px] font-medium text-fg"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {label}
          </label>
          {info && <InfoTooltip text={info} />}
        </div>
        {desc && (
          <p
            className="text-[12px] text-fg-muted-alt2 leading-normal"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {desc}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${isOn ? "bg-primary-600-alt" : "bg-surface-strong-alt"
          }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${isOn ? "translate-x-6" : "translate-x-1"
            }`}
        />
      </button>
    </div>
  );
}

export default function FormSettings({
  formTitle,
  formDescription,
  onTitleChange,
  onDescriptionChange,
  autoCreateClient,
  onAutoCreateClientChange,
  autoCreateProcessId,
  onAutoCreateProcessIdChange,
  autoCreateStageId,
  onAutoCreateStageIdChange,
  createContactIfMissing = false,
  onCreateContactIfMissingChange,
  contactCategory = "",
  onContactCategoryChange,
  customUrlSlug = "",
  onCustomUrlSlugChange,
  backgroundTheme = "light",
  onBackgroundThemeChange,
  typography = "Inter (Modern)",
  onTypographyChange,
  buttonColor = "#007AFF",
  onButtonColorChange,
  formLogo = "",
  onFormLogoChange,
  submitButtonText = "Submit",
  onSubmitButtonTextChange,
  enableMultiStep: propEnableMultiStep,
  onEnableMultiStepChange,
  progressBar: propProgressBar,
  onProgressBarChange,
  progressTracking: propProgressTracking,
  onProgressTrackingChange,
  prevButtonText: propPrevButtonText,
  onPrevButtonTextChange,
  nextButtonText: propNextButtonText,
  onNextButtonTextChange,
  activeTab: controlledActiveTab,
  hideTabs = false,
  currentFormId,
  formFields = [],
  recordMode: propRecordMode,
  onRecordModeChange,
  checkBy: propCheckBy,
  onCheckByChange,
  useOrgLogo: propUseOrgLogo,
  onUseOrgLogoChange,
  submissionBehavior: propSubmissionBehavior,
  onSubmissionBehaviorChange,
  showConfirmationMessage: propShowConfirmationMessage,
  onShowConfirmationMessageChange,
  successMessage: propSuccessMessage,
  onSuccessMessageChange,
  redirectUrl: propRedirectUrl,
  onRedirectUrlChange,
  redirectPage: propRedirectPage,
  onRedirectPageChange,
  redirectWebformId: propRedirectWebformId,
  onRedirectWebformIdChange,
  redirectFieldMappings: propRedirectFieldMappings,
  onRedirectFieldMappingsChange,
  confirmationChannels: propConfirmationChannels,
  onConfirmationChannelsChange,
  postSubmitWorkflows: propPostSubmitWorkflows,
  onPostSubmitWorkflowsChange,
}: FormSettingsProps) {
  const contactCategories = useContactCategories();
  const { activeOrganization } = useOrganization();

  // Tabs: General, Appearance, Multi-Step, Confirmation
  const [internalActiveTab, setInternalActiveTab] = useState<"general" | "appearance" | "multiStep" | "confirmation">("general");
  const activeTab = controlledActiveTab ?? internalActiveTab;
  const setActiveTab = setInternalActiveTab;

  // Collapsible section cards state: first section of each tab is open by default
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    general_basic: true,
    appearance_theme: true,
    multistep_config: true,
    confirmation_action: true,
  });

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // General Tab Local Settings
  const [internalRecordMode, setInternalRecordMode] = useState<FormRecordMode>("add_new");
  const [internalCheckBy, setInternalCheckBy] = useState<FormCheckBy>("phone_or_email");
  const recordMode = propRecordMode ?? internalRecordMode;
  const setRecordMode = onRecordModeChange ?? setInternalRecordMode;
  const checkBy = propCheckBy ?? internalCheckBy;
  const setCheckBy = onCheckByChange ?? setInternalCheckBy;

  const [slugValue, setSlugValue] = useState(customUrlSlug || "");
  const [ajaxSubmission, setAjaxSubmission] = useState(true);
  const [saveContinue, setSaveContinue] = useState(false);
  const [autosaveEnabled, setAutosaveEnabled] = useState(true);
  const [formLanguage, setFormLanguage] = useState("English (US)");
  const [timezone, setTimezone] = useState("America/New_York (EST)");

  // Appearance Tab Local Settings
  const [internalUseOrgLogo, setInternalUseOrgLogo] = useState(false);
  const useOrgLogo = propUseOrgLogo ?? internalUseOrgLogo;
  const setUseOrgLogo = onUseOrgLogoChange ?? setInternalUseOrgLogo;
  const [borderRadius, setBorderRadius] = useState("8");
  const [buttonStyle, setButtonStyle] = useState("Solid");
  const [livePreview, setLivePreview] = useState(true);

  // Multi-Step Tab Local Settings
  const [internalEnableMultiStep, setInternalEnableMultiStep] = useState(false);
  const [internalProgressBar, setInternalProgressBar] = useState("Progress Bar");
  const [internalProgressTracking, setInternalProgressTracking] = useState<"page" | "field">("page");
  const [internalPrevButtonText, setInternalPrevButtonText] = useState("Back");
  const [internalNextButtonText, setInternalNextButtonText] = useState("Next");
  const enableMultiStep = propEnableMultiStep ?? internalEnableMultiStep;
  const setEnableMultiStep = onEnableMultiStepChange ?? setInternalEnableMultiStep;
  const progressBar = propProgressBar ?? internalProgressBar;
  const setProgressBar = onProgressBarChange ?? setInternalProgressBar;
  const progressTracking = propProgressTracking ?? internalProgressTracking;
  const setProgressTracking = onProgressTrackingChange ?? setInternalProgressTracking;
  const prevButtonText = propPrevButtonText ?? internalPrevButtonText;
  const setPrevButtonText = onPrevButtonTextChange ?? setInternalPrevButtonText;
  const nextButtonText = propNextButtonText ?? internalNextButtonText;
  const setNextButtonText = onNextButtonTextChange ?? setInternalNextButtonText;
  const [saveProgress, setSaveProgress] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);

  // Submission Tab Local Settings
  const [internalSubmissionBehavior, setInternalSubmissionBehavior] = useState<FormSubmissionBehavior>("Redirect to Page");
  const [internalShowConfirmationMessage, setInternalShowConfirmationMessage] = useState<boolean>(false);
  const [internalSuccessMessage, setInternalSuccessMessage] = useState("Thank you! Your submission has been received.");
  const [internalRedirectUrl, setInternalRedirectUrl] = useState("");
  const [internalRedirectPage, setInternalRedirectPage] = useState("/patient/status");
  const [internalRedirectWebformId, setInternalRedirectWebformId] = useState("");
  const [internalRedirectFieldMappings, setInternalRedirectFieldMappings] = useState<FormFieldMapping[]>([]);
  const [internalConfirmationChannels, setInternalConfirmationChannels] = useState<FormConfirmationChannels>({
    whatsapp: { enabled: false, message: "Hi, thank you for submitting the form!" },
    email: { enabled: false, message: "Thank you for your submission. We have received your details.", fromEmail: AVAILABLE_CONNECTED_ACCOUNTS.find((a) => a.email !== "all")?.email || "" },
    sms: { enabled: false, message: "Thanks for submitting your form!" },
  });
  const [internalPostSubmitWorkflows, setInternalPostSubmitWorkflows] = useState<PostSubmitWorkflowStep[]>([]);

  const submissionBehavior: FormSubmissionBehavior =
    (propSubmissionBehavior as string) === "Show Message" || !propSubmissionBehavior
      ? internalSubmissionBehavior
      : propSubmissionBehavior;
  const setSubmissionBehavior = onSubmissionBehaviorChange ?? setInternalSubmissionBehavior;
  const showConfirmationMessage = propShowConfirmationMessage ?? internalShowConfirmationMessage;
  const setShowConfirmationMessage = onShowConfirmationMessageChange ?? setInternalShowConfirmationMessage;
  const successMessage = propSuccessMessage ?? internalSuccessMessage;
  const setSuccessMessage = onSuccessMessageChange ?? setInternalSuccessMessage;
  const redirectUrl = propRedirectUrl ?? internalRedirectUrl;
  const setRedirectUrl = onRedirectUrlChange ?? setInternalRedirectUrl;
  const redirectPage = propRedirectPage ?? internalRedirectPage;
  const setRedirectPage = onRedirectPageChange ?? setInternalRedirectPage;
  const redirectWebformId = propRedirectWebformId ?? internalRedirectWebformId;
  const setRedirectWebformId = onRedirectWebformIdChange ?? setInternalRedirectWebformId;
  const redirectFieldMappings = propRedirectFieldMappings ?? internalRedirectFieldMappings;
  const setRedirectFieldMappings = onRedirectFieldMappingsChange ?? setInternalRedirectFieldMappings;
  const confirmationChannels = propConfirmationChannels ?? internalConfirmationChannels;
  const setConfirmationChannels = onConfirmationChannelsChange ?? setInternalConfirmationChannels;
  const postSubmitWorkflows = propPostSubmitWorkflows ?? internalPostSubmitWorkflows;
  const setPostSubmitWorkflows = onPostSubmitWorkflowsChange ?? setInternalPostSubmitWorkflows;

  const [showSummary, setShowSummary] = useState(true);
  const [successAnimation, setSuccessAnimation] = useState(true);

  const tabs: { id: "general" | "appearance" | "multiStep" | "confirmation"; label: string }[] = [
    { id: "general", label: "General" },
    { id: "appearance", label: "Appearance" },
    { id: "multiStep", label: "Multi-Step" },
    { id: "confirmation", label: "Submission" },
  ];

  return (
    <div className={hideTabs ? "flex flex-col" : "flex flex-col h-full bg-surface border border-line rounded-xl shadow-2xs overflow-hidden"}>
      {/* 2. SETTINGS TABS (General, Appearance, Multi-Step, Confirmation) */}
      {!hideTabs && (
        <div className="shrink-0 p-2.5 border-b border-line bg-surface-subtle/70">
          <div className="grid grid-cols-4 gap-1 bg-surface-muted/90 p-1 rounded-lg border border-line">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center py-1.5 px-2.5 rounded-md text-[12px] transition-all cursor-pointer truncate ${isActive
                    ? "bg-surface text-fg font-semibold shadow-2xs border border-line"
                    : "bg-transparent text-fg-muted-alt2 font-medium hover:text-fg hover:bg-surface/50"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SETTINGS CONTENT PANE */}
      <div className={hideTabs ? "space-y-3" : "flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4"}>
        {/* ── GENERAL TAB ── */}
        {activeTab === "general" && (
          <div className="space-y-3">
            {/* Section 1: Basic Details */}
            <SectionCard
              id="general_basic"
              title="Basic Details"
              info="Configure the form name, public description, and custom URL slug"
            >
              {/* Form Title */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Form Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => onTitleChange(e.target.value)}
                  placeholder="e.g. Patient Intake Form"
                  className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt shadow-2xs"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                />
              </div>

              {/* Form Description */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Form Description
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => onDescriptionChange(e.target.value)}
                  placeholder="Explain the purpose of this form to submitters..."
                  className="w-full px-3 py-2 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt resize-none h-20 shadow-2xs"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                />
              </div>

              {/* Form URL Slug */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Form URL Slug
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="text-[12px] text-fg-muted-alt2 font-mono shrink-0 select-none"
                    style={{ fontFamily: "monospace" }}
                  >
                    /forms/
                  </span>
                  <input
                    type="text"
                    value={slugValue}
                    onChange={(e) => {
                      const val = e.target.value.toLowerCase().replace(/\s+/g, "-");
                      setSlugValue(val);
                      onCustomUrlSlugChange?.(val);
                    }}
                    placeholder="contact-us"
                    className="flex-1 h-9 px-3 border border-line rounded-lg text-[13px] text-fg font-mono focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt shadow-2xs"
                    style={{ fontFamily: "monospace" }}
                  />
                </div>
              </div>
            </SectionCard>

            {/* Section 2: Language & Time */}
            <SectionCard
              id="general_language"
              title="Language & Time"
              info="Set the default language and timezone for timestamps"
            >
              {/* Form Language */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Form Language
                </label>
                <Select value={formLanguage} onValueChange={setFormLanguage}>
                  <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="English (US)">English (US)</SelectItem>
                    <SelectItem value="Spanish">Spanish</SelectItem>
                    <SelectItem value="French">French</SelectItem>
                    <SelectItem value="German">German</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Timezone */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Timezone
                </label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="America/New_York (EST)">America/New_York (EST)</SelectItem>
                    <SelectItem value="America/Los_Angeles (PST)">America/Los_Angeles (PST)</SelectItem>
                    <SelectItem value="Europe/London (GMT)">Europe/London (GMT)</SelectItem>
                    <SelectItem value="Asia/Tokyo (JST)">Asia/Tokyo (JST)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </SectionCard>

            {/* Section 4: Contact Settings */}
            <SectionCard
              id="general_client"
              title="Contact Settings"
              info="Control how submissions create or update contacts and processes"
              statusPill={{
                label: autoCreateClient || createContactIfMissing ? "On" : "Off",
                isOn: autoCreateClient || createContactIfMissing,
              }}
            >
              {/* Record Mode & Check By */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-3">
                <div className="space-y-1.5">
                  <label
                    className="block text-[13px] font-medium text-fg"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Record Mode
                  </label>
                  <Select value={recordMode} onValueChange={(v) => setRecordMode(v as FormRecordMode)}>
                    <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[700]">
                      <SelectItem value="add_new">Add all as new records</SelectItem>
                      <SelectItem value="update_or_add">Update existing and add new</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label
                    className="block text-[13px] font-medium text-fg"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Check By
                  </label>
                  <Select value={checkBy} onValueChange={(v) => setCheckBy(v as FormCheckBy)}>
                    <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[700]">
                      <SelectItem value="phone_or_email">Phone / Email</SelectItem>
                      <SelectItem value="phone_only">Phone only</SelectItem>
                      <SelectItem value="email_only">Email only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <ToggleSubCard
                label="Create contact if it doesn't exist"
                desc="If the submitter's phone or email doesn't match an existing contact, a new contact is created. Name and Phone fields are added to the form by default."
                isOn={createContactIfMissing}
                onToggle={() => onCreateContactIfMissingChange?.(!createContactIfMissing)}
              />

              {createContactIfMissing && (
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                  <label
                    className="block text-[13px] font-medium text-fg"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Contact Category <span className="text-danger-fg-500">*</span>
                  </label>
                  <Select
                    value={contactCategory || "__none__"}
                    onValueChange={(val) => onContactCategoryChange?.(val === "__none__" ? "" : val)}
                  >
                    <SelectTrigger className={`w-full h-9 px-3 border rounded-lg text-[13px] text-fg bg-surface shadow-2xs ${contactCategory ? "border-line" : "border-warning-400"}`}>
                      <SelectValue placeholder="-- Choose a contact category --" />
                    </SelectTrigger>
                    <SelectContent className="z-[700]">
                      <SelectItem value="__none__">-- Choose a contact category --</SelectItem>
                      {contactCategories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[12px] text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                    New contacts created by this form are added under this category.
                  </p>
                </div>
              )}

              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5 pr-2">
                    <div className="flex items-center gap-1.5">
                      <label
                        className="text-[13px] font-medium text-fg"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        Assign a new Process on every submission
                      </label>
                      <InfoTooltip text="When on, every submission creates a new process record for the contact, filled with the submitted fields, at the stage below." />
                    </div>
                    <p
                      className="text-[12px] text-fg-muted-alt2 leading-normal"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Each time this form is submitted, a new process ID is created for that contact with the submitted field values.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAutoCreateClientChange(!autoCreateClient)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${autoCreateClient ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                      }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${autoCreateClient ? "translate-x-6" : "translate-x-1"
                        }`}
                    />
                  </button>
                </div>

                {autoCreateClient && (
                  <div className="pt-3 border-t border-line">
                    <ProcessStageSelect
                      selectedProcess={autoCreateProcessId}
                      selectedStage={autoCreateStageId}
                      onProcessChange={onAutoCreateProcessIdChange}
                      onStageChange={onAutoCreateStageIdChange}
                      theme="standard"
                    />
                  </div>
                )}
              </div>
            </SectionCard>
          </div>
        )}

        {/* ── APPEARANCE TAB ── */}
        {activeTab === "appearance" && (
          <div className="space-y-3">
            {/* Section 1: Theme & Colors */}
            <SectionCard
              id="appearance_theme"
              title="Theme & Colors"
              info="Select base theme, organization logo, and primary brand color"
            >
              {/* Use organization logo */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5 pr-2">
                    <label
                      className="text-[13px] font-medium text-fg"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Use organization logo
                    </label>
                    <p
                      className="text-[12px] text-fg-muted-alt2"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Display the logo configured in Settings &gt; Organization &gt; General
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUseOrgLogo(!useOrgLogo)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${useOrgLogo ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                      }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${useOrgLogo ? "translate-x-6" : "translate-x-1"
                        }`}
                    />
                  </button>
                </div>

                {useOrgLogo && (
                  activeOrganization?.logo ? (
                    <div className="pt-2 border-t border-line flex items-center gap-3">
                      <div className="h-10 px-3 rounded-lg border border-line bg-surface-subtle flex items-center justify-center overflow-hidden">
                        <img
                          src={activeOrganization.logo}
                          alt={activeOrganization.name || "Organization Logo"}
                          className="h-6 w-auto max-w-[140px] object-contain"
                        />
                      </div>
                      <span className="text-xs text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Using {activeOrganization.name} logo
                      </span>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-line flex items-center justify-between gap-2 text-xs text-amber-700 bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2">
                      <span className="flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        No organization logo uploaded yet.
                      </span>
                      <Link
                        to="/settings?tab=organization"
                        className="inline-flex items-center gap-1 font-semibold text-primary-fg-600 hover:underline shrink-0"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        Upload in Settings
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  )
                )}
              </div>

              {/* Theme Selector */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onBackgroundThemeChange?.("light")}
                    className={`h-9 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${backgroundTheme === "light"
                      ? "border-2 border-primary-600-alt bg-primary-50/70 text-primary-fg-600-alt font-semibold"
                      : "border border-line bg-surface text-fg-muted-alt2 hover:border-line-strong-alt"
                      }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => onBackgroundThemeChange?.("dark")}
                    className={`h-9 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${backgroundTheme === "dark"
                      ? "border-2 border-primary-600-alt bg-emphasis text-fg-on-emphasis font-semibold"
                      : "border border-line bg-surface text-fg-muted-alt2 hover:border-line-strong-alt"
                      }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Dark
                  </button>
                </div>
              </div>

              {/* Primary Color */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Primary Color
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={buttonColor}
                    onChange={(e) => onButtonColorChange?.(e.target.value)}
                    className="w-10 h-9 p-0.5 border border-line rounded-lg cursor-pointer shrink-0 bg-surface"
                  />
                  <input
                    type="text"
                    value={buttonColor}
                    onChange={(e) => onButtonColorChange?.(e.target.value)}
                    className="flex-1 h-9 px-3 border border-line rounded-lg text-[13px] font-mono text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt"
                    style={{ fontFamily: "monospace" }}
                  />
                </div>
              </div>
            </SectionCard>

            {/* Section 2: Typography & Styling */}
            <SectionCard
              id="appearance_typography"
              title="Typography & Styling"
              info="Set font family, element corner radiuses, and button appearance"
            >
              {/* Font Family */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Font Family
                </label>
                <Select value={typography} onValueChange={(v) => onTypographyChange?.(v)}>
                  <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="Inter (Modern)">Inter (Modern)</SelectItem>
                    <SelectItem value="Roboto (Clean)">Roboto (Clean)</SelectItem>
                    <SelectItem value="Open Sans (Friendly)">Open Sans (Friendly)</SelectItem>
                    <SelectItem value="Montserrat (Elegant)">Montserrat (Elegant)</SelectItem>
                    <SelectItem value="DM Sans (Default)">DM Sans (Default)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Border Radius */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Border Radius
                </label>
                <div className="flex gap-2">
                  {["0", "4", "8", "12"].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setBorderRadius(r)}
                      className={`flex-1 h-9 border rounded-lg text-[12px] font-medium transition-all cursor-pointer ${borderRadius === r
                        ? "border-primary-600-alt bg-primary-50/70 text-primary-fg-600-alt font-semibold"
                        : "border-line bg-surface text-fg-muted-alt2 hover:border-line-strong-alt"
                        }`}
                      style={{ borderRadius: `${r}px`, fontFamily: "Outfit, sans-serif" }}
                    >
                      {r}px
                    </button>
                  ))}
                </div>
              </div>

              {/* Button Style */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Button Style
                </label>
                <Select value={buttonStyle} onValueChange={setButtonStyle}>
                  <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="Solid">Solid</SelectItem>
                    <SelectItem value="Outline">Outline</SelectItem>
                    <SelectItem value="Ghost">Ghost</SelectItem>
                    <SelectItem value="Gradient">Gradient</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Submit Button Text */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Submit Button Label
                </label>
                <input
                  type="text"
                  value={submitButtonText}
                  onChange={(e) => onSubmitButtonTextChange?.(e.target.value)}
                  placeholder="Submit"
                  className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt shadow-2xs"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                />
              </div>
            </SectionCard>

            {/* Section 3: Preview Options */}
            <SectionCard
              id="appearance_preview"
              title="Preview Options"
              info="Synchronize form builder changes immediately in the live preview"
              statusPill={{ label: livePreview ? "On" : "Off", isOn: livePreview }}
            >
              <ToggleSubCard
                label="Live Preview"
                desc="Render real-time visual updates on the left canvas as you type"
                isOn={livePreview}
                onToggle={() => setLivePreview(!livePreview)}
              />
            </SectionCard>
          </div>
        )}

        {/* ── MULTI-STEP TAB ── */}
        {activeTab === "multiStep" && (
          <div className="space-y-3">
            {/* Section 1: Multi-Step Configuration */}
            <SectionCard
              id="multistep_config"
              title="Multi-Step Configuration"
              info="Configure multi-page navigation and progress indicators"
              statusPill={{ label: enableMultiStep ? "On" : "Off", isOn: enableMultiStep }}
            >
              <ToggleSubCard
                label="Enable Multi-Step"
                desc="Split long forms across multiple interactive steps"
                isOn={enableMultiStep}
                onToggle={() => setEnableMultiStep(!enableMultiStep)}
              />

              {enableMultiStep && (
                <>
                  <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                    <label
                      className="block text-[13px] font-medium text-fg"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Progress Bar Style
                    </label>
                    <Select value={progressBar} onValueChange={setProgressBar}>
                      <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[700]">
                        <SelectItem value="Progress Bar">Progress Bar</SelectItem>
                        <SelectItem value="Step Circles">Step Circles</SelectItem>
                        <SelectItem value="Numbered Steps">Numbered Steps</SelectItem>
                        <SelectItem value="None">None</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                    <label
                      className="block text-[13px] font-medium text-fg"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Progress Entity
                    </label>
                    <Select
                      value={progressTracking}
                      onValueChange={(val) => setProgressTracking(val as "page" | "field")}
                    >
                      <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[700]">
                        <SelectItem value="page">Page Wise</SelectItem>
                        <SelectItem value="field">Field Wise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </SectionCard>

            {/* Section 2: Progress & Behavior */}
            <SectionCard
              id="multistep_behavior"
              title="Progress & Behavior"
              info="Configure auto-scrolling and page progress persistence"
            >
              <ToggleSubCard
                label="Save Progress"
                desc="Persist user entries across steps in local storage"
                isOn={saveProgress}
                onToggle={() => setSaveProgress(!saveProgress)}
              />
              <ToggleSubCard
                label="Auto-Scroll Between Pages"
                desc="Smoothly scroll to top of form when navigating between steps"
                isOn={autoScroll}
                onToggle={() => setAutoScroll(!autoScroll)}
              />
            </SectionCard>
          </div>
        )}

        {/* ── SUBMISSION TAB (renamed from Confirmation) ── */}
        {activeTab === "confirmation" && (() => {
          const allWebforms = getStoredForms().filter(
            (f) => currentFormId === undefined || String(f.id) !== String(currentFormId)
          );
          const connectedMailboxes = getStoredMailboxAccounts().filter((a) => a.status === "connected");
          const connectedEmails =
            connectedMailboxes.length > 0
              ? connectedMailboxes.map((a) => ({ email: a.email, label: `${a.name} (${a.email})` }))
              : AVAILABLE_CONNECTED_ACCOUNTS.filter((a) => a.email !== "all");
          const whatsappAccounts = getStoredWhatsAppNumbers();
          const whatsappTemplates = getStoredTemplates();
          const allPhoneNumbers = getStoredPhoneNumbers();
          const smsAccounts = (() => {
            const smsCapable = allPhoneNumbers.filter((p) => p.capabilities?.includes("sms"));
            return smsCapable.length > 0 ? smsCapable : allPhoneNumbers;
          })();
          const currentFormFieldOptions = (formFields || []).map((f, idx) => {
            const label = f.label || f.name || `Field ${idx + 1}`;
            const key = f.sourceFieldKey || label;
            return { key, label };
          });

          const PORTAL_PAGE_FIELDS: Record<string, { key: string; label: string }[]> = {
            "/patient/book": [
              { key: "name", label: "Patient Name" },
              { key: "phone", label: "Phone Number" },
              { key: "email", label: "Email Address" },
              { key: "notes", label: "Visit Notes" },
            ],
            "/patient/profile": [
              { key: "name", label: "Full Name" },
              { key: "phone", label: "Phone Number" },
              { key: "email", label: "Email Address" },
              { key: "address", label: "Address" },
            ],
            "/patient/pay": [
              { key: "amount", label: "Payment Amount" },
              { key: "email", label: "Receipt Email" },
              { key: "phone", label: "Phone Number" },
            ],
          };

          const selectedWebform = allWebforms.find((f) => String(f.id) === String(redirectWebformId));
          const targetFields: { key: string; label: string }[] =
            submissionBehavior === "Redirect to Page"
              ? PORTAL_PAGE_FIELDS[redirectPage] || []
              : submissionBehavior === "Redirect to Webform" && selectedWebform
                ? (selectedWebform.fields || []).map((f, i) => ({
                  key: f.sourceFieldKey || f.label || `field_${i + 1}`,
                  label: f.label || `Field ${i + 1}`,
                }))
                : [];

          const addMappingRow = () => {
            const firstTarget = targetFields[0]?.key || "";
            const firstSource = currentFormFieldOptions[0]?.key || "";
            setRedirectFieldMappings([
              ...redirectFieldMappings,
              { id: `map_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, targetField: firstTarget, sourceField: firstSource },
            ]);
          };

          const updateMappingRow = (id: string, patch: Partial<FormFieldMapping>) => {
            setRedirectFieldMappings(
              redirectFieldMappings.map((m) => (m.id === id ? { ...m, ...patch } : m))
            );
          };

          const removeMappingRow = (id: string) => {
            setRedirectFieldMappings(redirectFieldMappings.filter((m) => m.id !== id));
          };

          const addWorkflowStep = () => {
            setPostSubmitWorkflows([
              ...postSubmitWorkflows,
              {
                id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: `API Step ${postSubmitWorkflows.length + 1}`,
                url: "",
                method: "POST",
                format: "json",
                headers: [],
                bodyMode: "all_fields",
                bodyRows: [],
                condition: { enabled: false, field: currentFormFieldOptions[0]?.key || "", operator: "is", value: "" },
              },
            ]);
          };

          const updateWorkflowStep = (id: string, patch: Partial<PostSubmitWorkflowStep>) => {
            setPostSubmitWorkflows(
              postSubmitWorkflows.map((s) => (s.id === id ? { ...s, ...patch } : s))
            );
          };

          const removeWorkflowStep = (id: string) => {
            setPostSubmitWorkflows(postSubmitWorkflows.filter((s) => s.id !== id));
          };

          return (
            <div className="space-y-3">
              {/* a) Redirect */}
              <SectionCard
                id="confirmation_action"
                title="Redirect"
                info="Configure where to redirect users after submission with optional field pre-fill"
              >
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                  <label
                    className="block text-[13px] font-medium text-fg"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Redirect Target
                  </label>
                  <Select
                    value={submissionBehavior}
                    onValueChange={(v) => setSubmissionBehavior(v as FormSubmissionBehavior)}
                  >
                    <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[700]">
                      <SelectItem value="Redirect to URL">Redirect to URL</SelectItem>
                      <SelectItem value="Redirect to Page">Redirect to Page</SelectItem>
                      <SelectItem value="Redirect to Webform">Redirect to Webform</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {submissionBehavior === "Redirect to URL" && (
                  <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                    <label
                      className="block text-[13px] font-medium text-fg"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Redirect URL
                    </label>
                    <input
                      type="url"
                      value={redirectUrl}
                      onChange={(e) => setRedirectUrl(e.target.value)}
                      placeholder="https://example.com/thank-you"
                      className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg font-mono focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt shadow-2xs"
                      style={{ fontFamily: "monospace" }}
                    />
                  </div>
                )}

                {submissionBehavior === "Redirect to Page" && (
                  <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                    <label
                      className="block text-[13px] font-medium text-fg"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Client Portal Page
                    </label>
                    <Select value={redirectPage} onValueChange={setRedirectPage}>
                      <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[700]">
                        <SelectItem value="/patient/status">Dashboard / Status</SelectItem>
                        <SelectItem value="/patient/book">Book Appointment</SelectItem>
                        <SelectItem value="/patient/tasks">My Tasks</SelectItem>
                        <SelectItem value="/patient/documents">Documents &amp; Records</SelectItem>
                        <SelectItem value="/patient/forms">Forms &amp; Questionnaires</SelectItem>
                        <SelectItem value="/patient/profile">My Profile</SelectItem>
                        <SelectItem value="/patient/bill">Bills &amp; Invoices</SelectItem>
                        <SelectItem value="/patient/pay">Make a Payment</SelectItem>
                        <SelectItem value="/patient/resources">Resources</SelectItem>
                        <SelectItem value="/patient/messages">Messages</SelectItem>
                        <SelectItem value="/patient/care-bot">Care Bot</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {submissionBehavior === "Redirect to Webform" && (
                  <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                    <label
                      className="block text-[13px] font-medium text-fg"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Target Webform
                    </label>
                    <Select
                      value={redirectWebformId || "__none__"}
                      onValueChange={(v) => setRedirectWebformId(v === "__none__" ? "" : v)}
                    >
                      <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                        <SelectValue placeholder="-- Choose a webform --" />
                      </SelectTrigger>
                      <SelectContent className="z-[700]">
                        <SelectItem value="__none__">-- Choose a webform --</SelectItem>
                        {allWebforms.map((wf) => (
                          <SelectItem key={wf.id} value={String(wf.id)}>
                            {wf.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Field Mapping (shown when selected Page or Webform has fields) */}
                {(submissionBehavior === "Redirect to Page" || submissionBehavior === "Redirect to Webform") &&
                  targetFields.length > 0 && (
                    <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[12px] font-semibold text-fg"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          Field Mapping
                        </span>
                        <button
                          type="button"
                          onClick={addMappingRow}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Mapping
                        </button>
                      </div>

                      {redirectFieldMappings.length === 0 ? (
                        <p className="text-xs text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Map submitted fields from this form to pre-fill the target fields on redirect.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {redirectFieldMappings.map((row) => (
                            <div key={row.id} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                              <Select
                                value={row.targetField || "__none__"}
                                onValueChange={(v) =>
                                  updateMappingRow(row.id, { targetField: v === "__none__" ? "" : v })
                                }
                              >
                                <SelectTrigger className="h-8 px-2.5 border border-line rounded-lg text-xs text-fg bg-surface">
                                  <SelectValue placeholder="Target field" />
                                </SelectTrigger>
                                <SelectContent className="z-[700]">
                                  <SelectItem value="__none__">Target field...</SelectItem>
                                  {targetFields.map((tf) => (
                                    <SelectItem key={tf.key} value={tf.key}>
                                      {tf.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>

                              <Select
                                value={row.sourceField || "__none__"}
                                onValueChange={(v) =>
                                  updateMappingRow(row.id, { sourceField: v === "__none__" ? "" : v })
                                }
                              >
                                <SelectTrigger className="h-8 px-2.5 border border-line rounded-lg text-xs text-fg bg-surface">
                                  <SelectValue placeholder="This form's field" />
                                </SelectTrigger>
                                <SelectContent className="z-[700]">
                                  <SelectItem value="__none__">This form&apos;s field...</SelectItem>
                                  {currentFormFieldOptions.map((sf) => (
                                    <SelectItem key={sf.key} value={sf.key}>
                                      {sf.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>

                              <button
                                type="button"
                                onClick={() => removeMappingRow(row.id)}
                                className="p-1.5 rounded-lg text-fg-muted hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Remove mapping"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
              </SectionCard>

              {/* b) Send confirmation message */}
              <SectionCard
                id="confirmation_messages"
                title="Send confirmation message"
                info="Show an on-screen message or send confirmation messages to the default channel fields upon submission"
                statusPill={{
                  label:
                    showConfirmationMessage ||
                      confirmationChannels.whatsapp.enabled ||
                      confirmationChannels.email.enabled ||
                      confirmationChannels.sms.enabled
                      ? "On"
                      : "Off",
                  isOn:
                    showConfirmationMessage ||
                    confirmationChannels.whatsapp.enabled ||
                    confirmationChannels.email.enabled ||
                    confirmationChannels.sms.enabled,
                }}
              >
                {/* Show Message */}
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Show Message
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowConfirmationMessage(!showConfirmationMessage)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${showConfirmationMessage ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${showConfirmationMessage ? "translate-x-6" : "translate-x-1"
                          }`}
                      />
                    </button>
                  </div>
                  {showConfirmationMessage && (
                    <textarea
                      value={successMessage}
                      onChange={(e) => setSuccessMessage(e.target.value)}
                      placeholder="Thank you! Your submission has been received."
                      className="w-full px-3 py-2 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt resize-none h-20"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    />
                  )}
                </div>

                {/* WhatsApp */}
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                      WhatsApp
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmationChannels({
                          ...confirmationChannels,
                          whatsapp: {
                            ...confirmationChannels.whatsapp,
                            enabled: !confirmationChannels.whatsapp.enabled,
                            fromAccountId:
                              confirmationChannels.whatsapp.fromAccountId ||
                              whatsappAccounts[0]?.id ||
                              "",
                          },
                        })
                      }
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${confirmationChannels.whatsapp.enabled ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${confirmationChannels.whatsapp.enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                      />
                    </button>
                  </div>
                  {confirmationChannels.whatsapp.enabled && (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Connected Account
                        </label>
                        <Select
                          value={confirmationChannels.whatsapp.fromAccountId || whatsappAccounts[0]?.id || "__none__"}
                          onValueChange={(v) =>
                            setConfirmationChannels({
                              ...confirmationChannels,
                              whatsapp: {
                                ...confirmationChannels.whatsapp,
                                fromAccountId: v === "__none__" ? "" : v,
                              },
                            })
                          }
                        >
                          <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                            <SelectValue placeholder="Select WhatsApp account" />
                          </SelectTrigger>
                          <SelectContent className="z-[700]">
                            {whatsappAccounts.length === 0 ? (
                              <SelectItem value="__none__">No WhatsApp account connected</SelectItem>
                            ) : (
                              whatsappAccounts.map((acc) => (
                                <SelectItem key={acc.id} value={acc.id}>
                                  {acc.name || acc.displayPhoneNumber}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Template
                        </label>
                        <Select
                          value={confirmationChannels.whatsapp.templateId || "__custom__"}
                          onValueChange={(v) => {
                            if (v === "__custom__") {
                              setConfirmationChannels({
                                ...confirmationChannels,
                                whatsapp: { ...confirmationChannels.whatsapp, templateId: "" },
                              });
                              return;
                            }
                            const tpl = whatsappTemplates.find((t) => t.id === v);
                            setConfirmationChannels({
                              ...confirmationChannels,
                              whatsapp: {
                                ...confirmationChannels.whatsapp,
                                templateId: v,
                                message: tpl?.bodyText || confirmationChannels.whatsapp.message,
                              },
                            });
                          }}
                        >
                          <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                            <SelectValue placeholder="Custom message or template" />
                          </SelectTrigger>
                          <SelectContent className="z-[700]">
                            <SelectItem value="__custom__">Custom message</SelectItem>
                            {whatsappTemplates.map((tpl) => (
                              <SelectItem key={tpl.id} value={tpl.id}>
                                {tpl.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <textarea
                        value={confirmationChannels.whatsapp.message}
                        onChange={(e) =>
                          setConfirmationChannels({
                            ...confirmationChannels,
                            whatsapp: { ...confirmationChannels.whatsapp, message: e.target.value },
                          })
                        }
                        placeholder="WhatsApp confirmation message..."
                        className="w-full px-3 py-2 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt resize-none h-16"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      />
                    </div>
                  )}
                </div>

                {/* Email */}
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Email
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmationChannels({
                          ...confirmationChannels,
                          email: {
                            ...confirmationChannels.email,
                            enabled: !confirmationChannels.email.enabled,
                            fromEmail:
                              confirmationChannels.email.fromEmail ||
                              connectedEmails[0]?.email ||
                              "",
                          },
                        })
                      }
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${confirmationChannels.email.enabled ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${confirmationChannels.email.enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                      />
                    </button>
                  </div>
                  {confirmationChannels.email.enabled && (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                          From
                        </label>
                        <Select
                          value={confirmationChannels.email.fromEmail || connectedEmails[0]?.email || "__none__"}
                          onValueChange={(v) =>
                            setConfirmationChannels({
                              ...confirmationChannels,
                              email: { ...confirmationChannels.email, fromEmail: v === "__none__" ? "" : v },
                            })
                          }
                        >
                          <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                            <SelectValue placeholder="Select connected email" />
                          </SelectTrigger>
                          <SelectContent className="z-[700]">
                            {connectedEmails.map((acc) => (
                              <SelectItem key={acc.email} value={acc.email}>
                                {acc.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <textarea
                        value={confirmationChannels.email.message}
                        onChange={(e) =>
                          setConfirmationChannels({
                            ...confirmationChannels,
                            email: { ...confirmationChannels.email, message: e.target.value },
                          })
                        }
                        placeholder="Email confirmation message..."
                        className="w-full px-3 py-2 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt resize-none h-16"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      />
                    </div>
                  )}
                </div>

                {/* SMS */}
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                      SMS
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmationChannels({
                          ...confirmationChannels,
                          sms: {
                            ...confirmationChannels.sms,
                            enabled: !confirmationChannels.sms.enabled,
                            fromAccountId:
                              confirmationChannels.sms.fromAccountId ||
                              smsAccounts[0]?.id ||
                              "",
                          },
                        })
                      }
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${confirmationChannels.sms.enabled ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${confirmationChannels.sms.enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                      />
                    </button>
                  </div>
                  {confirmationChannels.sms.enabled && (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Connected Account
                        </label>
                        <Select
                          value={confirmationChannels.sms.fromAccountId || smsAccounts[0]?.id || "__none__"}
                          onValueChange={(v) =>
                            setConfirmationChannels({
                              ...confirmationChannels,
                              sms: { ...confirmationChannels.sms, fromAccountId: v === "__none__" ? "" : v },
                            })
                          }
                        >
                          <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                            <SelectValue placeholder="Select SMS number" />
                          </SelectTrigger>
                          <SelectContent className="z-[700]">
                            {smsAccounts.length === 0 ? (
                              <SelectItem value="__none__">No SMS number connected</SelectItem>
                            ) : (
                              smsAccounts.map((acc) => (
                                <SelectItem key={acc.id} value={acc.id}>
                                  {acc.assignedTo ? `${acc.assignedTo} (${acc.number})` : `${acc.number} (${acc.provider})`}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <textarea
                        value={confirmationChannels.sms.message}
                        onChange={(e) =>
                          setConfirmationChannels({
                            ...confirmationChannels,
                            sms: { ...confirmationChannels.sms, message: e.target.value },
                          })
                        }
                        placeholder="SMS confirmation message..."
                        className="w-full px-3 py-2 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt resize-none h-16"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      />
                    </div>
                  )}
                </div>
              </SectionCard>

              {/* c) Post-Submit Workflows */}
              <SectionCard
                id="confirmation_workflows"
                title="Post-Submit Workflows"
                info="Send submissions to webhooks or APIs, in order"
                statusPill={{
                  label: `${postSubmitWorkflows.length} ${postSubmitWorkflows.length === 1 ? "Step" : "Steps"}`,
                  isOn: postSubmitWorkflows.length > 0,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] text-fg-muted-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                    Send submissions to webhooks or APIs, in order
                  </p>
                  <button
                    type="button"
                    onClick={addWorkflowStep}
                    className="px-2.5 h-8 rounded-lg bg-primary-50/70 hover:bg-primary-50 text-primary-fg-600 border border-primary-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add API Step
                  </button>
                </div>

                {postSubmitWorkflows.length > 0 && (
                  <div className="space-y-3">
                    {postSubmitWorkflows.map((step, stepIdx) => {
                      const isGet = step.method === "GET";
                      return (
                        <div
                          key={step.id}
                          className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
                            <span
                              className="text-xs font-bold text-fg-secondary"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              Step {stepIdx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeWorkflowStep(step.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>

                          {/* Name */}
                          <div className="space-y-1">
                            <label className="block text-[12px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                              Name
                            </label>
                            <input
                              type="text"
                              value={step.name}
                              onChange={(e) => updateWorkflowStep(step.id, { name: e.target.value })}
                              placeholder={`API Step ${stepIdx + 1}`}
                              className="w-full h-8 px-2.5 border border-line rounded-lg text-xs text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            />
                          </div>

                          {/* Request URL + Method */}
                          <div className="grid grid-cols-[1fr_100px] gap-2">
                            <div className="space-y-1">
                              <label className="block text-[12px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                                Request URL <span className="text-danger-fg-500">*</span>
                              </label>
                              <input
                                type="url"
                                value={step.url}
                                onChange={(e) => updateWorkflowStep(step.id, { url: e.target.value })}
                                placeholder="https://api.example.com/hook?name={{fields.name}}"
                                className="w-full h-8 px-2.5 border border-line rounded-lg text-xs font-mono text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[12px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                                Method
                              </label>
                              <Select
                                value={step.method}
                                onValueChange={(v) =>
                                  updateWorkflowStep(step.id, {
                                    method: v as PostSubmitWorkflowStep["method"],
                                  })
                                }
                              >
                                <SelectTrigger className="h-8 px-2 border border-line rounded-lg text-xs text-fg bg-surface">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="z-[700]">
                                  <SelectItem value="POST">POST</SelectItem>
                                  <SelectItem value="GET">GET</SelectItem>
                                  <SelectItem value="PUT">PUT</SelectItem>
                                  <SelectItem value="PATCH">PATCH</SelectItem>
                                  <SelectItem value="DELETE">DELETE</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          {/* Format & Body (hidden for GET) */}
                          {!isGet && (
                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <label className="block text-[12px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                                  Format
                                </label>
                                <Select
                                  value={step.format}
                                  onValueChange={(v) =>
                                    updateWorkflowStep(step.id, { format: v as "json" | "form_data" })
                                  }
                                >
                                  <SelectTrigger className="h-8 px-2 border border-line rounded-lg text-xs text-fg bg-surface">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="z-[700]">
                                    <SelectItem value="json">JSON</SelectItem>
                                    <SelectItem value="form_data">Form data</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-1">
                                <label className="block text-[12px] font-medium text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                                  Body
                                </label>
                                <Select
                                  value={step.bodyMode}
                                  onValueChange={(v) =>
                                    updateWorkflowStep(step.id, { bodyMode: v as "all_fields" | "select_fields" })
                                  }
                                >
                                  <SelectTrigger className="h-8 px-2 border border-line rounded-lg text-xs text-fg bg-surface">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="z-[700]">
                                    <SelectItem value="all_fields">All fields</SelectItem>
                                    <SelectItem value="select_fields">Select fields</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          )}

                          {/* Select fields body rows (hidden for GET) */}
                          {!isGet && step.bodyMode === "select_fields" && (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted-alt2">
                                  Body Fields
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateWorkflowStep(step.id, {
                                      bodyRows: [
                                        ...step.bodyRows,
                                        {
                                          id: `br_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                          key: "",
                                          valueType: "field",
                                          value: currentFormFieldOptions[0]?.key || "",
                                        },
                                      ],
                                    })
                                  }
                                  className="text-xs font-semibold text-primary-fg-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  Add Row
                                </button>
                              </div>
                              {step.bodyRows.map((br) => (
                                <div key={br.id} className="grid grid-cols-[1fr_76px_1fr_auto] gap-1.5 items-center">
                                  <input
                                    type="text"
                                    value={br.key}
                                    onChange={(e) =>
                                      updateWorkflowStep(step.id, {
                                        bodyRows: step.bodyRows.map((r) =>
                                          r.id === br.id ? { ...r, key: e.target.value } : r
                                        ),
                                      })
                                    }
                                    placeholder="Key"
                                    className="h-8 px-2 border border-line rounded-lg text-xs text-fg"
                                  />
                                  <Select
                                    value={br.valueType}
                                    onValueChange={(v) =>
                                      updateWorkflowStep(step.id, {
                                        bodyRows: step.bodyRows.map((r) =>
                                          r.id === br.id
                                            ? {
                                              ...r,
                                              valueType: v as "field" | "text",
                                              value: v === "field" ? currentFormFieldOptions[0]?.key || "" : "",
                                            }
                                            : r
                                        ),
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-8 px-1.5 border border-line rounded-lg text-[11px] text-fg bg-surface">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="z-[700]">
                                      <SelectItem value="field">Field</SelectItem>
                                      <SelectItem value="text">Text</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  {br.valueType === "field" ? (
                                    <Select
                                      value={br.value || "__none__"}
                                      onValueChange={(v) =>
                                        updateWorkflowStep(step.id, {
                                          bodyRows: step.bodyRows.map((r) =>
                                            r.id === br.id ? { ...r, value: v === "__none__" ? "" : v } : r
                                          ),
                                        })
                                      }
                                    >
                                      <SelectTrigger className="h-8 px-2 border border-line rounded-lg text-xs text-fg bg-surface">
                                        <SelectValue placeholder="Field" />
                                      </SelectTrigger>
                                      <SelectContent className="z-[700]">
                                        <SelectItem value="__none__">Field...</SelectItem>
                                        {currentFormFieldOptions.map((sf) => (
                                          <SelectItem key={sf.key} value={sf.key}>
                                            {sf.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  ) : (
                                    <input
                                      type="text"
                                      value={br.value}
                                      onChange={(e) =>
                                        updateWorkflowStep(step.id, {
                                          bodyRows: step.bodyRows.map((r) =>
                                            r.id === br.id ? { ...r, value: e.target.value } : r
                                          ),
                                        })
                                      }
                                      placeholder="Fixed text"
                                      className="h-8 px-2 border border-line rounded-lg text-xs text-fg"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateWorkflowStep(step.id, {
                                        bodyRows: step.bodyRows.filter((r) => r.id !== br.id),
                                      })
                                    }
                                    className="p-1 rounded text-fg-muted hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Headers */}
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted-alt2">
                                Headers
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateWorkflowStep(step.id, {
                                    headers: [
                                      ...step.headers,
                                      { id: `hd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, key: "", value: "" },
                                    ],
                                  })
                                }
                                className="text-xs font-semibold text-primary-fg-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                Add Header
                              </button>
                            </div>
                            {step.headers.map((hd) => (
                              <div key={hd.id} className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={hd.key}
                                  onChange={(e) =>
                                    updateWorkflowStep(step.id, {
                                      headers: step.headers.map((h) =>
                                        h.id === hd.id ? { ...h, key: e.target.value } : h
                                      ),
                                    })
                                  }
                                  placeholder="Header key"
                                  className="h-8 px-2 border border-line rounded-lg text-xs text-fg"
                                />
                                <input
                                  type="text"
                                  value={hd.value}
                                  onChange={(e) =>
                                    updateWorkflowStep(step.id, {
                                      headers: step.headers.map((h) =>
                                        h.id === hd.id ? { ...h, value: e.target.value } : h
                                      ),
                                    })
                                  }
                                  placeholder="Value"
                                  className="h-8 px-2 border border-line rounded-lg text-xs text-fg"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateWorkflowStep(step.id, {
                                      headers: step.headers.filter((h) => h.id !== hd.id),
                                    })
                                  }
                                  className="p-1 rounded text-fg-muted hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          {/* Optional Condition */}
                          <div className="space-y-1.5 pt-1 border-t border-line">
                            <label className="inline-flex items-center gap-2 text-xs font-medium text-fg cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(step.condition?.enabled)}
                                onChange={(e) =>
                                  updateWorkflowStep(step.id, {
                                    condition: {
                                      enabled: e.target.checked,
                                      field: step.condition?.field || currentFormFieldOptions[0]?.key || "",
                                      operator: step.condition?.operator || "is",
                                      value: step.condition?.value || "",
                                    },
                                  })
                                }
                                className="rounded border-line"
                              />
                              Run only if
                            </label>
                            {step.condition?.enabled && (
                              <div className="grid grid-cols-[1fr_80px_1fr] gap-1.5 items-center">
                                <Select
                                  value={step.condition.field || "__none__"}
                                  onValueChange={(v) =>
                                    updateWorkflowStep(step.id, {
                                      condition: { ...step.condition!, field: v === "__none__" ? "" : v },
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 px-2 border border-line rounded-lg text-xs text-fg bg-surface">
                                    <SelectValue placeholder="Field" />
                                  </SelectTrigger>
                                  <SelectContent className="z-[700]">
                                    <SelectItem value="__none__">Field...</SelectItem>
                                    {currentFormFieldOptions.map((sf) => (
                                      <SelectItem key={sf.key} value={sf.key}>
                                        {sf.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Select
                                  value={step.condition.operator}
                                  onValueChange={(v) =>
                                    updateWorkflowStep(step.id, {
                                      condition: { ...step.condition!, operator: v as "is" | "is_not" },
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 px-2 border border-line rounded-lg text-xs text-fg bg-surface">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="z-[700]">
                                    <SelectItem value="is">is</SelectItem>
                                    <SelectItem value="is_not">is not</SelectItem>
                                  </SelectContent>
                                </Select>
                                <input
                                  type="text"
                                  value={step.condition.value}
                                  onChange={(e) =>
                                    updateWorkflowStep(step.id, {
                                      condition: { ...step.condition!, value: e.target.value },
                                    })
                                  }
                                  placeholder="Value"
                                  className="h-8 px-2 border border-line rounded-lg text-xs text-fg"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </SectionCard>

              {/* d) Submission Options (moved from General) */}
              <SectionCard
                id="submission_options"
                title="Submission Options"
                info="Configure AJAX submission, resume later, and auto-save behavior"
                statusPill={{ label: ajaxSubmission ? "On" : "Off", isOn: ajaxSubmission }}
              >
                <ToggleSubCard
                  label="Enable AJAX Submission"
                  desc="Submit without a full page reload for a faster client experience"
                  isOn={ajaxSubmission}
                  onToggle={() => setAjaxSubmission(!ajaxSubmission)}
                />
                <ToggleSubCard
                  label="Save & Continue Later"
                  desc="Allow clients to save their progress and resume via an email link"
                  isOn={saveContinue}
                  onToggle={() => setSaveContinue(!saveContinue)}
                />
                <ToggleSubCard
                  label="Draft Autosave"
                  desc="Automatically save user input locally while filling the form"
                  isOn={autosaveEnabled}
                  onToggle={() => setAutosaveEnabled(!autosaveEnabled)}
                />
              </SectionCard>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
