import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useLocation, useParams, useBlocker, Link as RouterLink } from "react-router";
import { createPortal } from "react-dom";
import {
  Plus,
  Sliders,
  X,
  Trash2,
  GripVertical,
  Settings as SettingsIcon,
  Minus,
  ChevronDown,
  ChevronRight,
  Upload,
  Star,
  Calendar,
  Clock,
  MapPin,
  Code,
  Minus as MinusIcon,
  Palette,
  Copy,
  User,
  Users,
  Workflow,
  CalendarCheck,
  PhoneCall,
  Wrench,
  Building2,
  LayoutGrid,
  Mail,
  Phone,
  Tag,
  Hash,
  Link,
  ToggleLeft,
  ShieldCheck,
  EyeOff,
  Eye,
  Type,
  AlignLeft,
  Circle,
  Square,
  ListChecks,
  ArrowLeft,
  ArrowRight,
  Check,
  Scissors,
  PenTool,
  CreditCard,
  Braces,
  FileText,
  Pencil,
} from "lucide-react";
import defaultMaLogo from "../../imports/ma_logo-1.png";
import { Button } from "../components/ui/Button";
import DrawerShell from "../components/ui/DrawerShell";
import { toast } from "sonner";
import FieldRenderer from "../components/form-builder/FieldRenderer";
import FormSettings from "../components/form-builder/FormSettings";
import PageHeader from "../components/layout/PageHeader";
import { useClientFields } from "../context/ClientFieldsContext";
import type { CustomField } from "../context/ClientFieldsContext";
import { useFieldRegistry, FieldModule, FieldInputType } from "../context/FieldRegistryContext";
import type { FieldDefinition } from "../context/FieldRegistryContext";
import VariablePickerButton from "../components/process/VariablePickerButton";
import DocumentSelectFieldsModal from "../components/ui/DocumentSelectFieldsModal";
import { getStoredProcesses } from "../../lib/useProcessStore";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { CreateFieldModal, SelectFieldsModal } from "../components/help/FieldManager";
import {
  INITIAL_FORMS,
  getStoredForms,
  type FormRecordMode,
  type FormCheckBy,
  type FormSubmissionBehavior,
  type FormFieldMapping,
  type FormConfirmationChannels,
  type PostSubmitWorkflowStep,
} from "../../data/forms";
import { useOrganization } from "../context/OrganizationContext";
import { AVAILABLE_CONNECTED_ACCOUNTS } from "../../lib/emailAgentStore";

interface FieldOption {
  id: number;
  label: string;
  value: string;
  sourceVariable?: string;
}

interface FormField {
  id: number;
  name: string;
  type: string;
  placeholder: string;
  required: boolean;
  essential: boolean;
  label?: string;
  helpText?: string;
  validation?: string;
  options?: FieldOption[];
  allowOther?: boolean;
  defaultValue?: string;
  module?: FieldModule;
  sourceType?: "system" | "custom" | "template";
  sourceFieldKey?: string;
  customCssClass?: string;
  hiddenField?: boolean;
  readOnly?: boolean;
  appointmentPipelineId?: string;
  invoicePipelineId?: string;
  collectAdvancePayment?: boolean;
  advancePercentage?: number;
  linkedAppointmentFieldId?: number;
  paymentMode?: string;
  pageIndex?: number;
  conditionalLogic?: {
    enabled: boolean;
    action: "show" | "hide";
    match: "all" | "any";
    rules: Array<{ id: string; fieldId: string; operator: string; value: string }>;
  };
  validationRules?: {
    match: "all" | "any";
    rules: Array<{ id: string; operator: string; value?: string; errorMessage?: string }>;
  };
}

interface Template {
  id: number;
  name: string;
  fields: string[];
  buttonText: string;
  description: string;
  stats: string;
}

export interface FormBuilderProps {
  isDrawer?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  initialForm?: any;
  formId?: number | string;
  returnTo?: string | { tab: string; flowId: number };
  onSaveSuccess?: (savedForm: any) => void;
}

