import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { InfoTooltip } from "../help/InfoTooltip";
import ProcessStageSelect from "../ui/ProcessStageSelect";
import { useContactCategories } from "../../../lib/contactCategoriesStore";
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
}: FormSettingsProps) {
  const contactCategories = useContactCategories();

  // Tabs: General, Appearance, Multi-Step, Confirmation
  const [activeTab, setActiveTab] = useState<"general" | "appearance" | "multiStep" | "confirmation">("general");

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
  const [slugValue, setSlugValue] = useState(customUrlSlug || "");
  const [ajaxSubmission, setAjaxSubmission] = useState(true);
  const [saveContinue, setSaveContinue] = useState(false);
  const [autosaveEnabled, setAutosaveEnabled] = useState(true);
  const [formLanguage, setFormLanguage] = useState("English (US)");
  const [timezone, setTimezone] = useState("America/New_York (EST)");

  // Appearance Tab Local Settings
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

  // Confirmation Tab Local Settings
  const [submissionBehavior, setSubmissionBehavior] = useState("Show Message");
  const [successMessage, setSuccessMessage] = useState("Thank you! Your submission has been received.");
  const [redirectUrl, setRedirectUrl] = useState("");
  const [showSummary, setShowSummary] = useState(true);
  const [successAnimation, setSuccessAnimation] = useState(true);

  const tabs: { id: "general" | "appearance" | "multiStep" | "confirmation"; label: string }[] = [
    { id: "general", label: "General" },
    { id: "appearance", label: "Appearance" },
    { id: "multiStep", label: "Multi-Step" },
    { id: "confirmation", label: "Confirmation" },
  ];

  // Helper component for Section Card
  const SectionCard = ({
    id,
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
  }) => {
    const isExpanded = Boolean(expandedSections[id]);
    return (
      <div className="border border-line rounded-[12px] bg-surface shadow-2xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection(id)}
          className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-[14px] font-semibold text-fg"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {title}
            </span>
            {info && <InfoTooltip text={info} />}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {statusPill && (
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  statusPill.isOn
                    ? "bg-success-50 text-success-fg-600-alt border-success-200-alt"
                    : "bg-surface-muted text-fg-muted-alt2 border-line"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {statusPill.label}
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-fg-muted-alt2 transition-transform duration-200 ${
                isExpanded ? "rotate-180" : ""
              }`}
            />
          </div>
        </button>

        {isExpanded && (
          <div className="p-4 pt-3 border-t border-line bg-surface-subtle/40 space-y-3">
            {children}
          </div>
        )}
      </div>
    );
  };

  // Helper component for Toggle Sub-Card
  const ToggleSubCard = ({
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
  }) => (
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
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${
          isOn ? "bg-primary-600-alt" : "bg-surface-strong-alt"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
            isOn ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface border border-line rounded-xl shadow-2xs overflow-hidden">
      {/* 2. SETTINGS TABS (General, Appearance, Multi-Step, Confirmation) */}
      <div className="shrink-0 p-2.5 border-b border-line bg-surface-subtle/70">
        <div className="grid grid-cols-4 gap-1 bg-surface-muted/90 p-1 rounded-lg border border-line">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center py-1.5 px-2.5 rounded-md text-[12px] transition-all cursor-pointer truncate ${
                  isActive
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

      {/* 3. SETTINGS CONTENT PANE */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4">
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

            {/* Section 2: Submission */}
            <SectionCard
              id="general_submission"
              title="Submission"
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

            {/* Section 3: Language & Time */}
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
              info="Control how submissions create contacts and processes"
              statusPill={{
                label: autoCreateClient || createContactIfMissing ? "On" : "Off",
                isOn: autoCreateClient || createContactIfMissing,
              }}
            >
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
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 cursor-pointer ${
                      autoCreateClient ? "bg-primary-600-alt" : "bg-surface-strong-alt"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                        autoCreateClient ? "translate-x-6" : "translate-x-1"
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
              info="Select base theme and primary brand color"
            >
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
                    className={`h-9 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${
                      backgroundTheme === "light"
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
                    className={`h-9 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${
                      backgroundTheme === "dark"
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
                      className={`flex-1 h-9 border rounded-lg text-[12px] font-medium transition-all cursor-pointer ${
                        borderRadius === r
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

        {/* ── CONFIRMATION TAB ── */}
        {activeTab === "confirmation" && (
          <div className="space-y-3">
            {/* Section 1: Submission Action */}
            <SectionCard
              id="confirmation_action"
              title="Submission Action"
              info="Configure post-submission behavior and redirect targets"
            >
              {/* Submission Behavior */}
              <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                <label
                  className="block text-[13px] font-medium text-fg"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Submission Behavior
                </label>
                <Select value={submissionBehavior} onValueChange={setSubmissionBehavior}>
                  <SelectTrigger className="w-full h-9 px-3 border border-line rounded-lg text-[13px] text-fg bg-surface shadow-2xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="Show Message">Show Message</SelectItem>
                    <SelectItem value="Redirect to URL">Redirect to URL</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {submissionBehavior === "Show Message" && (
                <div className="p-3.5 rounded-[10px] bg-surface border border-line shadow-2xs space-y-1.5">
                  <label
                    className="block text-[13px] font-medium text-fg"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Message to show
                  </label>
                  <textarea
                    value={successMessage}
                    onChange={(e) => setSuccessMessage(e.target.value)}
                    placeholder="Thank you! Your submission has been received."
                    className="w-full px-3 py-2 border border-line rounded-lg text-[13px] text-fg focus:outline-none focus:ring-1 focus:ring-primary-600-alt focus:border-primary-600-alt resize-none h-20 shadow-2xs"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  />
                </div>
              )}

              {/* Redirect URL (only when redirecting) */}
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
            </SectionCard>

            {/* Section 3: Post-Submission Display */}
            <SectionCard
              id="confirmation_display"
              title="Post-Submission Display"
              info="Summary and visual completion animations"
            >
              <ToggleSubCard
                label="Show Submission Summary"
                desc="Display an itemized summary of submitted fields on the confirmation screen"
                isOn={showSummary}
                onToggle={() => setShowSummary(!showSummary)}
              />
              <ToggleSubCard
                label="Success Animation"
                desc="Show a celebratory checkmark animation upon successful submission"
                isOn={successAnimation}
                onToggle={() => setSuccessAnimation(!successAnimation)}
              />
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
}