export default function FormBuilder({
  isDrawer = false,
  isOpen = true,
  onClose,
  initialForm: propInitialForm,
  formId: propFormId,
  returnTo: propReturnTo,
  onSaveSuccess,
}: FormBuilderProps = {}): React.ReactElement | null {
  const navigate = useNavigate();
  const location = useLocation();
  const { formId: routeFormId } = useParams<{ formId?: string }>();
  const { getAllFields, addCustomField } = useFieldRegistry();
  const { customFieldsClients } = useClientFields();
  const [variableModalTarget, setVariableModalTarget] = useState<
    | { kind: "option"; optionId: number }
    | { kind: "condition"; ruleId: string }
    | { kind: "validation"; ruleId: string }
    | null
  >(null);
  const [previewPage, setPreviewPage] = useState(0);
  const [activeBuilderPage, setActiveBuilderPage] = useState(0);
  const [builderPageCount, setBuilderPageCount] = useState(1);
  const allProcesses = getStoredProcesses();
  const appointmentPipelines = allProcesses.filter((p) => p.entityType === "appointment");
  const invoicePipelines = allProcesses.filter((p) => p.entityType === "invoice");
  const systemFields = getAllFields("client").filter(f => f.source === "system");
  const template = location.state?.template as Template | undefined;
  const locationForm = location.state?.form as any;
  const routeForm = useMemo(() => {
    if (!routeFormId) return undefined;
    return getStoredForms().find((f) => String(f.id) === String(routeFormId));
  }, [routeFormId]);
  const existingForm = propInitialForm !== undefined ? propInitialForm : (locationForm ?? routeForm);
  const isFormNotFound = !isDrawer && Boolean(routeFormId) && !existingForm && !template;
  const returnTo = propReturnTo !== undefined ? propReturnTo : location.state?.returnTo;

  // Stable formId for new or existing forms
  const [formId, setFormId] = useState<number>(() => Number(existingForm?.id ?? propFormId ?? routeFormId ?? Date.now()));
  useEffect(() => {
    if (existingForm?.id) {
      setFormId(Number(existingForm.id));
    }
  }, [existingForm?.id]);

  const sidebarInputRef = useRef<HTMLInputElement>(null);
  const sidebarSelectRef = useRef<HTMLInputElement>(null);
  // optionSourceRefs not needed with replace mode — removed

  const [currentTab, setCurrentTab] = useState<"build" | "design">("build");
  const activeStepIndex = currentTab === "build" ? 1 : 2;
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [submitButtonText, setSubmitButtonText] = useState("");
  const [enableMultiStep, setEnableMultiStep] = useState(false);
  const [progressBar, setProgressBar] = useState("Progress Bar");
  const [progressTracking, setProgressTracking] = useState<"page" | "field">("page");
  const [prevButtonText, setPrevButtonText] = useState("Back");
  const [nextButtonText, setNextButtonText] = useState("Next");
  const [backgroundTheme, setBackgroundTheme] = useState<"light" | "dark">("light");
  const [typography, setTypography] = useState("Open Sans (Friendly)");
  const [buttonColor, setButtonColor] = useState("#007AFF");
  const [formLogo, setFormLogo] = useState("");
  const [customUrlSlug, setCustomUrlSlug] = useState("");
  const [selectedField, setSelectedField] = useState<FormField | null>(null);
  const [showFieldSettings, setShowFieldSettings] = useState(false);
  const [draggedFieldType, setDraggedFieldType] = useState<string | null>(null);
  const [draggedFieldId, setDraggedFieldId] = useState<number | null>(null);
  const [dropTargetId, setDropTargetId] = useState<number | null>(null);
  const [hoveredFieldId, setHoveredFieldId] = useState<number | null>(null);
  const [fieldValues, setFieldValues] = useState<{ [key: number]: any }>({});
  const [activeSection, setActiveSection] = useState<string>("general");
  const toggleSection = (section: string) => {
    setActiveSection((prev) => (prev === section ? "" : section));
  };

  // Auto-create client state
  const [autoCreateClient, setAutoCreateClient] = useState(existingForm?.autoCreateClient ?? false);
  const [autoCreateProcessId, setAutoCreateProcessId] = useState(existingForm?.autoCreateProcessId ?? "");
  const [autoCreateStageId, setAutoCreateStageId] = useState(existingForm?.autoCreateStageId ?? "");
  const [contactCategory, setContactCategory] = useState<string>(existingForm?.contactCategory ?? "");
  const [createContactIfMissing, setCreateContactIfMissing] = useState<boolean>(existingForm?.createContactIfMissing ?? false);
  const { activeOrganization } = useOrganization();
  const [recordMode, setRecordMode] = useState<FormRecordMode>(existingForm?.recordMode ?? "add_new");
  const [checkBy, setCheckBy] = useState<FormCheckBy>(existingForm?.checkBy ?? "phone_or_email");
  const [useOrgLogo, setUseOrgLogo] = useState<boolean>(existingForm?.useOrgLogo ?? false);
  const [submissionBehavior, setSubmissionBehavior] = useState<FormSubmissionBehavior>(
    (existingForm?.submissionBehavior as string) === "Show Message" || !existingForm?.submissionBehavior
      ? "Redirect to Page"
      : existingForm.submissionBehavior
  );
  const [showConfirmationMessage, setShowConfirmationMessage] = useState<boolean>(
    existingForm?.showConfirmationMessage ?? false
  );
  const [successMessage, setSuccessMessage] = useState<string>(
    existingForm?.successMessage ?? "Thank you! Your submission has been received."
  );
  const [redirectUrl, setRedirectUrl] = useState<string>(existingForm?.redirectUrl ?? "");
  const [redirectPage, setRedirectPage] = useState<string>(existingForm?.redirectPage ?? "/patient/status");
  const [redirectWebformId, setRedirectWebformId] = useState<string>(existingForm?.redirectWebformId ?? "");
  const [redirectFieldMappings, setRedirectFieldMappings] = useState<FormFieldMapping[]>(
    existingForm?.redirectFieldMappings ?? []
  );
  const defaultFromEmail = AVAILABLE_CONNECTED_ACCOUNTS.find((a) => a.email !== "all")?.email || "";
  const [confirmationChannels, setConfirmationChannels] = useState<FormConfirmationChannels>(
    existingForm?.confirmationChannels ?? {
      whatsapp: { enabled: false, message: "Hi, thank you for submitting the form!" },
      email: { enabled: false, message: "Thank you for your submission. We have received your details.", fromEmail: defaultFromEmail },
      sms: { enabled: false, message: "Thanks for submitting your form!" },
    }
  );
  const migrateLegacyWorkflows = (formObj: any): PostSubmitWorkflowStep[] => {
    if (Array.isArray(formObj?.postSubmitWorkflows) && formObj.postSubmitWorkflows.length > 0) {
      return formObj.postSubmitWorkflows;
    }
    const legacyUrl = formObj?.basicWebhookUrl || formObj?.webhookUrl;
    if (legacyUrl && String(legacyUrl).trim()) {
      return [
        {
          id: "wf_legacy_1",
          name: "Webhook Step 1",
          url: String(legacyUrl).trim(),
          method: "POST",
          format: "json",
          headers: [],
          bodyMode: "all_fields",
          bodyRows: [],
          condition: { enabled: false, field: "", operator: "is", value: "" },
        },
      ];
    }
    return [];
  };
  const [postSubmitWorkflows, setPostSubmitWorkflows] = useState<PostSubmitWorkflowStep[]>(() =>
    migrateLegacyWorkflows(existingForm)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [showFormSettingsDrawer, setShowFormSettingsDrawer] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"general" | "appearance" | "multiStep" | "confirmation">("general");
  const [showPreviewDrawer, setShowPreviewDrawer] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const savedSnapshotRef = useRef<string | null>(null);
  const allowNavigationRef = useRef(false);

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        formTitle,
        formDescription,
        formFields,
        submitButtonText,
        enableMultiStep,
        progressBar,
        progressTracking,
        prevButtonText,
        nextButtonText,
        backgroundTheme,
        typography,
        buttonColor,
        formLogo,
        customUrlSlug,
        autoCreateClient,
        autoCreateProcessId,
        autoCreateStageId,
        contactCategory,
        createContactIfMissing,
        recordMode,
        checkBy,
        useOrgLogo,
        submissionBehavior,
        showConfirmationMessage,
        successMessage,
        redirectUrl,
        redirectPage,
        redirectWebformId,
        redirectFieldMappings,
        confirmationChannels,
        postSubmitWorkflows,
      }),
    [
      formTitle,
      formDescription,
      formFields,
      submitButtonText,
      enableMultiStep,
      progressBar,
      progressTracking,
      prevButtonText,
      nextButtonText,
      backgroundTheme,
      typography,
      buttonColor,
      formLogo,
      customUrlSlug,
      autoCreateClient,
      autoCreateProcessId,
      autoCreateStageId,
      contactCategory,
      createContactIfMissing,
      recordMode,
      checkBy,
      useOrgLogo,
      submissionBehavior,
      showConfirmationMessage,
      successMessage,
      redirectUrl,
      redirectPage,
      redirectWebformId,
      redirectFieldMappings,
      confirmationChannels,
      postSubmitWorkflows,
    ]
  );

  const hasUnsavedChanges =
    !isFormNotFound && savedSnapshotRef.current !== null && savedSnapshotRef.current !== currentSnapshot;

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !isDrawer &&
      hasUnsavedChanges &&
      !allowNavigationRef.current &&
      currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (isDrawer || !hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDrawer, hasUnsavedChanges]);

  // Contact Settings: when "create contact if it doesn't exist" is on, the form always carries Name + Phone
  const handleCreateContactIfMissingChange = (val: boolean) => {
    setCreateContactIfMissing(val);
    if (!val) return;
    setFormFields((prev) => {
      const has = (key: string, type: string, labelRe: RegExp) =>
        prev.some((f) => f.sourceFieldKey === key || f.type === type || labelRe.test(f.label || f.name || ""));
      const next = [...prev];
      const stamp = Date.now();
      if (!has("name", "__none__", /^(full\s*)?name$/i)) {
        next.unshift({
          id: stamp, name: "Name", label: "Name", type: "text", placeholder: "Full name",
          required: true, essential: true, module: "client" as any, sourceType: "system", sourceFieldKey: "name",
        } as FormField);
      }
      if (!has("phone", "tel", /phone/i)) {
        const nameIdx = next.findIndex((f) => f.sourceFieldKey === "name");
        next.splice(nameIdx >= 0 ? nameIdx + 1 : 0, 0, {
          id: stamp + 1, name: "Phone", label: "Phone", type: "tel", placeholder: "Phone number",
          required: true, essential: true, validation: "phone", module: "client" as any, sourceType: "system", sourceFieldKey: "phone",
        } as FormField);
      }
      return next;
    });
  };

  // Confirmation channels: toggling a channel on adds its default field if missing
  const handleConfirmationChannelsChange = (nextChannels: FormConfirmationChannels) => {
    setConfirmationChannels(nextChannels);
    setFormFields((prev) => {
      const next = [...prev];
      const stamp = Date.now();
      if (nextChannels.whatsapp.enabled) {
        const hasWa = next.some(
          (f) => f.sourceFieldKey === "whatsapp_number" || /whatsapp/i.test(f.label || f.name || "")
        );
        if (!hasWa) {
          next.push({
            id: stamp + 1,
            name: "WhatsApp Number",
            label: "WhatsApp Number",
            type: "tel",
            placeholder: "+1 (555) 000-0000",
            required: false,
            essential: true,
            validation: "phone",
            module: "client" as any,
            sourceType: "system",
            sourceFieldKey: "whatsapp_number",
          } as FormField);
        }
      }
      if (nextChannels.email.enabled) {
        const hasEmail = next.some(
          (f) => f.sourceFieldKey === "email" || f.type === "email" || /^email$/i.test(f.label || f.name || "")
        );
        if (!hasEmail) {
          next.push({
            id: stamp + 2,
            name: "Email",
            label: "Email",
            type: "email",
            placeholder: "you@company.com",
            required: false,
            essential: true,
            module: "client" as any,
            sourceType: "system",
            sourceFieldKey: "email",
          } as FormField);
        }
      }
      if (nextChannels.sms.enabled) {
        const hasPhone = next.some(
          (f) =>
            f.sourceFieldKey === "phone" ||
            (f.type === "tel" && !/whatsapp/i.test(f.label || f.name || "")) ||
            /^phone(\s*number)?$/i.test(f.label || f.name || "")
        );
        if (!hasPhone) {
          next.push({
            id: stamp + 3,
            name: "Phone",
            label: "Phone",
            type: "tel",
            placeholder: "+1 (555) 000-0000",
            required: false,
            essential: true,
            validation: "phone",
            module: "client" as any,
            sourceType: "system",
            sourceFieldKey: "phone",
          } as FormField);
        }
      }
      return next;
    });
  };

  // Inline custom field creation state
  const [showInlineCreateField, setShowInlineCreateField] = useState(false);
  const [inlineFieldLabel, setInlineFieldLabel] = useState("");
  const [inlineFieldType, setInlineFieldType] = useState("TEXT");
  const [inlineFieldRequired, setInlineFieldRequired] = useState(false);

  const [sidebarSections, setSidebarSections] = useState<{ [key: string]: boolean }>({
    formElements: true,
    existingFields: true,
  });

  // State for SelectFieldsModal
  const [showSelectFieldModal, setShowSelectFieldModal] = useState(false);

  // Step progress ring popover state
  const [isProgressPopoverOpen, setIsProgressPopoverOpen] = useState(false);
  const progressPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (progressPopoverRef.current && !progressPopoverRef.current.contains(event.target as Node)) {
        setIsProgressPopoverOpen(false);
      }
    }
    if (isProgressPopoverOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isProgressPopoverOpen]);

  const toggleSidebarSection = (section: string) => {
    setSidebarSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  // Smart type inference for system/custom fields
  const inferFieldFromSystem = (sysKey: string): Partial<FormField> => {
    if (sysKey === "email") return { type: "email", validation: "email" };
    if (sysKey === "phone") return { type: "tel", validation: "phone" };
    if (sysKey === "status" || sysKey === "processes") {
      const sf = systemFields.find(f => f.key === sysKey);
      return {
        type: "select",
        options: sf?.options?.map((o, idx) => ({ id: typeof o.id === "number" ? o.id : idx + 1, label: o.label, value: String(o.value ?? "") })) ?? [],
      };
    }
    return { type: "text" };
  };

  const inferFieldFromCustom = (cf: CustomField): Partial<FormField> => {
    const t = cf.type.toUpperCase();
    if (t === "SIGNATURE" || t === "DRAWING") return { type: "signature" };
    if (t === "DATE") return { type: "date" };
    if (t === "DATE_TIME" || t === "DATETIME") return { type: "time" };
    if (t === "DROPDOWN" || t === "LIST" || t === "SELECT") return { type: "select", options: [{ id: 1, label: "Option 1", value: "option_1" }, { id: 2, label: "Option 2", value: "option_2" }] };
    if (t === "MULTISELECT" || t === "MULTI_SELECT") return { type: "multiselect", options: [{ id: 1, label: "Option 1", value: "option_1" }, { id: 2, label: "Option 2", value: "option_2" }] };
    if (t === "YES_NO" || t === "YESNO") return { type: "radio", options: [{ id: 1, label: "Yes", value: "yes" }, { id: 2, label: "No", value: "no" }] };
    if (t === "NUMBER" || t === "MONEY") return { type: "number" };
    if (t === "LINK" || t === "WHATSAPP_LINK") return { type: "url" };
    if (t === "FILE") return { type: "file" };
    if (t === "RATING") return { type: "rating" };
    if (t === "TEXTAREA" || t === "RICHTEXT") return { type: "textarea" };
    return { type: "text" };
  };

  /**
   * Directly build a FormField from a FieldDefinition and push it onto the
   * canvas. This is the single source-of-truth for registry-linked fields.
   * Using a FieldDefinition directly avoids the React async state-update delay
   * that occurs when looking up a freshly-added custom field from the context.
   */
  const addFormFieldFromDefinition = (sf: FieldDefinition, source: "system" | "custom" | "template") => {
    const isAlreadyAdded = formFields.some(
      f => f.sourceFieldKey === sf.key && f.module === sf.module
    );
    if (isAlreadyAdded) {
      toast.info(`"${sf.label}" is already in the form`);
      return;
    }
    const newField: FormField = {
      id: Date.now(),
      name: sf.label,
      type: sf.inputType === "signature" || sf.inputType === "drawing" ? "signature" :
        sf.inputType === "rating" ? "rating" :
        sf.inputType === "file" ? "file" :
        sf.inputType === "multiselect" ? "multiselect" :
        sf.inputType === "email" ? "email" :
        sf.inputType === "tel" ? "tel" :
        sf.inputType === "select" || sf.inputType === "list" ? "select" :
        sf.inputType === "date" ? "date" :
        sf.inputType === "date_time" ? "time" :
        sf.inputType === "number" || sf.inputType === "money" ? "number" :
        sf.inputType === "textarea" || sf.inputType === "richtext" ? "textarea" :
        sf.inputType === "link" || sf.inputType === "whatsapp_link" ? "url" :
        sf.inputType === "yes_no" ? "radio" :
        "text",
      placeholder: sf.placeholder || `Enter ${sf.label.toLowerCase()}`,
      required: sf.required || false,
      essential: ["name", "email", "phone"].includes(sf.key) && sf.module === "client",
      label: sf.label,
      helpText: "",
      validation: sf.validation || "",
      options: sf.options?.map((o, idx) => ({ id: typeof o.id === "number" ? o.id : idx + 1, label: o.label, value: String(o.value ?? "") })) ||
        (sf.inputType === "yes_no" ? [{ id: 1, label: "Yes", value: "yes" }, { id: 2, label: "No", value: "no" }] : undefined),
      allowOther: false,
      defaultValue: "",
      sourceType: source,
      sourceFieldKey: sf.key,
      module: sf.module as FieldModule,
    };
    setFormFields(prev => [...prev, newField]);
    setSelectedField(newField);
    setShowFieldSettings(true);
    toast.success(`${sf.label} field added`);
  };

  /** Look up a field in the registry then delegate to addFormFieldFromDefinition. */
  const handleAddRegistryField = (fieldKey: string, module: FieldModule, source: "system" | "custom" | "template") => {
    const fields = getAllFields(module);
    const sf = fields.find(f => f.key === fieldKey);
    if (!sf) return;
    addFormFieldFromDefinition(sf, source);
  };

  const handleAddSystemField = (key: string) => {
    const sf = systemFields.find(f => f.key === key);
    if (!sf) return;
    const inferred = inferFieldFromSystem(key);
    const newField: FormField = {
      id: Date.now(),
      name: sf.label,
      type: inferred.type ?? "text",
      placeholder: sf.placeholder,
      required: false,
      essential: ["name", "email", "phone"].includes(key),
      label: sf.label,
      helpText: "",
      validation: inferred.validation ?? "",
      options: inferred.options,
      allowOther: false,
      defaultValue: "",
      sourceType: "system",
      sourceFieldKey: key,
    };
    setFormFields(prev => [...prev, newField]);
    setSelectedField(newField);
    setShowFieldSettings(true);
    toast.success(`${sf.label} field added`);
  };

  const handleAddCustomField = (cf: CustomField) => {
    const inferred = inferFieldFromCustom(cf);
    const newField: FormField = {
      id: Date.now(),
      name: cf.label,
      type: inferred.type ?? "text",
      placeholder: `Enter ${cf.label.toLowerCase()}`,
      required: cf.required,
      essential: false,
      label: cf.label,
      helpText: "",
      validation: "",
      options: inferred.options,
      allowOther: false,
      defaultValue: "",
      sourceType: "custom",
      sourceFieldKey: cf.key,
    };
    setFormFields(prev => [...prev, newField]);
    setSelectedField(newField);
    setShowFieldSettings(true);
    toast.success(`${cf.label} field added`);
  };

  const handleInlineCreateField = () => {
    if (!inlineFieldLabel.trim()) {
      toast.error("Please enter a field name");
      return;
    }
    const created = addCustomField("client", {
      label: inlineFieldLabel.trim(),
      key: inlineFieldLabel.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""),
      inputType: (inlineFieldType.toLowerCase() === "dropdown" ? "select" : inlineFieldType.toLowerCase()) as FieldInputType,
      required: inlineFieldRequired,
      showAlways: false,
      sourceFormId: formId,
      module: "client",
    });
    const newCf: CustomField = {
      id: created.id,
      label: created.label,
      key: created.key,
      type: created.inputType.toUpperCase(),
      required: created.required || false,
      showAlways: created.showAlways,
      sourceFormId: created.sourceFormId,
    };
    setInlineFieldLabel("");
    setInlineFieldType("TEXT");
    setInlineFieldRequired(false);
    setShowInlineCreateField(false);
    handleAddCustomField(newCf);
    toast.success(`Custom field "${newCf.label}" created and added`);
  };

  useEffect(() => {
    allowNavigationRef.current = false;
    if (template) {
      const nextTitle = template.name;
      const nextDesc = template.name === "Contact Form"
        ? "We'd love to hear from you. Fill out the form below and we'll get back to you within 24 hours."
        : template.description;
      const nextBtn = template.buttonText;
      const defaultFields: FormField[] = template.fields.map((field, idx) => ({
        id: idx + 1,
        name: field,
        type: field === "Email" ? "email" : field === "Phone" ? "phone" : field.toLowerCase().includes("message") || field.toLowerCase().includes("details") || field.toLowerCase().includes("requirements") ? "textarea" : "text",
        placeholder: `Enter your ${field.toLowerCase()}`,
        required: true,
        essential: idx < 3,
      }));
      setFormTitle(nextTitle);
      setFormDescription(nextDesc);
      setSubmitButtonText(nextBtn);
      setFormFields(defaultFields);
      savedSnapshotRef.current = JSON.stringify({
        formTitle: nextTitle,
        formDescription: nextDesc,
        formFields: defaultFields,
        submitButtonText: nextBtn,
        enableMultiStep,
        progressBar,
        progressTracking,
        prevButtonText,
        nextButtonText,
        backgroundTheme,
        typography,
        buttonColor,
        customUrlSlug,
        autoCreateClient,
        autoCreateProcessId,
        autoCreateStageId,
        contactCategory,
        createContactIfMissing,
      });
    } else if (existingForm) {
      const nextTitle = existingForm.name;
      const nextDesc = existingForm.description || "";
      const nextBtn = existingForm.submitButtonText || "Submit";
      const mappedFields: FormField[] = (existingForm.fields || []).map((f: any, idx: number) => ({
        id: f.id ?? (idx + 1),
        name: f.name || f.label || "",
        type: f.type || "text",
        placeholder: f.placeholder || "",
        required: f.required || false,
        essential: f.essential || false,
        label: f.label || f.name || "",
        helpText: f.helpText || "",
        options: f.options,
        allowOther: f.allowOther || false,
        defaultValue: f.defaultValue || "",
        module: f.module,
        sourceType: f.sourceType,
        sourceFieldKey: f.sourceFieldKey,
      }));
      const nextAutoCreate = existingForm.autoCreateClient !== undefined ? existingForm.autoCreateClient : autoCreateClient;
      const nextProcessId = existingForm.autoCreateProcessId || autoCreateProcessId;
      const nextStageId = existingForm.autoCreateStageId || autoCreateStageId;
      const nextCategory = existingForm.contactCategory || contactCategory;
      const nextCreateMissing = existingForm.createContactIfMissing !== undefined ? existingForm.createContactIfMissing : createContactIfMissing;

      setFormTitle(nextTitle);
      setFormDescription(nextDesc);
      setSubmitButtonText(nextBtn);
      setFormFields(mappedFields);
      if (existingForm.autoCreateClient !== undefined) setAutoCreateClient(existingForm.autoCreateClient);
      if (existingForm.autoCreateProcessId) setAutoCreateProcessId(existingForm.autoCreateProcessId);
      if (existingForm.autoCreateStageId) setAutoCreateStageId(existingForm.autoCreateStageId);
      if (existingForm.contactCategory) setContactCategory(existingForm.contactCategory);
      if (existingForm.createContactIfMissing !== undefined) setCreateContactIfMissing(existingForm.createContactIfMissing);
      setFormLogo(existingForm.formLogo || "");
      setRecordMode(existingForm.recordMode ?? "add_new");
      setCheckBy(existingForm.checkBy ?? "phone_or_email");
      setUseOrgLogo(existingForm.useOrgLogo ?? false);
      setSubmissionBehavior(
        (existingForm.submissionBehavior as string) === "Show Message" || !existingForm.submissionBehavior
          ? "Redirect to Page"
          : existingForm.submissionBehavior
      );
      setShowConfirmationMessage(existingForm.showConfirmationMessage ?? false);
      setSuccessMessage(existingForm.successMessage ?? "Thank you! Your submission has been received.");
      setRedirectUrl(existingForm.redirectUrl ?? "");
      setRedirectPage(existingForm.redirectPage ?? "/patient/status");
      setRedirectWebformId(existingForm.redirectWebformId ?? "");
      setRedirectFieldMappings(existingForm.redirectFieldMappings ?? []);
      if (existingForm.confirmationChannels) setConfirmationChannels(existingForm.confirmationChannels);
      setPostSubmitWorkflows(migrateLegacyWorkflows(existingForm));

      savedSnapshotRef.current = JSON.stringify({
        formTitle: nextTitle,
        formDescription: nextDesc,
        formFields: mappedFields,
        submitButtonText: nextBtn,
        enableMultiStep,
        progressBar,
        progressTracking,
        prevButtonText,
        nextButtonText,
        backgroundTheme,
        typography,
        buttonColor,
        formLogo: existingForm.formLogo || "",
        customUrlSlug,
        autoCreateClient: nextAutoCreate,
        autoCreateProcessId: nextProcessId,
        autoCreateStageId: nextStageId,
        contactCategory: nextCategory,
        createContactIfMissing: nextCreateMissing,
      });
    } else {
      setFormTitle("Untitled Form");
      setFormDescription("");
      setSubmitButtonText("Submit");
      setFormFields([]);
      setFormLogo("");
      savedSnapshotRef.current = null;
    }
  }, [existingForm?.id, isOpen]);

  const handleNextTab = () => {
    if (currentTab === "build") {
      setCurrentTab("design");
    }
  };

  const handleBackTab = () => {
    if (currentTab === "design") {
      setCurrentTab("build");
    }
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      // Persist form data back to webForms storage
      const saved = sessionStorage.getItem("webForms") || localStorage.getItem("webForms");
      const forms = saved ? JSON.parse(saved) : INITIAL_FORMS;
      const updatedForm = {
        id: formId,
        name: formTitle,
        description: formDescription,
        fields: formFields.map(f => ({
          label: f.label || f.name,
          type: f.type,
          placeholder: f.placeholder,
          required: f.required,
          options: f.options?.map(o => ({ label: o.label, value: o.value })),
          module: f.module,
          sourceType: f.sourceType,
          sourceFieldKey: f.sourceFieldKey,
        })),
        status: "draft" as const,
        formType: existingForm?.formType || "standard",
        createdBy: existingForm?.createdBy || "Admin User",
        fieldCount: formFields.length,
        submissions: existingForm?.id ? (forms.find((f: any) => f.id === existingForm.id)?.submissions ?? 0) : 0,
        enabled: false,
        createdAt: existingForm?.id ? (forms.find((f: any) => f.id === existingForm.id)?.createdAt ?? new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })) : new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        lastUpdated: new Date().toISOString(),
        autoCreateClient,
        autoCreateProcessId,
        autoCreateStageId,
        createContactIfMissing,
        contactCategory: createContactIfMissing ? contactCategory : undefined,
        formLogo: formLogo || undefined,
        recordMode,
        checkBy,
        useOrgLogo,
        submissionBehavior,
        showConfirmationMessage,
        successMessage,
        redirectUrl,
        redirectPage,
        redirectWebformId,
        redirectFieldMappings,
        confirmationChannels,
        postSubmitWorkflows,
        category: existingForm?.category,
        industry: existingForm?.industry,
        scopingRules: existingForm?.scopingRules,
        roles: existingForm?.roles,
        permissions: existingForm?.permissions,
        entity: existingForm?.entity,
      };
      const nextForms = existingForm?.id
        ? forms.map((f: any) => f.id === formId ? updatedForm : f)
        : [updatedForm, ...forms];

      sessionStorage.setItem("webForms", JSON.stringify(nextForms));
      localStorage.setItem("webForms", JSON.stringify(nextForms));
      window.dispatchEvent(new CustomEvent("ma_web_forms_updated", { detail: nextForms }));

      savedSnapshotRef.current = currentSnapshot;
      allowNavigationRef.current = true;
      toast.success("Form saved as draft");
      if (onSaveSuccess) onSaveSuccess(updatedForm);
      if (isDrawer) {
        onClose?.();
        return;
      }
      const defaultReturn = location.pathname.startsWith("/admin") ? "/admin/forms" : "/web-forms";
      if (returnTo) {
        if (typeof returnTo === "string") {
          navigate(returnTo);
        } else {
          navigate(defaultReturn, { state: { returnToTab: returnTo.tab, returnToFlowId: returnTo.flowId } });
        }
      } else {
        navigate(defaultReturn);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishForm = async () => {
    // Validate autoCreateClient configuration
    if (autoCreateClient && (!autoCreateProcessId || !autoCreateStageId)) {
      toast.error("Please select a Process and Initial Stage before publishing.");
      return;
    }
    if (createContactIfMissing && !contactCategory) {
      toast.error("Please choose a Contact Category for new contacts before publishing.");
      return;
    }
    setIsPublishing(true);
    try {
      // Persist form data back to webForms storage
      const saved = sessionStorage.getItem("webForms") || localStorage.getItem("webForms");
      const forms = saved ? JSON.parse(saved) : INITIAL_FORMS;
      const updatedForm = {
        id: formId,
        name: formTitle,
        description: formDescription,
        fields: formFields.map(f => ({
          label: f.label || f.name,
          type: f.type,
          placeholder: f.placeholder,
          required: f.required,
          options: f.options?.map(o => ({ label: o.label, value: o.value })),
          module: f.module,
          sourceType: f.sourceType,
          sourceFieldKey: f.sourceFieldKey,
        })),
        status: "live" as const,
        formType: existingForm?.formType || "standard",
        createdBy: existingForm?.createdBy || "Admin User",
        fieldCount: formFields.length,
        submissions: existingForm?.id ? (forms.find((f: any) => f.id === existingForm.id)?.submissions ?? 0) : 0,
        enabled: true,
        createdAt: existingForm?.id ? (forms.find((f: any) => f.id === existingForm.id)?.createdAt ?? new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })) : new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        lastUpdated: new Date().toISOString(),
        autoCreateClient,
        autoCreateProcessId,
        autoCreateStageId,
        createContactIfMissing,
        contactCategory: createContactIfMissing ? contactCategory : undefined,
        formLogo: formLogo || undefined,
        recordMode,
        checkBy,
        useOrgLogo,
        submissionBehavior,
        showConfirmationMessage,
        successMessage,
        redirectUrl,
        redirectPage,
        redirectWebformId,
        redirectFieldMappings,
        confirmationChannels,
        postSubmitWorkflows,
        category: existingForm?.category,
        industry: existingForm?.industry,
        scopingRules: existingForm?.scopingRules,
        roles: existingForm?.roles,
        permissions: existingForm?.permissions,
        entity: existingForm?.entity,
      };
      const nextForms = existingForm?.id
        ? forms.map((f: any) => f.id === formId ? updatedForm : f)
        : [updatedForm, ...forms];

      sessionStorage.setItem("webForms", JSON.stringify(nextForms));
      localStorage.setItem("webForms", JSON.stringify(nextForms));
      window.dispatchEvent(new CustomEvent("ma_web_forms_updated", { detail: nextForms }));

      savedSnapshotRef.current = currentSnapshot;
      allowNavigationRef.current = true;
      toast.success("Form published successfully!");
      if (onSaveSuccess) onSaveSuccess(updatedForm);
      if (isDrawer) {
        onClose?.();
        return;
      }
      const defaultReturn = location.pathname.startsWith("/admin") ? "/admin/forms" : "/web-forms";
      if (returnTo) {
        if (typeof returnTo === "string") {
          navigate(returnTo);
        } else {
          navigate(defaultReturn, { state: { returnToTab: returnTo.tab, returnToFlowId: returnTo.flowId } });
        }
      } else {
        navigate(defaultReturn);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const performLeave = () => {
    allowNavigationRef.current = true;
    setShowUnsavedModal(false);
    if (isDrawer) {
      onClose?.();
      return;
    }
    const defaultReturn = location.pathname.startsWith("/admin") ? "/admin/forms" : "/web-forms";
    if (returnTo) {
      if (typeof returnTo === "string") {
        navigate(returnTo);
      } else {
        navigate(defaultReturn, { state: { returnToTab: returnTo.tab, returnToFlowId: returnTo.flowId } });
      }
    } else {
      navigate(defaultReturn);
    }
  };

  const handleCancel = () => {
    if (!isDrawer && hasUnsavedChanges) {
      setShowUnsavedModal(true);
      return;
    }
    performLeave();
  };

  const handleAddField = (fieldType: string, fieldName: string) => {
    const needsOptions = ["select", "multiselect", "checkbox", "radio"].includes(fieldType);
    let defaultPlaceholder = `Enter your ${fieldName.toLowerCase()}`;
    let defaultValue = "";
    let validation = "";

    if (fieldType === "email") {
      defaultPlaceholder = "you@example.com";
      validation = "email";
    } else if (fieldType === "tel" || fieldType === "phone") {
      defaultPlaceholder = "(555) 123-4567";
      validation = "phone";
    } else if (fieldType === "signature") {
      defaultPlaceholder = "Sign your name";
    } else if (fieldType === "page-break") {
      defaultPlaceholder = "Page Break";
    } else if (fieldType === "section-break") {
      defaultPlaceholder = "Section Header / Subtitle";
    } else if (fieldType === "html") {
      defaultPlaceholder = "<p>Custom HTML content...</p>";
      defaultValue = "<p>Enter custom HTML here</p>";
    }

    const newField: FormField = {
      id: Date.now(),
      name: fieldName,
      type: fieldType,
      placeholder: defaultPlaceholder,
      pageIndex: activeBuilderPage,
      required: false,
      essential: false,
      label: fieldName,
      helpText: "",
      validation,
      options: needsOptions ? [
        { id: 1, label: "Option 1", value: "option_1" },
        { id: 2, label: "Option 2", value: "option_2" },
        { id: 3, label: "Option 3", value: "option_3" },
      ] : undefined,
      allowOther: false,
      defaultValue,
    };
    setFormFields([...formFields, newField]);
    setSelectedField(newField);
    setShowFieldSettings(true);
    toast.success(`${fieldName} field added`);
  };

  const handleFieldClick = (field: FormField) => {
    setSelectedField(field);
    setShowFieldSettings(true);
    setActiveSection("general");
  };

  const handleCloseFieldSettings = () => {
    setShowFieldSettings(false);
    setSelectedField(null);
  };

  const handleUpdateField = (updatedField: FormField) => {
    setFormFields(formFields.map(f => f.id === updatedField.id ? updatedField : f));
    setSelectedField(updatedField);
  };

  const handleDeleteField = (fieldId: number) => {
    const target = formFields.find((f) => f.id === fieldId);
    if (target) {
      const label = (target.label || target.name || "").trim();
      const isWaDefault =
        confirmationChannels.whatsapp.enabled &&
        (target.sourceFieldKey === "whatsapp_number" || /whatsapp/i.test(label));
      const isEmailDefault =
        confirmationChannels.email.enabled &&
        (target.sourceFieldKey === "email" || target.type === "email" || /^email$/i.test(label));
      const isSmsDefault =
        confirmationChannels.sms.enabled &&
        (target.sourceFieldKey === "phone" ||
          (target.type === "tel" && !/whatsapp/i.test(label)) ||
          /^phone(\s*number)?$/i.test(label));

      if (isWaDefault) {
        toast.error("Cannot delete WhatsApp Number while WhatsApp confirmation message is enabled.");
        return;
      }
      if (isEmailDefault) {
        toast.error("Cannot delete Email while Email confirmation message is enabled.");
        return;
      }
      if (isSmsDefault) {
        toast.error("Cannot delete Phone while SMS confirmation message is enabled.");
        return;
      }
    }
    setFormFields(formFields.filter(f => f.id !== fieldId));
    setSelectedField(null);
    setShowFieldSettings(false);
    toast.success("Field deleted");
  };

  const handleDuplicateField = (field: FormField) => {
    const duplicatedField: FormField = {
      ...field,
      id: Date.now(),
      name: `${field.name} (Copy)`,
      label: `${field.label || field.name} (Copy)`,
    };
    const fieldIndex = formFields.findIndex(f => f.id === field.id);
    const newFields = [...formFields];
    newFields.splice(fieldIndex + 1, 0, duplicatedField);
    setFormFields(newFields);
    toast.success("Field duplicated");
  };

  const handleDragStart = (fieldType: string, fieldName: string) => {
    setDraggedFieldType(JSON.stringify({ type: fieldType, name: fieldName }));
  };

  const handleFieldDragStart = (e: React.DragEvent, fieldId: number) => {
    setDraggedFieldId(fieldId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleFieldDragOver = (e: React.DragEvent, fieldId: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTargetId(fieldId);
  };

  const handleFieldDrop = (e: React.DragEvent, targetFieldId: number) => {
    e.preventDefault();
    if (draggedFieldId !== null && draggedFieldId !== targetFieldId) {
      const draggedIndex = formFields.findIndex(f => f.id === draggedFieldId);
      const targetIndex = formFields.findIndex(f => f.id === targetFieldId);
      const newFields = [...formFields];
      const [draggedField] = newFields.splice(draggedIndex, 1);
      newFields.splice(targetIndex, 0, draggedField);
      setFormFields(newFields);
    }
    setDraggedFieldId(null);
    setDropTargetId(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedFieldType) {
      const { type, name } = JSON.parse(draggedFieldType);
      handleAddField(type, name);
      setDraggedFieldType(null);
    }
  };


  if (isDrawer && !isOpen) {
    return null;
  }

  if (isFormNotFound) {
    const backHref = location.pathname.startsWith("/admin") ? "/admin/forms" : "/web-forms";
    return (
      <div className="h-full flex flex-col bg-surface-subtle select-none">
        <PageHeader title="Form Builder" subtitle="Form not found" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-[440px] bg-surface border border-line rounded-2xl p-6 text-center shadow-xs space-y-3">
            <div className="w-11 h-11 rounded-xl bg-surface-muted border border-line mx-auto flex items-center justify-center text-fg-muted">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
              Form not found
            </h2>
            <p className="text-xs text-fg-muted">
              This form may have been deleted or the link is invalid.
            </p>
            <div className="pt-2">
              <RouterLink
                to={backHref}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-[13px] font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Web Forms</span>
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const contentJSX = (
    <div className="h-full flex flex-col bg-surface-subtle overflow-hidden select-none">
      {/* ── Topbar Portal: Mounts "Form Builder" directly into application PageHeader ── */}
      {!isDrawer && (
        <PageHeader
          title="Form Builder"
          subtitle="Build, configure fields, and publish your form"
        />
      )}

      {/* ── Header Bar (Transparent task-style header) ── */}
      <header className="shrink-0 bg-transparent">
        <div className="w-full px-5 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-4">
          {/* Left Side: 36px Circular Back Button + Editable Title & Description with hover pencil */}
          <div className="flex items-start gap-4 min-w-0 max-w-[560px]">
            <button
              type="button"
              onClick={handleCancel}
              title="Back to Web Forms"
              aria-label="Back to Web Forms"
              className="mt-0.5 w-9 h-9 rounded-full bg-surface border border-line flex items-center justify-center text-fg-tertiary-alt2 hover:bg-surface-subtle hover:border-line-strong-alt focus:outline-none focus:ring-2 focus:ring-primary-600-alt focus:ring-offset-1 transition-all cursor-pointer shrink-0 shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4 text-fg-tertiary-alt2" strokeWidth={2} />
            </button>

            <div className="flex flex-col justify-center min-w-0">
              <div className="group/title relative flex items-center gap-1.5 min-w-0">
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Untitled Form"
                  title="Click to edit form title"
                  className="text-[20px] font-semibold leading-[26px] text-fg bg-transparent hover:bg-surface/80 focus:bg-surface border border-transparent hover:border-line focus:border-primary-600-alt focus:ring-1 focus:ring-primary-600-alt focus:outline-none rounded-md px-1.5 -ml-1.5 py-0.5 truncate min-w-[140px] max-w-[380px] transition-colors cursor-text"
                  style={{ fontFamily: 'DM Sans, sans-serif' }}
                />
                <Pencil className="w-3.5 h-3.5 text-fg-subtle-alt opacity-0 group-hover/title:opacity-100 transition-opacity shrink-0 pointer-events-none" />
              </div>
              {formDescription ? (
                <div className="group/desc relative flex items-center gap-1.5 mt-1 min-w-0">
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Add description..."
                    title={formDescription}
                    className="text-[13px] font-normal leading-[18px] text-fg-muted-alt2 bg-transparent hover:bg-surface/80 focus:bg-surface border border-transparent hover:border-line focus:border-primary-600-alt focus:ring-1 focus:ring-primary-600-alt focus:outline-none rounded-md px-1.5 -ml-1.5 py-0.5 truncate w-full transition-colors cursor-text placeholder:text-fg-subtle-alt4"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  />
                  <Pencil className="w-3 h-3 text-fg-subtle-alt opacity-0 group-hover/desc:opacity-100 transition-opacity shrink-0 pointer-events-none" />
                </div>
              ) : (
                <div className="group/desc relative flex items-center gap-1.5 mt-1 min-w-0">
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="+ Add description..."
                    className="text-[13px] font-normal leading-[18px] text-fg-subtle-alt4 opacity-60 group-hover/desc:opacity-100 focus:opacity-100 bg-transparent hover:bg-surface/80 focus:bg-surface border border-transparent hover:border-line focus:border-primary-600-alt focus:ring-1 focus:ring-primary-600-alt focus:outline-none rounded-md px-1.5 -ml-1.5 py-0.5 truncate w-full transition-opacity cursor-text"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  />
                  <Pencil className="w-3 h-3 text-fg-subtle-alt opacity-0 group-hover/desc:opacity-100 transition-opacity shrink-0 pointer-events-none" />
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Preview, Form Settings, Save Draft, Publish/Save */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPreviewDrawer(true)}
              className="h-9 px-3.5 rounded-lg bg-surface border border-line text-fg hover:bg-surface-subtle hover:border-line-strong-alt text-[13px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              <Eye className="w-3.5 h-3.5 text-fg-tertiary-alt2" />
              <span>Preview</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFormSettingsDrawer(true)}
              className="h-9 px-3.5 rounded-lg bg-surface border border-line text-fg hover:bg-surface-subtle hover:border-line-strong-alt text-[13px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              <SettingsIcon className="w-3.5 h-3.5 text-fg-tertiary-alt2" />
              <span>Form Settings</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="h-9 px-3.5 rounded-lg bg-surface border border-line text-fg hover:bg-surface-subtle hover:border-line-strong-alt text-[13px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              {isSaving && (
                <span className="w-3.5 h-3.5 border-2 border-emphasis border-t-transparent rounded-full animate-spin shrink-0" />
              )}
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              onClick={handlePublishForm}
              disabled={isPublishing}
              className="h-9 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              {isPublishing ? (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
              ) : (
                <Check className="w-3.5 h-3.5 text-white stroke-[2.5]" />
              )}
              <span>{existingForm?.status === "live" ? "Save Changes" : "Publish Form"}</span>
            </button>

            {isDrawer && (
              <div className="flex items-center pl-2 border-l border-line shrink-0">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="w-9 h-9 rounded-lg bg-surface border border-line flex items-center justify-center text-fg-tertiary-alt2 hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer shrink-0"
                  title="Close Drawer"
                  aria-label="Close Drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Main content area: strictly fixed-height, child panes scroll independently ── */}
      <main className="flex-1 min-h-0 overflow-hidden py-4">
        <div className="w-full px-5 sm:px-6 h-full flex flex-col min-h-0">
          <div className="flex gap-5 h-full items-start">
            {/* Left: Centralized Canvas Area */}
            <div className="flex-1 min-w-0 h-full overflow-y-auto pr-1 pb-6">
              <div className="max-w-[780px] mx-auto w-full space-y-3.5">
                {/* Top Page Bar (outside form builder card): Page 1, Page 2... + Add Page Icon */}
                <div className="flex items-center gap-1.5 flex-wrap bg-surface border border-line rounded-xl p-1.5 shadow-2xs">
                  {Array.from({ length: builderPageCount }).map((_, idx) => {
                    const isActive = activeBuilderPage === idx;
                    return (
                      <div
                        key={idx}
                        onClick={() => setActiveBuilderPage(idx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          isActive
                            ? "bg-emphasis text-fg-on-emphasis shadow-2xs"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <span>Page {idx + 1}</span>
                        {builderPageCount > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFormFields((prev) =>
                                prev
                                  .filter((f) => (f.pageIndex ?? 0) !== idx)
                                  .map((f) => ({
                                    ...f,
                                    pageIndex: (f.pageIndex ?? 0) > idx ? (f.pageIndex ?? 0) - 1 : (f.pageIndex ?? 0),
                                  }))
                              );
                              setBuilderPageCount((c) => Math.max(1, c - 1));
                              setActiveBuilderPage((p) => Math.max(0, Math.min(p, builderPageCount - 2)));
                            }}
                            className={`p-0.5 rounded hover:bg-scrim/20 ${isActive ? "text-fg-on-emphasis/80" : "text-fg-muted"}`}
                            title="Remove page"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = builderPageCount;
                      setBuilderPageCount((c) => c + 1);
                      setActiveBuilderPage(nextIdx);
                    }}
                    className="w-7 h-7 rounded-lg border border-dashed border-line-strong hover:border-brand hover:bg-primary-50/40 text-fg-secondary hover:text-brand-fg flex items-center justify-center transition-colors cursor-pointer"
                    title="Add Page"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Form Builder Card (canvas only) */}
                <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5 shadow-2xs">
                  {/* Form Fields Canvas Drop Zone */}
                  <div
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className={`space-y-2.5 min-h-[160px] p-3.5 border-2 border-dashed rounded-xl transition-colors bg-surface/60 ${
                      draggedFieldType ? "border-primary-500 bg-primary-50/50" : "border-line-strong-alt hover:border-line-stronger-alt"
                  }`}
                >
                  {formFields.filter((f) => (f.pageIndex ?? 0) === activeBuilderPage).length === 0 ? (
                    <div className="text-center py-7">
                      <div className="w-10 h-10 rounded-full bg-primary-50 text-primary-fg-600 flex items-center justify-center mx-auto mb-2">
                        <LayoutGrid className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-semibold text-fg-secondary-alt" style={{ fontFamily: 'DM Sans, sans-serif' }}>
                        Form Canvas is Empty
                      </p>
                      <p className="text-[11px] text-fg-subtle-alt mt-0.5" style={{ fontFamily: 'Outfit, sans-serif' }}>
                        Click or drag fields from the right panel to build your form
                      </p>
                    </div>
                  ) : (
                    formFields
                      .filter((f) => (f.pageIndex ?? 0) === activeBuilderPage)
                      .map((field) => (
                      <FieldRenderer
                        key={field.id}
                        field={field}
                        isSelected={selectedField?.id === field.id}
                        isDropTarget={dropTargetId === field.id && draggedFieldId !== field.id}
                        fieldValue={fieldValues[field.id]}
                        allFieldValues={fieldValues}
                        onFieldClick={() => handleFieldClick(field)}
                        onFieldChange={(value) => setFieldValues({ ...fieldValues, [field.id]: value })}
                        onDuplicate={() => handleDuplicateField(field)}
                        onDelete={() => handleDeleteField(field.id)}
                        onDragStart={(e) => handleFieldDragStart(e, field.id)}
                        onDragOver={(e) => handleFieldDragOver(e, field.id)}
                        onDrop={(e) => handleFieldDrop(e, field.id)}
                        onConditionalLogic={() => {
                          setSelectedField(field);
                          setActiveSection("conditional");
                        }}
                      />
                    ))
                  )}
                  </div>
                </div>

                {/* Slim Page Action Button Text Row (outside form builder card) */}
                {(() => {
                  const isMultiNonLast = builderPageCount > 1 && activeBuilderPage < builderPageCount - 1;
                  const activeBtnText = isMultiNonLast ? nextButtonText : submitButtonText;
                  const setActiveBtnText = isMultiNonLast ? setNextButtonText : setSubmitButtonText;
                  return (
                    <div className="bg-surface border border-border rounded-xl p-3 shadow-2xs flex items-center justify-between gap-3">
                      <div className="shrink-0">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt" style={{ fontFamily: 'Outfit, sans-serif' }}>
                          {isMultiNonLast ? "Next Button Text" : "Submit Button Text"}
                        </label>
                      </div>
                      <div className="flex-1 max-w-xs flex items-center gap-2">
                        <input
                          type="text"
                          value={activeBtnText}
                          onChange={(e) => setActiveBtnText(e.target.value)}
                          placeholder={isMultiNonLast ? "Next" : "Submit"}
                          maxLength={30}
                          className="w-full px-3 py-1.5 text-xs font-medium border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        />
                        <span className="text-[10px] text-fg-subtle-alt font-mono shrink-0">
                          {activeBtnText.length}/30
                        </span>
                      </div>
                    </div>
                  );
                })()}
                </div>
              </div>

              {/* Right: Fixed-width (320px) sticky & scrolls independently (equal height cap for both Add Field & Field Settings) */}
              <div className="w-[320px] shrink-0 sticky top-0 self-start max-h-full bg-surface border border-line rounded-xl shadow-2xs flex flex-col overflow-hidden">
                {showFieldSettings && selectedField ? (
                  /* Field Settings Panel */
                  <div className="flex flex-col h-full max-h-full min-h-0">
                    {/* Pinned header with field name, type, and close button */}
                    <div className="shrink-0 p-3 border-b border-border bg-surface-subtle/70 flex items-center justify-between">
                      <div className="min-w-0 pr-2">
                        <h3 className="text-xs font-bold text-fg-alt truncate" style={{ fontFamily: 'DM Sans, sans-serif' }}>
                          {selectedField.label || selectedField.name}
                        </h3>
                        <span className="text-[10px] font-mono text-fg-muted-alt uppercase">
                          {selectedField.type} Settings
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCloseFieldSettings}
                        className="p-1 text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-strong-alt/60 rounded-md transition-colors cursor-pointer shrink-0"
                        title="Close Settings (Return to Elements)"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Scrollable accordion: exactly 1 open at a time */}
                    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                      {/* GENERAL SECTION */}
                      <div className="border border-line-alt rounded-lg">
                        <button
                          onClick={() => toggleSection('general')}
                          className="w-full flex items-center justify-between p-3 hover:bg-surface-subtle transition-colors"
                        >
                          <span className="text-xs font-bold uppercase tracking-wide" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                            General
                          </span>
                          <ChevronDown className={`w-4 h-4 text-fg-muted-alt transition-transform ${activeSection === 'general' ? 'rotate-180' : ''}`} />
                        </button>
                        {activeSection === 'general' && (
                          <div className="p-3 space-y-3 border-t border-line-alt">
                            {/* Field Label */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Field Label
                              </label>
                              <input
                                type="text"
                                value={selectedField.label !== undefined ? selectedField.label : selectedField.name}
                                onChange={(e) => handleUpdateField({ ...selectedField, label: e.target.value })}
                                className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                              />
                            </div>

                            {/* Placeholder (blocked for grouped Book Appointment & Record Payment) */}
                            {!["checkbox", "radio", "divider", "section-break", "pagebreak", "page-break", "signature", "rating", "html", "html-block", "book_appointment", "record_payment"].includes(selectedField.type) && (
                              <div>
                                <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                  Placeholder
                                </label>
                                <input
                                  type="text"
                                  value={selectedField.placeholder}
                                  onChange={(e) => handleUpdateField({ ...selectedField, placeholder: e.target.value })}
                                  className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                  style={{ fontFamily: 'Outfit, sans-serif' }}
                                />
                              </div>
                            )}

                            {/* HTML Content */}
                            {["html", "html-block"].includes(selectedField.type) && (
                              <div>
                                <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                  HTML Content
                                </label>
                                <textarea
                                  value={selectedField.defaultValue || selectedField.placeholder || ""}
                                  onChange={(e) => handleUpdateField({ ...selectedField, defaultValue: e.target.value, placeholder: e.target.value })}
                                  className="w-full px-2.5 py-1.5 border border-border rounded text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y h-24 bg-surface-subtle"
                                  placeholder="<p>Enter custom HTML here...</p>"
                                />
                              </div>
                            )}

                            {/* Help Text */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Help Text
                              </label>
                              <textarea
                                value={selectedField.helpText || ""}
                                onChange={(e) => handleUpdateField({ ...selectedField, helpText: e.target.value })}
                                className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none h-16"
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                                placeholder="Additional guidance for this field"
                              />
                            </div>

                            {/* Required Field (heading outside bordered box) */}
                            {!["page-break", "pagebreak", "section-break", "divider", "html", "html-block"].includes(selectedField.type) && (
                              <div>
                                <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                  Required Field
                                </label>
                                <div className="p-3 rounded-lg border border-border bg-surface-subtle/40 flex items-center justify-between gap-3">
                                  <span className="text-[11px] text-fg-muted leading-snug">
                                    Make this field mandatory before form submission
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateField({ ...selectedField, required: !selectedField.required })}
                                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                      selectedField.required ? "bg-primary" : "bg-surface-strong-alt"
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform ${
                                        selectedField.required ? "translate-x-5" : "translate-x-0.5"
                                      }`}
                                    />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Default Value for text/number fields */}
                            {["text", "number", "email", "url", "tel"].includes(selectedField.type) && (
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="block text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Default Value
                                  </label>
                                  <VariablePickerButton
                                    targetRef={sidebarInputRef}
                                    value={selectedField.defaultValue || ""}
                                    onChange={(newValue) => handleUpdateField({ ...selectedField, defaultValue: newValue })}
                                    label="{ } Insert Variable"
                                  />
                                </div>
                                <input
                                  ref={sidebarInputRef}
                                  type="text"
                                  value={selectedField.defaultValue || ""}
                                  onChange={(e) => handleUpdateField({ ...selectedField, defaultValue: e.target.value })}
                                  className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                  style={{ fontFamily: 'Outfit, sans-serif' }}
                                />
                              </div>
                            )}

                            {/* Options Management (for select, multiselect, checkbox, radio) */}
                            {["select", "multiselect", "checkbox", "radio"].includes(selectedField.type) && (
                              <div className="pt-3 border-t border-line-alt">
                                <div className="flex items-center justify-between mb-3">
                                  <label className="block text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Options
                                  </label>
                                  <button
                                    onClick={() => {
                                      const nextId = Math.max(0, ...(selectedField.options?.map(o => o.id) || [0])) + 1;
                                      const newOption: FieldOption = {
                                        id: nextId,
                                        label: `Option ${nextId}`,
                                        value: `option_${nextId}`,
                                      };
                                      const newOptions = [...(selectedField.options || []), newOption];
                                      handleUpdateField({ ...selectedField, options: newOptions });
                                    }}
                                    className="text-xs text-primary hover:text-primary/80 font-medium flex items-center gap-1"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <Plus className="w-3 h-3" />
                                    Add Option
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                  {selectedField.options?.map((option, index) => (
                                    <div key={option.id} className="flex items-center gap-1.5">
                                      <div className="relative flex-1">
                                        <input
                                          type="text"
                                          value={option.label}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            const newOptions = selectedField.options?.map((o) =>
                                              o.id === option.id
                                                ? { ...o, label: val, value: val.toLowerCase().replace(/\s+/g, "_") }
                                                : o
                                            );
                                            handleUpdateField({ ...selectedField, options: newOptions });
                                          }}
                                          className="w-full pl-2.5 pr-8 py-1.5 border border-border rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 bg-surface"
                                          style={{ fontFamily: 'Outfit, sans-serif' }}
                                          placeholder={`Option ${index + 1}`}
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setVariableModalTarget({ kind: "option", optionId: option.id })}
                                          title="Insert Variable"
                                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-primary-50 text-fg-muted hover:text-brand-fg transition-colors cursor-pointer"
                                        >
                                          <Braces className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const newOptions = selectedField.options?.filter((o) => o.id !== option.id);
                                          handleUpdateField({ ...selectedField, options: newOptions });
                                        }}
                                        className="p-1.5 hover:bg-danger-50 rounded-lg text-danger-fg-600 cursor-pointer shrink-0"
                                        title="Remove option"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>

                                {/* Allow Other Option Toggle */}
                                <div className="flex items-center justify-between mt-3 pt-3 border-t border-line-alt">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Allow "Other" Option
                                  </label>
                                  <button
                                    onClick={() => handleUpdateField({ ...selectedField, allowOther: !selectedField.allowOther })}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${selectedField.allowOther ? "bg-primary" : "bg-surface-strong-alt"
                                      }`}
                                  >
                                    <span
                                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform ${selectedField.allowOther ? "translate-x-5" : "translate-x-0.5"
                                        }`}
                                    />
                                  </button>
                                </div>

                                {/* Default Value for Select */}
                                {selectedField.type === "select" && (
                                  <div className="mt-3">
                                    <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                      Default Selection
                                    </label>
                                    <input
                                      ref={sidebarSelectRef}
                                      type="text"
                                      value={selectedField.defaultValue || ""}
                                      onChange={(e) => handleUpdateField({ ...selectedField, defaultValue: e.target.value })}
                                      className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                      style={{ fontFamily: 'Outfit, sans-serif' }}
                                      placeholder="None, or enter value / {{variable}}"
                                      list={`select-options-${selectedField.id}`}
                                    />
                                    <datalist id={`select-options-${selectedField.id}`}>
                                      {selectedField.options?.map((option) => (
                                        <option key={option.id} value={option.value}>{option.label}</option>
                                      ))}
                                    </datalist>
                                  </div>
                                )}

                                {/* Multi-select toggle for dropdown */}
                                {selectedField.type === "select" && (
                                  <div className="flex items-center justify-between mt-3">
                                    <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                      Allow Multiple Selections
                                    </label>
                                    <button
                                      className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                    >
                                      <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                    </button>
                                  </div>
                                )}

                                {/* Checkbox/Radio specific settings */}
                                {(selectedField.type === "checkbox" || selectedField.type === "radio") && (
                                  <>
                                    <div className="flex items-center justify-between mt-3">
                                      <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                        Randomize Options
                                      </label>
                                      <button
                                        className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                      >
                                        <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                      </button>
                                    </div>
                                    <div>
                                      <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                        Layout Style
                                      </label>
                                      <select
                                        className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        style={{ fontFamily: 'Outfit, sans-serif' }}
                                      >
                                        <option value="stacked">Stacked</option>
                                        <option value="inline">Inline</option>
                                        <option value="two-column">Two Column</option>
                                        <option value="three-column">Three Column</option>
                                      </select>
                                    </div>
                                  </>
                                )}

                                {/* Checkbox min/max selections */}
                                {selectedField.type === "checkbox" && (
                                  <div className="grid grid-cols-2 gap-2 mt-3">
                                    <div>
                                      <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                        Min Selections
                                      </label>
                                      <input
                                        type="number"
                                        placeholder="0"
                                        min="0"
                                        className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        style={{ fontFamily: 'Outfit, sans-serif' }}
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                        Max Selections
                                      </label>
                                      <input
                                        type="number"
                                        placeholder="∞"
                                        min="1"
                                        className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        style={{ fontFamily: 'Outfit, sans-serif' }}
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Number Field Specific Settings */}
                            {selectedField.type === "number" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Number Format
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="decimal">Decimal</option>
                                    <option value="currency">Currency</option>
                                    <option value="percentage">Percentage</option>
                                  </select>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                      Prefix
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="$"
                                      className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                      style={{ fontFamily: 'Outfit, sans-serif' }}
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                      Suffix
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="%"
                                      className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                      style={{ fontFamily: 'Outfit, sans-serif' }}
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Step Increment
                                  </label>
                                  <input
                                    type="number"
                                    placeholder="1"
                                    step="any"
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  />
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Allow Decimals
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-primary"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Date Field Specific Settings */}
                            {selectedField.type === "date" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Date Format
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="mm/dd/yyyy">MM/DD/YYYY</option>
                                    <option value="dd/mm/yyyy">DD/MM/YYYY</option>
                                    <option value="yyyy-mm-dd">YYYY-MM-DD</option>
                                    <option value="mm-dd-yyyy">MM-DD-YYYY</option>
                                  </select>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Disable Past Dates
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Disable Future Dates
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Disable Weekends
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Time Field Specific Settings */}
                            {selectedField.type === "time" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Time Format
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="12">12 Hour (AM/PM)</option>
                                    <option value="24">24 Hour</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Time Interval
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="15">15 minutes</option>
                                    <option value="30">30 minutes</option>
                                    <option value="60">1 hour</option>
                                  </select>
                                </div>
                              </div>
                            )}

                            {/* Phone Field Specific Settings */}
                            {selectedField.type === "tel" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Phone Format
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="us">(XXX) XXX-XXXX</option>
                                    <option value="international">+X XXX XXX XXXX</option>
                                    <option value="custom">Custom Format</option>
                                  </select>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Show Country Selector
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* File Upload Field Specific Settings */}
                            {selectedField.type === "file" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Allowed File Types
                                  </label>
                                  <input
                                    type="text"
                                    placeholder=".pdf, .doc, .jpg, .png"
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Max File Size (MB)
                                  </label>
                                  <input
                                    type="number"
                                    placeholder="10"
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  />
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Allow Multiple Files
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Show File Preview
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-primary"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Rating Field Specific Settings */}
                            {selectedField.type === "rating" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Rating Scale
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="5">1 to 5</option>
                                    <option value="10">1 to 10</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Icon Type
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="star">Star</option>
                                    <option value="heart">Heart</option>
                                    <option value="emoji">Emoji</option>
                                  </select>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Allow Half Ratings
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Password Field Specific Settings */}
                            {selectedField.type === "password" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Min Password Length
                                  </label>
                                  <input
                                    type="number"
                                    placeholder="8"
                                    min="1"
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  />
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Require Numbers
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Require Symbols
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Show Password Strength
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-primary"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Add Confirm Password Field
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Email Field Specific Settings */}
                            {selectedField.type === "email" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Add Confirm Email Field
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Block Disposable Emails
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Allowed Domains (optional)
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="example.com, company.com"
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Website/URL Field Specific Settings */}
                            {selectedField.type === "url" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Auto Add HTTPS
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-primary"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Signature Field Specific Settings */}
                            {selectedField.type === "signature" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                      Canvas Width
                                    </label>
                                    <input
                                      type="number"
                                      placeholder="500"
                                      className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                      style={{ fontFamily: 'Outfit, sans-serif' }}
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                      Canvas Height
                                    </label>
                                    <input
                                      type="number"
                                      placeholder="150"
                                      className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                      style={{ fontFamily: 'Outfit, sans-serif' }}
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Pen Color
                                  </label>
                                  <input
                                    type="color"
                                    defaultValue="#000000"
                                    className="w-full h-9 border border-border rounded cursor-pointer"
                                  />
                                </div>
                              </div>
                            )}

                            {/* Color Picker Field Specific Settings */}
                            {selectedField.type === "color" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Default Color
                                  </label>
                                  <input
                                    type="color"
                                    defaultValue="#3B82F6"
                                    className="w-full h-9 border border-border rounded cursor-pointer"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Color Format
                                  </label>
                                  <select
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  >
                                    <option value="hex">HEX</option>
                                    <option value="rgb">RGB</option>
                                    <option value="rgba">RGBA</option>
                                  </select>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Show Opacity Selector
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Book Appointment Pipeline & Advance Payment Settings */}
                            {selectedField.type === "book_appointment" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Appointment Pipeline
                                  </label>
                                  <Select
                                    value={selectedField.appointmentPipelineId || "__none__"}
                                    onValueChange={(val) =>
                                      handleUpdateField({
                                        ...selectedField,
                                        appointmentPipelineId: val === "__none__" ? "" : val,
                                      })
                                    }
                                  >
                                    <SelectTrigger className="w-full h-9 px-2.5 border border-border rounded-lg text-xs bg-surface">
                                      <SelectValue placeholder="Select Appointment Pipeline..." />
                                    </SelectTrigger>
                                    <SelectContent className="z-[700]">
                                      <SelectItem value="__none__">None</SelectItem>
                                      {(appointmentPipelines.length > 0 ? appointmentPipelines : allProcesses).map((p) => (
                                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>

                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Collect Advance Payment
                                  </label>
                                  <div className="p-3 rounded-lg border border-border bg-surface-subtle/40 space-y-2.5">
                                    <div className="flex items-center justify-between gap-3">
                                      <span className="text-[11px] text-fg-muted leading-snug">
                                        Auto-adds read-only payment field synced to appointment service
                                      </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextVal = !selectedField.collectAdvancePayment;
                                        const pct = selectedField.advancePercentage ?? 100;
                                        const updatedApt = {
                                          ...selectedField,
                                          collectAdvancePayment: nextVal,
                                          advancePercentage: pct,
                                        };
                                        const targetPageIdx = selectedField.pageIndex ?? activeBuilderPage;
                                        if (nextVal) {
                                          const alreadyLinked = formFields.some(
                                            (f) => f.linkedAppointmentFieldId === selectedField.id
                                          );
                                          if (!alreadyLinked) {
                                            const paymentField: FormField = {
                                              id: Date.now(),
                                              name: "Advance Payment",
                                              label: "Advance Payment",
                                              type: "record_payment",
                                              placeholder: "",
                                              required: true,
                                              essential: false,
                                              readOnly: true,
                                              linkedAppointmentFieldId: selectedField.id,
                                              advancePercentage: pct,
                                              paymentMode: "card",
                                              pageIndex: targetPageIdx,
                                            };
                                            const idx = formFields.findIndex((f) => f.id === selectedField.id);
                                            const nextFields = formFields.map((f) =>
                                              f.id === selectedField.id ? updatedApt : f
                                            );
                                            nextFields.splice(idx + 1, 0, paymentField);
                                            setFormFields(nextFields);
                                            setSelectedField(updatedApt);
                                            toast.success("Added linked Advance Payment field");
                                            return;
                                          }
                                          const syncedFields = formFields.map((f) =>
                                            f.id === selectedField.id
                                              ? updatedApt
                                              : f.linkedAppointmentFieldId === selectedField.id
                                              ? { ...f, pageIndex: targetPageIdx, advancePercentage: pct }
                                              : f
                                          );
                                          setFormFields(syncedFields);
                                          setSelectedField(updatedApt);
                                          return;
                                        } else {
                                          const nextFields = formFields
                                            .filter((f) => f.linkedAppointmentFieldId !== selectedField.id)
                                            .map((f) => (f.id === selectedField.id ? updatedApt : f));
                                          setFormFields(nextFields);
                                          setSelectedField(updatedApt);
                                          return;
                                        }
                                        handleUpdateField(updatedApt);
                                      }}
                                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                        selectedField.collectAdvancePayment ? "bg-primary" : "bg-surface-strong-alt"
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform ${
                                          selectedField.collectAdvancePayment ? "translate-x-5" : "translate-x-0.5"
                                        }`}
                                      />
                                    </button>
                                  </div>

                                  {selectedField.collectAdvancePayment && (
                                    <div className="pt-2 border-t border-line-subtle">
                                      <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                        Advance Payment (%)
                                      </label>
                                      <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={selectedField.advancePercentage ?? 100}
                                        onChange={(e) => {
                                          const pct = Math.min(100, Math.max(1, Number(e.target.value) || 100));
                                          const updatedApt = { ...selectedField, advancePercentage: pct };
                                          const nextFields = formFields.map((f) =>
                                            f.id === selectedField.id
                                              ? updatedApt
                                              : f.linkedAppointmentFieldId === selectedField.id
                                              ? { ...f, advancePercentage: pct }
                                              : f
                                          );
                                          setFormFields(nextFields);
                                          setSelectedField(updatedApt);
                                        }}
                                        className="w-full h-9 px-2.5 border border-border rounded-lg text-xs bg-surface"
                                      />
                                    </div>
                                  )}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Record Payment Invoice Pipeline & Payment Mode Settings */}
                            {selectedField.type === "record_payment" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Invoice Pipeline
                                  </label>
                                  <Select
                                    value={selectedField.invoicePipelineId || "__none__"}
                                    onValueChange={(val) =>
                                      handleUpdateField({
                                        ...selectedField,
                                        invoicePipelineId: val === "__none__" ? "" : val,
                                      })
                                    }
                                  >
                                    <SelectTrigger className="w-full h-9 px-2.5 border border-border rounded-lg text-xs bg-surface">
                                      <SelectValue placeholder="Select Invoice Pipeline..." />
                                    </SelectTrigger>
                                    <SelectContent className="z-[700]">
                                      <SelectItem value="__none__">None</SelectItem>
                                      {(invoicePipelines.length > 0 ? invoicePipelines : allProcesses).map((p) => (
                                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>

                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Payment Mode
                                  </label>
                                  <Select
                                    value={selectedField.paymentMode || "all"}
                                    onValueChange={(val) => handleUpdateField({ ...selectedField, paymentMode: val })}
                                  >
                                    <SelectTrigger className="w-full h-9 px-2.5 border border-border rounded-lg text-xs bg-surface">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="z-[700]">
                                      <SelectItem value="all">All Payment Modes</SelectItem>
                                      <SelectItem value="card">Card / Online</SelectItem>
                                      <SelectItem value="upi_bank">UPI / Bank Transfer</SelectItem>
                                      <SelectItem value="cash">Cash / In-Clinic</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            )}

                            {/* Textarea-specific settings */}
                            {selectedField.type === "textarea" && (
                              <div className="pt-3 border-t border-line-alt space-y-3">
                                <div>
                                  <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Rows
                                  </label>
                                  <input
                                    type="number"
                                    placeholder="4"
                                    min="2"
                                    className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    style={{ fontFamily: 'Outfit, sans-serif' }}
                                  />
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Resizable
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-primary"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-5" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                    Show Character Counter
                                  </label>
                                  <button
                                    className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors bg-surface-strong-alt"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform translate-x-0.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* APPEARANCE SECTION */}
                      <div className="border border-line-alt rounded-lg">
                        <button
                          onClick={() => toggleSection('appearance')}
                          className="w-full flex items-center justify-between p-3 hover:bg-surface-subtle transition-colors"
                        >
                          <span className="text-xs font-bold uppercase tracking-wide" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                            Appearance
                          </span>
                          <ChevronDown className={`w-4 h-4 text-fg-muted-alt transition-transform ${activeSection === 'appearance' ? 'rotate-180' : ''}`} />
                        </button>
                        {activeSection === 'appearance' && (
                          <div className="p-3 space-y-3 border-t border-line-alt">
                            {/* Custom CSS Class */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Custom CSS Class
                              </label>
                              <input
                                type="text"
                                value={selectedField.customCssClass || ""}
                                onChange={(e) => handleUpdateField({ ...selectedField, customCssClass: e.target.value })}
                                placeholder="custom-class-name"
                                className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                              />
                            </div>

                            {/* Hidden Field Toggle */}
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Hidden Field
                              </label>
                              <button
                                type="button"
                                onClick={() => handleUpdateField({ ...selectedField, hiddenField: !selectedField.hiddenField })}
                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                                  selectedField.hiddenField ? "bg-primary" : "bg-surface-strong-alt"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform ${
                                    selectedField.hiddenField ? "translate-x-5" : "translate-x-0.5"
                                  }`}
                                />
                              </button>
                            </div>

                            {/* Read-only Toggle */}
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Read-only
                              </label>
                              <button
                                type="button"
                                onClick={() => handleUpdateField({ ...selectedField, readOnly: !selectedField.readOnly })}
                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                                  selectedField.readOnly ? "bg-primary" : "bg-surface-strong-alt"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform ${
                                    selectedField.readOnly ? "translate-x-5" : "translate-x-0.5"
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* VALIDATION SECTION */}
                      <div className="border border-line-alt rounded-lg">
                        <button
                          onClick={() => toggleSection('validation')}
                          className="w-full flex items-center justify-between p-3 hover:bg-surface-subtle transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wide" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                              Validation
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${selectedField.required ? "bg-danger-50 text-danger-fg-600" : "bg-surface-muted-alt text-fg-muted-alt"}`}>
                              {selectedField.required ? "Required" : "Optional"}
                            </span>
                          </div>
                          <ChevronDown className={`w-4 h-4 text-fg-muted-alt transition-transform ${activeSection === 'validation' ? 'rotate-180' : ''}`} />
                        </button>
                        {activeSection === 'validation' && (
                          <div className="p-3 space-y-3 border-t border-line-alt">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase text-fg-muted-alt">Match Conditions</span>
                              <Select
                                value={selectedField.validationRules?.match || "all"}
                                onValueChange={(val) =>
                                  handleUpdateField({
                                    ...selectedField,
                                    validationRules: {
                                      match: val as "all" | "any",
                                      rules: selectedField.validationRules?.rules || [],
                                    },
                                  })
                                }
                              >
                                <SelectTrigger className="w-40 h-8 px-2.5 border border-border rounded-lg text-xs bg-surface font-semibold">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="z-[700]">
                                  <SelectItem value="all">All conditions (AND)</SelectItem>
                                  <SelectItem value="any">Any condition (OR)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-2">
                              {(selectedField.validationRules?.rules || []).map((vRule, idx) => {
                                const noValOps = ["is_email", "is_phone", "is_url"];
                                const needsVal = !noValOps.includes(vRule.operator);
                                return (
                                  <div key={vRule.id} className="p-2.5 rounded-lg border border-line bg-surface-subtle/50 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-bold uppercase text-fg-muted">Condition {idx + 1}</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = (selectedField.validationRules?.rules || []).filter((r) => r.id !== vRule.id);
                                          handleUpdateField({
                                            ...selectedField,
                                            validationRules: {
                                              match: selectedField.validationRules?.match || "all",
                                              rules: next,
                                            },
                                          });
                                        }}
                                        className="text-danger-fg-600 hover:bg-danger-50 p-1 rounded cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <Select
                                      value={vRule.operator}
                                      onValueChange={(val) => {
                                        const next = (selectedField.validationRules?.rules || []).map((r) =>
                                          r.id === vRule.id ? { ...r, operator: val } : r
                                        );
                                        handleUpdateField({
                                          ...selectedField,
                                          validationRules: {
                                            match: selectedField.validationRules?.match || "all",
                                            rules: next,
                                          },
                                        });
                                      }}
                                    >
                                      <SelectTrigger className="w-full h-8 px-2.5 border border-border rounded-lg text-xs bg-surface">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="z-[700]">
                                        <SelectItem value="contains">Contains</SelectItem>
                                        <SelectItem value="not_contains">Does not contain</SelectItem>
                                        <SelectItem value="equals">Equals</SelectItem>
                                        <SelectItem value="not_equals">Not equals</SelectItem>
                                        <SelectItem value="starts_with">Starts with</SelectItem>
                                        <SelectItem value="ends_with">Ends with</SelectItem>
                                        <SelectItem value="min_length">Min length</SelectItem>
                                        <SelectItem value="max_length">Max length</SelectItem>
                                        <SelectItem value="min_value">Min value</SelectItem>
                                        <SelectItem value="max_value">Max value</SelectItem>
                                        <SelectItem value="is_email">Valid Email</SelectItem>
                                        <SelectItem value="is_phone">Valid Phone</SelectItem>
                                        <SelectItem value="is_url">Valid URL</SelectItem>
                                        <SelectItem value="matches_regex">Matches Regex</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    {needsVal && (
                                      <div className="relative">
                                        <input
                                          type="text"
                                          value={vRule.value || ""}
                                          onChange={(e) => {
                                            const next = (selectedField.validationRules?.rules || []).map((r) =>
                                              r.id === vRule.id ? { ...r, value: e.target.value } : r
                                            );
                                            handleUpdateField({
                                              ...selectedField,
                                              validationRules: {
                                                match: selectedField.validationRules?.match || "all",
                                                rules: next,
                                              },
                                            });
                                          }}
                                          placeholder="Static value or variable..."
                                          className="w-full pl-2.5 pr-8 py-1.5 border border-border rounded-lg text-xs bg-surface"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setVariableModalTarget({ kind: "validation", ruleId: vRule.id })}
                                          title="Insert Variable"
                                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-primary-50 text-fg-muted hover:text-brand-fg cursor-pointer"
                                        >
                                          <Braces className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                    <input
                                      type="text"
                                      value={vRule.errorMessage || ""}
                                      onChange={(e) => {
                                        const next = (selectedField.validationRules?.rules || []).map((r) =>
                                          r.id === vRule.id ? { ...r, errorMessage: e.target.value } : r
                                        );
                                        handleUpdateField({
                                          ...selectedField,
                                          validationRules: {
                                            match: selectedField.validationRules?.match || "all",
                                            rules: next,
                                          },
                                        });
                                      }}
                                      placeholder="Custom error message..."
                                      className="w-full px-2 py-1.5 border border-border rounded-lg text-xs bg-surface"
                                    />
                                  </div>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                const existing = selectedField.validationRules?.rules || [];
                                handleUpdateField({
                                  ...selectedField,
                                  validationRules: {
                                    match: selectedField.validationRules?.match || "all",
                                    rules: [
                                      ...existing,
                                      { id: `val-${Date.now()}`, operator: "contains", value: "", errorMessage: "" },
                                    ],
                                  },
                                });
                              }}
                              className="w-full py-1.5 rounded-lg border border-dashed border-line-strong text-xs font-semibold text-brand-fg hover:bg-primary-50/40 flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add Validation Condition
                            </button>
                          </div>
                        )}
                      </div>

                      {/* ADVANCED SECTION */}
                      <div className="border border-line-alt rounded-lg">
                        <button
                          onClick={() => toggleSection('advanced')}
                          className="w-full flex items-center justify-between p-3 hover:bg-surface-subtle transition-colors"
                        >
                          <span className="text-xs font-bold uppercase tracking-wide" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                            Advanced
                          </span>
                          <ChevronDown className={`w-4 h-4 text-fg-muted-alt transition-transform ${activeSection === 'advanced' ? 'rotate-180' : ''}`} />
                        </button>
                        {activeSection === 'advanced' && (
                          <div className="p-3 space-y-3 border-t border-line-alt">
                            {/* Field ID */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Field ID
                              </label>
                              <input
                                type="text"
                                value={`field_${selectedField.id}`}
                                disabled
                                className="w-full px-2.5 py-1.5 border border-border rounded text-sm bg-surface-subtle text-fg-muted-alt"
                                style={{ fontFamily: 'monospace' }}
                              />
                            </div>

                            {/* Admin Label */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                                Admin Label
                              </label>
                              <input
                                type="text"
                                placeholder="Internal reference name"
                                className="w-full px-2.5 py-1.5 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* CONDITIONAL LOGIC SECTION (replaces Integrations) */}
                      <div className="border border-line-alt rounded-lg">
                        <button
                          onClick={() => toggleSection('conditional')}
                          className="w-full flex items-center justify-between p-3 hover:bg-surface-subtle transition-colors"
                        >
                          <span className="text-xs font-bold uppercase tracking-wide" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-muted-alt2)' }}>
                            Conditional Logic
                          </span>
                          <ChevronDown className={`w-4 h-4 text-fg-muted-alt transition-transform ${activeSection === 'conditional' ? 'rotate-180' : ''}`} />
                        </button>
                        {activeSection === 'conditional' && (
                          <div className="p-3 border-t border-line-alt space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium text-fg-secondary">Enable Conditional Logic</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const curr = selectedField.conditionalLogic || { enabled: false, action: "show", match: "all", rules: [] };
                                  handleUpdateField({
                                    ...selectedField,
                                    conditionalLogic: { ...curr, enabled: !curr.enabled },
                                  });
                                }}
                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                                  selectedField.conditionalLogic?.enabled ? "bg-primary" : "bg-surface-strong-alt"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface transition-transform ${
                                    selectedField.conditionalLogic?.enabled ? "translate-x-5" : "translate-x-0.5"
                                  }`}
                                />
                              </button>
                            </div>

                            {selectedField.conditionalLogic?.enabled && (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-2 gap-2">
                                  <Select
                                    value={selectedField.conditionalLogic.action}
                                    onValueChange={(val) =>
                                      handleUpdateField({
                                        ...selectedField,
                                        conditionalLogic: {
                                          ...selectedField.conditionalLogic!,
                                          action: val as "show" | "hide",
                                        },
                                      })
                                    }
                                  >
                                    <SelectTrigger className="w-full h-8 px-2 border border-border rounded-lg text-xs bg-surface">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="z-[700]">
                                      <SelectItem value="show">Show this field</SelectItem>
                                      <SelectItem value="hide">Hide this field</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Select
                                    value={selectedField.conditionalLogic.match}
                                    onValueChange={(val) =>
                                      handleUpdateField({
                                        ...selectedField,
                                        conditionalLogic: {
                                          ...selectedField.conditionalLogic!,
                                          match: val as "all" | "any",
                                        },
                                      })
                                    }
                                  >
                                    <SelectTrigger className="w-full h-8 px-2 border border-border rounded-lg text-xs bg-surface">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="z-[700]">
                                      <SelectItem value="all">All conditions (AND)</SelectItem>
                                      <SelectItem value="any">Any condition (OR)</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>

                                {(selectedField.conditionalLogic.rules || []).map((cRule, idx) => (
                                  <div key={cRule.id} className="p-2.5 rounded-lg border border-line bg-surface-subtle/50 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-bold uppercase text-fg-muted">If Field {idx + 1}</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = (selectedField.conditionalLogic?.rules || []).filter((r) => r.id !== cRule.id);
                                          handleUpdateField({
                                            ...selectedField,
                                            conditionalLogic: { ...selectedField.conditionalLogic!, rules: next },
                                          });
                                        }}
                                        className="text-danger-fg-600 hover:bg-danger-50 p-1 rounded cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <Select
                                      value={cRule.fieldId || "__none__"}
                                      onValueChange={(val) => {
                                        const next = (selectedField.conditionalLogic?.rules || []).map((r) =>
                                          r.id === cRule.id ? { ...r, fieldId: val === "__none__" ? "" : val } : r
                                        );
                                        handleUpdateField({
                                          ...selectedField,
                                          conditionalLogic: { ...selectedField.conditionalLogic!, rules: next },
                                        });
                                      }}
                                    >
                                      <SelectTrigger className="w-full h-8 px-2 border border-border rounded-lg text-xs bg-surface">
                                        <SelectValue placeholder="Select field..." />
                                      </SelectTrigger>
                                      <SelectContent className="z-[700]">
                                        <SelectItem value="__none__">Select field...</SelectItem>
                                        {formFields
                                          .filter((f) => f.id !== selectedField.id)
                                          .map((f) => (
                                            <SelectItem key={f.id} value={String(f.id)}>
                                              {f.label || f.name}
                                            </SelectItem>
                                          ))}
                                      </SelectContent>
                                    </Select>
                                    <Select
                                      value={cRule.operator}
                                      onValueChange={(val) => {
                                        const next = (selectedField.conditionalLogic?.rules || []).map((r) =>
                                          r.id === cRule.id ? { ...r, operator: val } : r
                                        );
                                        handleUpdateField({
                                          ...selectedField,
                                          conditionalLogic: { ...selectedField.conditionalLogic!, rules: next },
                                        });
                                      }}
                                    >
                                      <SelectTrigger className="w-full h-8 px-2 border border-border rounded-lg text-xs bg-surface">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="z-[700]">
                                        <SelectItem value="equals">Equals</SelectItem>
                                        <SelectItem value="not_equals">Not equals</SelectItem>
                                        <SelectItem value="contains">Contains</SelectItem>
                                        <SelectItem value="not_contains">Does not contain</SelectItem>
                                        <SelectItem value="is_empty">Is empty</SelectItem>
                                        <SelectItem value="is_not_empty">Is not empty</SelectItem>
                                        <SelectItem value="greater_than">Greater than</SelectItem>
                                        <SelectItem value="less_than">Less than</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    {!["is_empty", "is_not_empty"].includes(cRule.operator) && (
                                      <div className="relative">
                                        <input
                                          type="text"
                                          value={cRule.value}
                                          onChange={(e) => {
                                            const next = (selectedField.conditionalLogic?.rules || []).map((r) =>
                                              r.id === cRule.id ? { ...r, value: e.target.value } : r
                                            );
                                            handleUpdateField({
                                              ...selectedField,
                                              conditionalLogic: { ...selectedField.conditionalLogic!, rules: next },
                                            });
                                          }}
                                          placeholder="Static value or variable..."
                                          className="w-full pl-2.5 pr-8 py-1.5 border border-border rounded-lg text-xs bg-surface"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setVariableModalTarget({ kind: "condition", ruleId: cRule.id })}
                                          title="Insert Variable"
                                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-primary-50 text-fg-muted hover:text-brand-fg cursor-pointer"
                                        >
                                          <Braces className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}

                                <button
                                  type="button"
                                  onClick={() => {
                                    const otherField = formFields.find((f) => f.id !== selectedField.id);
                                    const next = [
                                      ...(selectedField.conditionalLogic?.rules || []),
                                      {
                                        id: `cond-${Date.now()}`,
                                        fieldId: otherField ? String(otherField.id) : "",
                                        operator: "equals",
                                        value: "",
                                      },
                                    ];
                                    handleUpdateField({
                                      ...selectedField,
                                      conditionalLogic: { ...selectedField.conditionalLogic!, rules: next },
                                    });
                                  }}
                                  className="w-full py-1.5 rounded-lg border border-dashed border-line-strong text-xs font-semibold text-brand-fg hover:bg-primary-50/40 flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Add Condition
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Pinned Footer with Done Button */}
                    <div className="shrink-0 p-3 border-t border-line bg-surface">
                      <button
                        type="button"
                        onClick={handleCloseFieldSettings}
                        className="w-full h-10 bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis rounded-lg transition-colors text-[13px] font-medium flex items-center justify-center cursor-pointer shadow-2xs"
                        style={{ fontFamily: 'DM Sans, sans-serif' }}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Nothing selected: Form Elements & Create form using existing fields */
                  <div className="p-4 flex flex-col flex-1 min-h-0 overflow-y-auto">
                    <div className="mb-3">
                      <h3 className="text-xs font-bold text-fg" style={{ fontFamily: 'DM Sans, sans-serif' }}>
                        Form Elements
                      </h3>
                      <p className="text-[11px] text-fg-muted-alt2 mt-0.5" style={{ fontFamily: 'Outfit, sans-serif' }}>
                        Click or drag elements to canvas
                      </p>
                    </div>

                    {/* 8px gaps between the field tiles (rows and columns) */}
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { type: "text", label: "Short Text", icon: Type },
                        { type: "textarea", label: "Long Text", icon: AlignLeft },
                        { type: "number", label: "Number", icon: Hash },
                        { type: "date", label: "Date", icon: Calendar },
                        { type: "select", label: "Dropdown", icon: ChevronDown },
                        { type: "multiselect", label: "Multi-Select", icon: ListChecks },
                        { type: "radio", label: "Radio Button", icon: Circle },
                        { type: "checkbox", label: "Checkbox", icon: Square },
                        { type: "file", label: "File Upload", icon: Upload },
                        { type: "email", label: "Email", icon: Mail },
                        { type: "tel", label: "Phone", icon: Phone },
                        { type: "signature", label: "Signature", icon: PenTool },
                        { type: "html", label: "HTML Block", icon: Code },
                        { type: "book_appointment", label: "Book Appointment", icon: CalendarCheck },
                        { type: "record_payment", label: "Record Payment", icon: CreditCard },
                      ].map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          draggable
                          onDragStart={() => handleDragStart(item.type, item.label)}
                          onClick={() => handleAddField(item.type, item.label)}
                          className="group flex flex-col items-center gap-1.5 p-2.5 bg-surface border border-line rounded-lg hover:border-primary-600-alt hover:shadow-2xs hover:bg-primary-50/20 transition-all cursor-grab active:cursor-grabbing text-center"
                        >
                          <div className="w-6 h-6 rounded bg-surface-subtle flex items-center justify-center text-fg-muted-alt2 group-hover:bg-primary-100 group-hover:text-primary-fg-600-alt transition-colors">
                            <item.icon className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-[11px] font-medium leading-tight truncate w-full text-fg" style={{ fontFamily: 'Outfit, sans-serif' }}>
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Section label "EXISTING FIELDS": 11px, weight 600, letter-spacing 0.06em, color #64748B, uppercase. 16px space above it, separated by a 1px #E2E8F0 divider. */}
                    <div className="mt-4 pt-4 border-t border-line">
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted-alt2" style={{ fontFamily: 'Outfit, sans-serif' }}>
                        EXISTING FIELDS
                      </span>

                      {/* Text button: no border, no background, no shadow, not full width, 8px space below label, 4px 0 padding, hover underline */}
                      <button
                        type="button"
                        onClick={() => setShowSelectFieldModal(true)}
                        title="Import configured fields from your CRM, Process, or Appointments."
                        aria-label="Select from Field Library"
                        className="mt-2 py-1 px-0 h-auto inline-flex items-center gap-2 text-primary-fg-600-alt hover:text-primary-fg-700-alt active:text-primary-fg-800-alt text-[13px] font-medium hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600-alt focus-visible:ring-offset-1 focus-visible:rounded-[4px] transition-colors"
                        style={{ fontFamily: 'DM Sans, sans-serif' }}
                      >
                        <Sliders className="w-4 h-4 text-current shrink-0" />
                        <span>Select from Field Library</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
      </main>

      {/* ── Form Settings Drawer ── */}
      <DrawerShell
        isOpen={showFormSettingsDrawer}
        onClose={() => setShowFormSettingsDrawer(false)}
        title="Form Settings"
        subtitle={formTitle || "Untitled Form"}
        icon={<SettingsIcon className="w-4 h-4 text-primary-fg-600" />}
        width="max-w-[520px]"
        bodyClassName="p-5 overflow-y-auto"
        tabs={
          <div className="flex items-center gap-6 -mb-2.5">
            {(
              [
                { id: "general", label: "General" },
                { id: "appearance", label: "Appearance" },
                { id: "multiStep", label: "Multi-Step" },
                { id: "confirmation", label: "Submission" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSettingsTab(t.id)}
                className={`py-2.5 text-[13px] transition-colors relative cursor-pointer focus:outline-none ${
                  settingsTab === t.id
                    ? "text-brand-fg font-semibold"
                    : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {t.label}
                {settingsTab === t.id && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                )}
              </button>
            ))}
          </div>
        }
      >
        <FormSettings
          activeTab={settingsTab}
          hideTabs
          formTitle={formTitle}
          formDescription={formDescription}
          onTitleChange={setFormTitle}
          onDescriptionChange={setFormDescription}
          onPreview={() => {
            setShowFormSettingsDrawer(false);
            setShowPreviewDrawer(true);
          }}
          onPublish={() => {
            setShowFormSettingsDrawer(false);
            handlePublishForm();
          }}
          autoCreateClient={autoCreateClient}
          onAutoCreateClientChange={setAutoCreateClient}
          autoCreateProcessId={autoCreateProcessId}
          onAutoCreateProcessIdChange={setAutoCreateProcessId}
          autoCreateStageId={autoCreateStageId}
          onAutoCreateStageIdChange={setAutoCreateStageId}
          createContactIfMissing={createContactIfMissing}
          onCreateContactIfMissingChange={handleCreateContactIfMissingChange}
          contactCategory={contactCategory}
          onContactCategoryChange={setContactCategory}
          customUrlSlug={customUrlSlug}
          onCustomUrlSlugChange={setCustomUrlSlug}
          backgroundTheme={backgroundTheme}
          onBackgroundThemeChange={setBackgroundTheme}
          typography={typography}
          onTypographyChange={setTypography}
          buttonColor={buttonColor}
          onButtonColorChange={setButtonColor}
          formLogo={formLogo}
          onFormLogoChange={setFormLogo}
          submitButtonText={submitButtonText}
          onSubmitButtonTextChange={setSubmitButtonText}
          enableMultiStep={enableMultiStep}
          onEnableMultiStepChange={setEnableMultiStep}
          progressBar={progressBar}
          onProgressBarChange={setProgressBar}
          progressTracking={progressTracking}
          onProgressTrackingChange={setProgressTracking}
          prevButtonText={prevButtonText}
          onPrevButtonTextChange={setPrevButtonText}
          nextButtonText={nextButtonText}
          onNextButtonTextChange={setNextButtonText}
          currentFormId={formId}
          formFields={formFields}
          recordMode={recordMode}
          onRecordModeChange={setRecordMode}
          checkBy={checkBy}
          onCheckByChange={setCheckBy}
          useOrgLogo={useOrgLogo}
          onUseOrgLogoChange={setUseOrgLogo}
          submissionBehavior={submissionBehavior}
          onSubmissionBehaviorChange={setSubmissionBehavior}
          showConfirmationMessage={showConfirmationMessage}
          onShowConfirmationMessageChange={setShowConfirmationMessage}
          successMessage={successMessage}
          onSuccessMessageChange={setSuccessMessage}
          redirectUrl={redirectUrl}
          onRedirectUrlChange={setRedirectUrl}
          redirectPage={redirectPage}
          onRedirectPageChange={setRedirectPage}
          redirectWebformId={redirectWebformId}
          onRedirectWebformIdChange={setRedirectWebformId}
          redirectFieldMappings={redirectFieldMappings}
          onRedirectFieldMappingsChange={setRedirectFieldMappings}
          confirmationChannels={confirmationChannels}
          onConfirmationChannelsChange={handleConfirmationChannelsChange}
          postSubmitWorkflows={postSubmitWorkflows}
          onPostSubmitWorkflowsChange={setPostSubmitWorkflows}
        />
      </DrawerShell>

      {/* ── Live End-User Preview Drawer ── */}
      <DrawerShell
        isOpen={showPreviewDrawer}
        onClose={() => setShowPreviewDrawer(false)}
        title="Form Preview"
        subtitle={formTitle || "Untitled Form"}
        icon={<Eye className="w-4 h-4 text-primary-fg-600" />}
        width="max-w-[720px]"
        bodyClassName="p-0 overflow-hidden flex flex-col"
      >
        <div className="flex-1 min-h-0 flex flex-col bg-surface-muted/70 overflow-hidden">
                <div
                  className={`flex-1 min-h-0 overflow-y-auto p-6 flex justify-center items-start transition-colors ${
                    backgroundTheme === "dark" ? "bg-[#090d16]" : "bg-surface-muted/70"
                  }`}
                >
                  <div
                    data-theme={backgroundTheme === "dark" ? "dark" : undefined}
                    style={
                      {
                        borderTopWidth: "6px",
                        borderTopColor: buttonColor,
                        ...(backgroundTheme === "dark"
                          ? {
                              colorScheme: "dark",
                              "--canvas": "#090d16",
                              "--surface": "#161f30",
                              "--surface-subtle": "#0e1727",
                              "--surface-muted": "#1e2739",
                              "--surface-strong": "#2b3548",
                              "--surface-strong-alt": "#2b3548",
                              "--line": "rgba(255,255,255,0.10)",
                              "--line-alt": "rgba(255,255,255,0.12)",
                              "--line-subtle": "rgba(255,255,255,0.08)",
                              "--line-strong-alt": "rgba(255,255,255,0.18)",
                              "--border": "rgba(255,255,255,0.12)",
                              "--fg": "#eef2f8",
                              "--fg-max": "#f8fafc",
                              "--fg-max-alt": "#f8fafc",
                              "--fg-soft": "#e2e8f0",
                              "--fg-secondary": "#cbd5e1",
                              "--fg-secondary-alt": "#cbd5e1",
                              "--fg-tertiary": "#94a3b8",
                              "--fg-tertiary-alt": "#94a3b8",
                              "--fg-muted": "#94a3b8",
                              "--fg-muted-alt": "#94a3b8",
                              "--fg-muted-alt2": "#cbd5e1",
                              "--fg-subtle": "#94a3b8",
                              "--fg-subtle-alt": "#94a3b8",
                              "--foreground": "#eef2f8",
                              "--muted-foreground": "#94a3b8",
                            }
                          : {}),
                      } as React.CSSProperties
                    }
                    className={`w-full max-w-[560px] p-6 rounded-2xl border shadow-sm space-y-5 transition-all ${
                      backgroundTheme === "dark"
                        ? "bg-[#111827] border-white/10 text-slate-100 shadow-2xl"
                        : "bg-surface border-line text-foreground"
                    }`}
                  >
                    <div className="border-b border-line pb-3.5">
                      <div className="mb-3">
                        <img
                          src={(useOrgLogo && activeOrganization?.logo) ? activeOrganization.logo : defaultMaLogo}
                          alt="Form Logo"
                          className="h-8 w-auto max-w-[180px] object-contain"
                        />
                      </div>
                      <h2
                        className="text-xl font-bold mb-1 text-fg"
                        style={{
                          fontFamily: typography.includes("Outfit")
                            ? "Outfit, sans-serif"
                            : typography.includes("Roboto")
                            ? "Roboto, sans-serif"
                            : typography.includes("Inter")
                            ? "Inter, sans-serif"
                            : typography.includes("Montserrat")
                            ? "Montserrat, sans-serif"
                            : "DM Sans, sans-serif",
                        }}
                      >
                        {formTitle || "Untitled Form"}
                      </h2>
                      {formDescription && (
                        <p className="text-xs text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {formDescription}
                        </p>
                      )}
                    </div>

                    <div className="space-y-4">
                      {(() => {
                        const visibleFields = formFields.filter((field) => {
                          if (field.hiddenField) return false;
                          const cl = field.conditionalLogic;
                          if (!cl?.enabled || !cl.rules?.length) return true;
                          const evalRule = (r: { fieldId: string; operator: string; value: string }) => {
                            const rawVal = String(fieldValues[Number(r.fieldId)] ?? "").trim();
                            const target = (r.value || "").trim();
                            switch (r.operator) {
                              case "equals": return rawVal.toLowerCase() === target.toLowerCase();
                              case "not_equals": return rawVal.toLowerCase() !== target.toLowerCase();
                              case "contains": return rawVal.toLowerCase().includes(target.toLowerCase());
                              case "not_contains": return !rawVal.toLowerCase().includes(target.toLowerCase());
                              case "is_empty": return rawVal.length === 0;
                              case "is_not_empty": return rawVal.length > 0;
                              case "greater_than": return Number(rawVal) > Number(target);
                              case "less_than": return Number(rawVal) < Number(target);
                              default: return true;
                            }
                          };
                          const matched = cl.match === "any" ? cl.rules.some(evalRule) : cl.rules.every(evalRule);
                          return cl.action === "hide" ? !matched : matched;
                        });

                        // Group visible fields by pageIndex (or builderPageCount)
                        const maxPageFromFields = visibleFields.reduce(
                          (max, f) => Math.max(max, f.pageIndex ?? 0),
                          0
                        );
                        const pageCount = Math.max(builderPageCount, maxPageFromFields + 1);
                        const pages: FormField[][] = Array.from({ length: pageCount }, () => []);
                        visibleFields.forEach((f) => {
                          if (f.type !== "page-break" && f.type !== "pagebreak") {
                            pages[f.pageIndex ?? 0].push(f);
                          }
                        });
                        const activePageIdx = Math.min(previewPage, Math.max(0, pages.length - 1));
                        const pageFields = pages[activePageIdx] || [];
                        const inputFields = visibleFields.filter((f) => f.type !== "page-break" && f.type !== "pagebreak");
                        const completedCount = inputFields.filter((f) => {
                          const v = fieldValues[f.id];
                          return typeof v === "string" ? v.trim().length > 0 : Boolean(v);
                        }).length;
                        const fieldPct = inputFields.length > 0 ? Math.round((completedCount / inputFields.length) * 100) : 0;
                        const stepPct = Math.round(((activePageIdx + 1) / Math.max(1, pages.length)) * 100);

                        if (formFields.length === 0) {
                          return <p className="text-xs text-muted-foreground italic text-center py-8">No fields added to form yet.</p>;
                        }

                        return (
                          <>
                            {enableMultiStep && progressBar !== "None" && (
                              <div className="space-y-1.5 pb-1">
                                {(() => {
                                  const isFieldWise = progressTracking === "field";
                                  const totalUnits = isFieldWise ? inputFields.length : pages.length;
                                  const activeUnits = isFieldWise ? completedCount : activePageIdx + 1;
                                  const pct = isFieldWise ? fieldPct : stepPct;

                                  if (progressBar === "Step Circles" || progressBar === "Numbered Steps") {
                                    const count = Math.max(1, totalUnits);
                                    return (
                                      <div className="space-y-1">
                                        <div className="flex items-center justify-between text-[11px] font-semibold text-fg-muted">
                                          <span>
                                            {isFieldWise
                                              ? `${completedCount} of ${inputFields.length} fields`
                                              : `Page ${activePageIdx + 1} of ${pages.length}`}
                                          </span>
                                          <span>{pct}%</span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                          {Array.from({ length: count }).map((_, idx) => {
                                            const isDone = isFieldWise ? idx < completedCount : idx <= activePageIdx;
                                            return (
                                              <div key={idx} className="flex items-center gap-1.5 flex-1">
                                                <span
                                                  className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                                    isDone
                                                      ? "bg-brand text-fg-on-emphasis"
                                                      : "bg-surface-muted text-fg-muted"
                                                  }`}
                                                >
                                                  {progressBar === "Numbered Steps" ? idx + 1 : isDone ? "✓" : ""}
                                                </span>
                                                {idx < count - 1 && (
                                                  <div
                                                    className={`h-0.5 flex-1 ${
                                                      (isFieldWise ? idx < completedCount - 1 : idx < activePageIdx)
                                                        ? "bg-brand"
                                                        : "bg-surface-muted"
                                                    }`}
                                                  />
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );
                                  }

                                  return (
                                    <>
                                      <div className="flex items-center justify-between text-[11px] font-semibold text-fg-muted">
                                        <span>
                                          {isFieldWise
                                            ? `${activeUnits} of ${totalUnits} fields`
                                            : `Page ${activePageIdx + 1} of ${pages.length}`}
                                        </span>
                                        <span>{pct}%</span>
                                      </div>
                                      <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                                        <div className="h-full bg-brand transition-all duration-300" style={{ width: `${pct}%` }} />
                                      </div>
                                    </>
                                  );
                                })()}
                              </div>
                            )}

                            {pageFields.map(field => (
                              <FieldRenderer
                                key={field.id}
                                field={field}
                                isPreview={true}
                                isSelected={false}
                                isDropTarget={false}
                                fieldValue={fieldValues[field.id]}
                                allFieldValues={fieldValues}
                                onFieldClick={() => { }}
                                onFieldChange={(val) => setFieldValues({ ...fieldValues, [field.id]: val })}
                                onDuplicate={() => { }}
                                onDelete={() => { }}
                                onDragStart={() => { }}
                                onDragOver={() => { }}
                                onDrop={() => { }}
                                onConditionalLogic={() => { }}
                              />
                            ))}

                            <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
                              {pages.length > 1 && activePageIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
                                  className="px-4 py-2.5 rounded-lg border border-line text-xs font-semibold cursor-pointer"
                                >
                                  {prevButtonText || "Back"}
                                </button>
                              )}
                              {pages.length > 1 && activePageIdx < pages.length - 1 ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewPage((p) => Math.min(pages.length - 1, p + 1))}
                                  style={{ backgroundColor: buttonColor, fontFamily: "DM Sans, sans-serif" }}
                                  className="flex-1 py-2.5 px-5 rounded-lg text-fg-on-emphasis font-semibold shadow-2xs hover:opacity-90 transition-opacity text-xs cursor-pointer"
                                >
                                  {nextButtonText || "Next"}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    for (const field of formFields) {
                                      if (field.hiddenField) continue;
                                      const val = fieldValues[field.id];
                                      const strVal = typeof val === "string" ? val.trim() : val ? "filled" : "";
                                      if (field.required && !strVal) {
                                        toast.error(`${field.label || field.name} is required`);
                                        return;
                                      }
                                      if (field.validationRules?.rules?.length) {
                                        const checkRule = (r: { operator: string; value?: string }) => {
                                          const s = String(val ?? "");
                                          const t = r.value || "";
                                          switch (r.operator) {
                                            case "contains": return s.toLowerCase().includes(t.toLowerCase());
                                            case "not_contains": return !s.toLowerCase().includes(t.toLowerCase());
                                            case "equals": return s === t;
                                            case "not_equals": return s !== t;
                                            case "starts_with": return s.startsWith(t);
                                            case "ends_with": return s.endsWith(t);
                                            case "min_length": return s.length >= Number(t || 0);
                                            case "max_length": return s.length <= Number(t || Infinity);
                                            case "min_value": return Number(s) >= Number(t || 0);
                                            case "max_value": return Number(s) <= Number(t || Infinity);
                                            case "is_email": return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
                                            case "is_phone": return /^[+]?[\d\s\-().]{7,}$/.test(s);
                                            case "is_url": return /^https?:\/\/.+/.test(s);
                                            case "matches_regex": try { return new RegExp(t).test(s); } catch { return true; }
                                            default: return true;
                                          }
                                        };
                                        const pass =
                                          field.validationRules.match === "any"
                                            ? field.validationRules.rules.some(checkRule)
                                            : field.validationRules.rules.every(checkRule);
                                        if (!pass) {
                                          const msg = field.validationRules.rules.find((r) => r.errorMessage)?.errorMessage;
                                          toast.error(msg || `Validation failed for ${field.label || field.name}`);
                                          return;
                                        }
                                      }
                                    }
                                    const hasBooking = formFields.some((f) => f.type === "book_appointment");
                                    const hasPayment = formFields.some((f) => f.type === "record_payment");
                                    if (hasBooking && hasPayment) {
                                      toast.success("Form submitted! Appointment booked and invoice payment recorded.");
                                    } else if (hasBooking) {
                                      toast.success("Form submitted! Appointment booked.");
                                    } else if (hasPayment) {
                                      toast.success("Form submitted! Invoice & payment recorded.");
                                    } else {
                                      toast.success("Form submitted successfully!");
                                    }
                                  }}
                                  style={{ backgroundColor: buttonColor, fontFamily: "DM Sans, sans-serif" }}
                                  className="flex-1 py-2.5 px-5 rounded-lg text-fg-on-emphasis font-semibold shadow-2xs hover:opacity-90 transition-opacity text-xs cursor-pointer"
                                >
                                  {submitButtonText || "Submit"}
                                </button>
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                </div>
              </div>
        </div>
      </DrawerShell>

      {showSelectFieldModal && (
        <SelectFieldsModal
          initiallySelected={formFields.filter(f => f.sourceFieldKey).map(f => f.sourceFieldKey!)}
          onClose={() => setShowSelectFieldModal(false)}
          onApply={(keys) => {
            keys.forEach(key => {
              const allModules: FieldModule[] = ["client", "process", "appointment", "call", "service", "organization"];
              for (const mod of allModules) {
                const fields = getAllFields(mod);
                const match = fields.find(f => f.key === key);
                if (match) {
                  const exists = formFields.some(ff => ff.sourceFieldKey === key && ff.module === mod);
                  if (!exists) {
                    handleAddRegistryField(key, mod, match.source);
                  }
                  break;
                }
              }
            });
          }}
        />
      )}

      <DocumentSelectFieldsModal
        isOpen={Boolean(variableModalTarget)}
        onClose={() => setVariableModalTarget(null)}
        onInsert={(token) => {
          if (!token || !selectedField || !variableModalTarget) return;
          if (variableModalTarget.kind === "option") {
            const newOptions = selectedField.options?.map((o) =>
              o.id === variableModalTarget.optionId
                ? { ...o, label: token, value: token }
                : o
            );
            handleUpdateField({ ...selectedField, options: newOptions });
          } else if (variableModalTarget.kind === "condition" && selectedField.conditionalLogic) {
            const nextRules = selectedField.conditionalLogic.rules.map((r) =>
              r.id === variableModalTarget.ruleId ? { ...r, value: token } : r
            );
            handleUpdateField({
              ...selectedField,
              conditionalLogic: { ...selectedField.conditionalLogic, rules: nextRules },
            });
          } else if (variableModalTarget.kind === "validation" && selectedField.validationRules) {
            const nextRules = selectedField.validationRules.rules.map((r) =>
              r.id === variableModalTarget.ruleId ? { ...r, value: token } : r
            );
            handleUpdateField({
              ...selectedField,
              validationRules: { ...selectedField.validationRules, rules: nextRules },
            });
          }
          setVariableModalTarget(null);
        }}
      />

      {(showUnsavedModal || blocker.state === "blocked") && (
        <div
          className="fixed inset-0 z-[700] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-scrim/45 backdrop-blur-xs"
            onClick={() => {
              setShowUnsavedModal(false);
              if (blocker.state === "blocked") blocker.reset();
            }}
          />
          <div className="relative w-full max-w-[420px] bg-surface rounded-2xl border border-line shadow-2xl p-5 z-10 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                Unsaved changes
              </h3>
              <p className="text-xs text-fg-muted">
                You have unsaved changes on this form. If you leave now, your changes will be lost.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowUnsavedModal(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                Stay
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (blocker.state === "blocked") {
                    allowNavigationRef.current = true;
                    blocker.proceed();
                  } else {
                    performLeave();
                  }
                }}
              >
                Leave without saving
              </Button>
            </div>
          </div>
        </div>
      )}
    
    </div>
  );

  if (isDrawer) {
    return (
      <div className="fixed inset-0 flex justify-end overflow-hidden z-[650] select-none">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-scrim/40 backdrop-blur-xs transition-opacity duration-300"
          onClick={handleCancel}
        />

        {/* Drawer Panel: about 1100px max or 80% of viewport, anchored to right */}
        <div data-drawer-panel className="relative w-[80vw] max-w-[1100px] h-full bg-surface-subtle shadow-2xl flex flex-col z-50 border-l border-line-alt overflow-hidden transform transition-transform duration-300 ease-out">
          {contentJSX}
        </div>
      </div>
    );
  }

  return contentJSX;
}

export function FormBuilderDrawer(props: Omit<FormBuilderProps, "isDrawer">): React.ReactElement | null {
  return <FormBuilder {...props} isDrawer={true} />;
}