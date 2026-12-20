// ShareFormDrawer.tsx
import React, { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { Copy, Link2, MessageSquare, Mail, MessageCircle, AlertTriangle, Plus, Smartphone, ChevronDown, Check, Share2 } from "lucide-react";
import { CustomSideDrawer } from "../ui/drawer";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import VariablePickerButton from "../process/VariablePickerButton";
import { getStoredSmsTemplates, getStoredEmailTemplates } from "../../../lib/messagingTemplatesStore";
import {
  ShareFormDrawerProps,
  ShareChannel,
  ShareClient,
  ShareLiteralRecipient,
} from "./shareTypes";
import ShareRecipientPicker from "./ShareRecipientPicker";
import {
  createPaymentFromLink,
  defaultPaymentWorkflow,
  getPaymentWorkflows,
  markPaymentSent,
} from "../../../lib/paymentWorkflow";


// ─── Style constants ──────────────────────────────────────────────────────────
const SELECT_STYLE = "px-3 py-2.5 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer w-full";
const SELECT_INLINE: React.CSSProperties = { fontFamily: "Outfit, sans-serif", color: "#64748B" };

const LABEL_STYLE: React.CSSProperties = { fontFamily: "DM Sans, sans-serif", color: "#020817" };
const MUTED_STYLE: React.CSSProperties = { fontFamily: "Outfit, sans-serif", color: "#94A3B8" };

// Mock connected account lists per channel
const CONNECTED_ACCOUNTS: Record<ShareChannel, Array<{ value: string; label: string }>> = {
  sms: [
    { value: "+15551234567", label: "+1 (555) 123-4567" },
    { value: "+15559876543", label: "+1 (555) 987-6543" },
  ],
  whatsapp: [
    { value: "+15551234567", label: "+1 (555) 123-4567" },
    { value: "+15550001122", label: "+1 (555) 000-1122" },
  ],
  email: [
    { value: "support@company.com", label: "support@company.com" },
    { value: "notifications@company.com", label: "notifications@company.com" },
  ],
  patient_app: [],
};

interface WhatsappTemplate {
  id: string;
  name: string;
  identifier: string;
  category: "Marketing" | "Utility" | "Authentication";
  language: string;
  header: { type: "none" | "text" | "image"; content?: string };
  bodyText: string;
  footerText?: string;
  buttons: Array<{ type: string; label: string; value?: string }>;
  createdAt: string;
}

function loadTemplates(): WhatsappTemplate[] {
  try {
    return JSON.parse(localStorage.getItem("whatsappGlobalTemplates") || "[]");
  } catch {
    return [];
  }
}

// ─── SMS Panel ───────────────────────────────────────────────────────────────

function SmsPanel({
  formUrl,
  initialMessage,
  hideLinkSection,
  initialTemplateId,
}: {
  formUrl: string;
  initialMessage?: string;
  hideLinkSection?: boolean;
  initialTemplateId?: string;
}) {
  const smsTemplates = useMemo(() => getStoredSmsTemplates(), []);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId || "");
  const defaultMsg = initialMessage !== undefined ? initialMessage : hideLinkSection ? "" : `Hi! Please fill out this form: ${formUrl}`;
  const [message, setMessage] = useState(defaultMsg);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setSelectedTemplateId(initialTemplateId || "");
    setMessage(initialMessage !== undefined ? initialMessage : hideLinkSection ? "" : `Hi! Please fill out this form: ${formUrl}`);
  }, [initialMessage, hideLinkSection, formUrl, initialTemplateId]);
  const charCount = message.length;
  const smsSegments = Math.ceil(charCount / 160) || 1;

  return (
    <div className="space-y-4">
      {smsTemplates.length > 0 && (
        <div>
          <label className="block text-sm font-semibold mb-1.5" style={LABEL_STYLE}>Template</label>
          <Select
            value={selectedTemplateId || undefined}
            onValueChange={(id) => {
              setSelectedTemplateId(id);
              const tpl = smsTemplates.find((t) => t.id === id);
              if (tpl) setMessage(tpl.bodyText);
            }}
          >
            <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
              <SelectValue placeholder="Select SMS template..." />
            </SelectTrigger>
            <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
              {smsTemplates.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-xs rounded-lg cursor-pointer">
                  {t.name} — {t.category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-semibold" style={LABEL_STYLE}>Message</label>
          <VariablePickerButton
            targetRef={textareaRef}
            value={message}
            onChange={setMessage}
            label="{ } Insert Variable"
          />
        </div>
        <textarea
          ref={textareaRef}
          value={message}
          onChange={e => setMessage(e.target.value)}
          rows={5}
          placeholder="Type your SMS message..."
          className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-surface resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
          style={{ fontFamily: "Outfit, sans-serif" }}
        />
        <p className="text-xs mt-1 text-right" style={MUTED_STYLE}>
          {charCount} chars · {smsSegments} SMS segment{smsSegments !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}

// ─── Email Panel ─────────────────────────────────────────────────────────────

function EmailPanel({
  formName,
  formUrl,
  initialSubject,
  initialMessage,
  hideLinkSection,
  initialTemplateId,
}: {
  formName: string;
  formUrl: string;
  initialSubject?: string;
  initialMessage?: string;
  hideLinkSection?: boolean;
  initialTemplateId?: string;
}) {
  const emailTemplates = useMemo(() => getStoredEmailTemplates(), []);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId || "");
  const defaultSubject = initialSubject !== undefined ? initialSubject : hideLinkSection ? "" : `${formName} — please complete this form`;
  const defaultBody = initialMessage !== undefined ? initialMessage : hideLinkSection ? "" : `Hello,\n\nPlease complete the following form: ${formUrl}\n\nThanks!`;
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setSelectedTemplateId(initialTemplateId || "");
    setSubject(initialSubject !== undefined ? initialSubject : hideLinkSection ? "" : `${formName} — please complete this form`);
    setBody(initialMessage !== undefined ? initialMessage : hideLinkSection ? "" : `Hello,\n\nPlease complete the following form: ${formUrl}\n\nThanks!`);
  }, [initialSubject, initialMessage, hideLinkSection, formName, formUrl, initialTemplateId]);

  return (
    <div className="space-y-4">
      {emailTemplates.length > 0 && (
        <div>
          <label className="block text-sm font-semibold mb-1.5" style={LABEL_STYLE}>Template</label>
          <Select
            value={selectedTemplateId || undefined}
            onValueChange={(id) => {
              setSelectedTemplateId(id);
              const tpl = emailTemplates.find((t) => t.id === id);
              if (tpl) {
                setSubject(tpl.subject);
                setBody(tpl.bodyText);
              }
            }}
          >
            <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
              <SelectValue placeholder="Select Email template..." />
            </SelectTrigger>
            <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
              {emailTemplates.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-xs rounded-lg cursor-pointer">
                  {t.name} — {t.category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div>
        <label className="block text-sm font-semibold mb-1.5" style={LABEL_STYLE}>Subject</label>
        <input
          type="text"
          value={subject}
          onChange={e => setSubject(e.target.value)}
          placeholder="Email subject..."
          className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
          style={{ fontFamily: "Outfit, sans-serif" }}
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-semibold" style={LABEL_STYLE}>Email Body</label>
          <VariablePickerButton
            targetRef={bodyRef}
            value={body}
            onChange={setBody}
            label="{ } Insert Variable"
          />
        </div>
        <textarea
          ref={bodyRef}
          value={body}
          onChange={e => setBody(e.target.value)}
          rows={7}
          placeholder="Hello {{contact_name}}, ..."
          className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-surface resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
          style={{ fontFamily: "Outfit, sans-serif" }}
        />
      </div>
    </div>
  );
}

// ─── WhatsApp Panel ──────────────────────────────────────────────────────────

function WhatsAppPanel({ onCloseDrawer, initialTemplateId }: { onCloseDrawer: () => void; initialTemplateId?: string }) {
  const navigate = useNavigate();
  const [templates] = useState<WhatsappTemplate[]>(() => loadTemplates());
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    if (initialTemplateId) return initialTemplateId;
    const t = loadTemplates();
    return t.length > 0 ? t[0].id : "";
  });

  useEffect(() => {
    if (initialTemplateId) {
      setSelectedTemplateId(initialTemplateId);
    }
  }, [initialTemplateId]);

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  const handleNavigateToCreateTemplate = () => {
    onCloseDrawer();
    navigate("/chats?tab=templates&action=create");
  };

  return (
    <div className="space-y-4">
      {templates.length === 0 ? (
        <div className="text-sm text-fg-muted-alt p-4 bg-surface-subtle rounded-lg border border-dashed border-line-alt space-y-2">
          <p style={{ fontFamily: "Outfit, sans-serif" }}>No templates yet — create one below to get started.</p>
          <button
            type="button"
            onClick={handleNavigateToCreateTemplate}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 transition-colors"
            style={{ fontFamily: "DM Sans, sans-serif" }}
          >
            <Plus className="w-3.5 h-3.5" /> Create new template
          </button>
        </div>
      ) : (
        <>
          <div>
            <label className="block text-sm font-semibold mb-1.5" style={LABEL_STYLE}>Template</label>
            <Select
              value={selectedTemplateId || undefined}
              onValueChange={setSelectedTemplateId}
            >
              <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                <SelectValue placeholder="Select template..." />
              </SelectTrigger>
              <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id} className="text-xs rounded-lg cursor-pointer">
                    {t.name} — {t.category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTemplate?.bodyText && (
            <div className="p-3 rounded-lg border border-border bg-surface-subtle/60 text-xs text-fg-secondary whitespace-pre-wrap leading-relaxed" style={{ fontFamily: "Outfit, sans-serif" }}>
              {selectedTemplate.bodyText}
            </div>
          )}

          <button
            type="button"
            onClick={handleNavigateToCreateTemplate}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 transition-colors"
            style={{ fontFamily: "DM Sans, sans-serif" }}
          >
            <Plus className="w-3.5 h-3.5" /> Create new template
          </button>
        </>
      )}
    </div>
  );
}

// ─── Patient Companion App Panel ─────────────────────────────────────────────

function PatientAppPanel({ formName }: { formName: string }) {
  const defaultMsg = `Please complete the ${formName} form in your companion app prior to your next consultation.`;
  const [message, setMessage] = useState(defaultMsg);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-semibold" style={LABEL_STYLE}>
            Companion App Note (Optional)
          </label>
          <VariablePickerButton
            targetRef={textareaRef}
            value={message}
            onChange={setMessage}
            label="{ } Insert Variable"
          />
        </div>
        <textarea
          ref={textareaRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          placeholder="Type a note or instructions for the patient..."
          className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-surface resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
          style={{ fontFamily: "Outfit, sans-serif" }}
        />
        <p className="text-xs mt-1.5" style={MUTED_STYLE}>
          This form will be immediately assigned to the patient's companion app under <strong>Forms &amp; Questionnaires</strong>.
        </p>
      </div>
    </div>
  );
}

// ─── Main Drawer ──────────────────────────────────────────────────────────────

const CHANNEL_CONFIG: Record<ShareChannel, { label: string; icon: React.ReactNode }> = {
  sms: { label: "SMS", icon: <MessageSquare className="w-4 h-4" /> },
  whatsapp: { label: "WhatsApp", icon: <MessageCircle className="w-4 h-4" /> },
  email: { label: "Email", icon: <Mail className="w-4 h-4" /> },
  patient_app: { label: "Patient Companion App", icon: <Smartphone className="w-4 h-4" /> },
};

export default function ShareFormDrawer({
  target,
  onClose,
  onSend,
  headerLabel,
  linkLabel,
  customUrl,
  fixedClient,
  paymentAmountConfig,
  paymentContext,
  initialAmountMode,
  onApplyPaymentLink,
  zIndex = 9999,
  initialChannel,
  initialClients,
  hideLinkSection = false,
  initialTemplateId,
  initialSubject,
  initialMessage,
  lockChannel = false,
  initialConnectedAccount,
}: ShareFormDrawerProps) {
  const [channel, setChannel] = useState<ShareChannel>(initialChannel || "sms");
  const [connectedAccount, setConnectedAccount] = useState<string>(initialConnectedAccount || "");
  const [amountMode, setAmountMode] = useState<"balance" | "custom">(initialAmountMode || "balance");
  const [isShareBlockOpen, setIsShareBlockOpen] = useState<boolean>(true);
  const [customInputType, setCustomInputType] = useState<"amount" | "percent">("amount");
  const [customAmountStr, setCustomAmountStr] = useState<string>("");
  // Payment workflow (category) the generated Payment follows; the default one unless changed
  const paymentWorkflows = useMemo(() => (paymentAmountConfig ? getPaymentWorkflows() : []), [paymentAmountConfig, target?.id, target?.name]);
  const [paymentWorkflowId, setPaymentWorkflowId] = useState<string>("");
  const createdPaymentIdRef = useRef<string | null>(null);

  // Parallel recipient arrays: selectedClients and selectedLiterals
  const [selectedClients, setSelectedClients] = useState<ShareClient[]>(() =>
    fixedClient ? [fixedClient] : initialClients || []
  );
  const [selectedLiterals, setSelectedLiterals] = useState<ShareLiteralRecipient[]>([]);

  // Reset state when target changes
  useEffect(() => {
    if (target) {
      setChannel(initialChannel || "sms");
      setConnectedAccount(initialConnectedAccount || "");
      setSelectedClients(fixedClient ? [fixedClient] : initialClients || []);
      setSelectedLiterals([]);
      setAmountMode(initialAmountMode || "balance");
      setPaymentWorkflowId(defaultPaymentWorkflow().id);
      createdPaymentIdRef.current = null;
      setCustomInputType("amount");
      setIsShareBlockOpen(true);
      setCustomAmountStr(
        paymentAmountConfig ? String(Math.round(paymentAmountConfig.balanceDue * 100) / 100) : ""
      );
    }
  }, [target?.id, target?.name, fixedClient?.id, initialChannel, initialConnectedAccount, initialClients?.length, paymentAmountConfig?.balanceDue, initialAmountMode]);

  if (!target) return null;

  const maxAllowed = paymentAmountConfig
    ? Math.max(0, Math.round(paymentAmountConfig.balanceDue * 100) / 100)
    : 0;

  const parsedCustom = parseFloat(customAmountStr);
  const computedCustomAmount =
    isNaN(parsedCustom) || parsedCustom <= 0
      ? 0
      : customInputType === "percent"
      ? Math.round(maxAllowed * (parsedCustom / 100) * 100) / 100
      : Math.round(parsedCustom * 100) / 100;

  const activeRequestedAmount = paymentAmountConfig
    ? amountMode === "balance"
      ? maxAllowed
      : computedCustomAmount
    : undefined;

  const isAmountInvalid = Boolean(
    paymentAmountConfig &&
      amountMode === "custom" &&
      (isNaN(parsedCustom) ||
        parsedCustom <= 0 ||
        (customInputType === "percent"
          ? parsedCustom > 100
          : computedCustomAmount > maxAllowed + 0.001))
  );
  const sym = paymentAmountConfig?.currencySymbol || "₹";

  const baseShareUrl =
    customUrl ||
    (target.kind === "flow"
      ? `https://app.myaifrontdesk.com/flows/flow-${target.id}`
      : `https://app.myaifrontdesk.com/forms/form-${target.id}`);
  const formUrl =
    paymentAmountConfig && activeRequestedAmount && activeRequestedAmount > 0
      ? `${baseShareUrl}?amount=${activeRequestedAmount}`
      : baseShareUrl;

  const channelLabels: Record<ShareChannel, string> = {
    sms: "Send SMS",
    whatsapp: "Send via WhatsApp",
    email: "Send Email",
    patient_app: "Share to Companion App",
  };

  const handleChannelChange = (newChannel: ShareChannel) => {
    setChannel(newChannel);
    setConnectedAccount("");
    setSelectedClients(fixedClient ? [fixedClient] : initialClients || []);
    setSelectedLiterals([]);
  };

  /** A Payment is created the first time its link is generated (copied, saved or sent). */
  const ensurePayment = (): string | null => {
    if (!paymentAmountConfig || !fixedClient) return null;
    if (createdPaymentIdRef.current) return createdPaymentIdRef.current;
    const amt = activeRequestedAmount && activeRequestedAmount > 0 ? activeRequestedAmount : maxAllowed;
    const created = createPaymentFromLink({
      workflowId: paymentWorkflowId || undefined,
      invoiceId: paymentContext?.invoiceId,
      invoiceLabel: paymentContext?.invoiceLabel,
      clientId: fixedClient.id,
      clientName: fixedClient.name,
      amount: amt,
      linkUrl: formUrl,
    });
    createdPaymentIdRef.current = created.id;
    return created.id;
  };

  const handlePrimaryAction = () => {
    if (onApplyPaymentLink) {
      ensurePayment();
      const linkLabelText =
        amountMode === "balance"
          ? `Balance Amount (${sym}${maxAllowed.toFixed(2)})`
          : customInputType === "percent"
          ? `${parsedCustom}% (${sym}${computedCustomAmount.toFixed(2)})`
          : `Custom (${sym}${computedCustomAmount.toFixed(2)})`;
      onApplyPaymentLink({
        url: formUrl,
        label: linkLabelText,
        amount: activeRequestedAmount,
      });
      onClose();
      return;
    }

    const totalSelected = selectedClients.length + selectedLiterals.length;
    if (totalSelected > 0) {
      const payId = ensurePayment();
      if (payId) markPaymentSent(payId, channel);
      onSend?.({
        formId: target.id,
        channel,
        kind: target.kind,
        clients: selectedClients,
        literals: selectedLiterals,
        connectedAccount,
        requestedAmount: activeRequestedAmount,
      });
    }
    if (channel === "patient_app") {
      toast.success(`Form "${target.name}" shared to Patient Companion App!`);
    } else {
      toast.success(`Ready to send via ${CHANNEL_CONFIG[channel].label}`);
    }
    onClose();
  };

  const hasValidAudience = Boolean(fixedClient) || selectedClients.length + selectedLiterals.length > 0;
  const isSendDisabled = !hasValidAudience || isAmountInvalid;

  return (
    <CustomSideDrawer
      isOpen={Boolean(target)}
      onClose={onClose}
      maxWidth="max-w-[520px] w-full"
      zIndex={zIndex}
      title={
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={MUTED_STYLE}>
            {headerLabel || `SHARE ${target.kind === "flow" ? "FLOW" : "FORM"}`}
          </p>
          <h2 className="text-lg font-bold truncate" style={LABEL_STYLE}>
            {target.name}
          </h2>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-surface-subtle transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-muted-alt2)" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={isSendDisabled}
            className="px-5 py-2 bg-scrim text-fg-on-emphasis rounded-lg text-sm font-semibold hover:bg-scrim/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            style={{ fontFamily: "DM Sans, sans-serif" }}
          >
            {onApplyPaymentLink ? "Save Payment Link" : channelLabels[channel]}
          </button>
        </div>
      }
    >
      <div className="space-y-6 py-1">
          {/* 0. Payment Link Amount Picker (when sharing a payment link) */}
          {paymentAmountConfig && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide" style={MUTED_STYLE}>
                  Amount to Request
                </p>
                <span className="text-[11px] font-semibold text-fg-muted tabular-nums">
                  Balance {sym}{maxAllowed.toFixed(2)}
                </span>
              </div>

              <Select
                value={amountMode}
                onValueChange={(val) => {
                  const next = val as "balance" | "custom";
                  setAmountMode(next);
                  if (next === "custom" && !customAmountStr) {
                    setCustomAmountStr(customInputType === "percent" ? "100" : String(maxAllowed));
                  }
                }}
              >
                <SelectTrigger className="w-full h-10 bg-surface border border-border rounded-lg text-sm font-medium text-fg">
                  <SelectValue placeholder="Select amount option" />
                </SelectTrigger>
                <SelectContent className="z-[999999]">
                  <SelectItem value="balance">Balance Amount</SelectItem>
                  <SelectItem value="custom">Custom Amount</SelectItem>
                </SelectContent>
              </Select>

              {amountMode === "custom" && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-36 shrink-0">
                      <Select
                        value={customInputType}
                        onValueChange={(val) => {
                          const nextType = val as "amount" | "percent";
                          setCustomInputType(nextType);
                          if (nextType === "percent") {
                            setCustomAmountStr(
                              maxAllowed > 0 && !isNaN(parsedCustom) && parsedCustom > 0
                                ? String(Math.min(100, Math.round((parsedCustom / maxAllowed) * 10000) / 100))
                                : "100"
                            );
                          } else {
                            setCustomAmountStr(
                              !isNaN(parsedCustom) && parsedCustom > 0
                                ? String(Math.min(maxAllowed, Math.round(maxAllowed * (parsedCustom / 100) * 100) / 100))
                                : String(maxAllowed)
                            );
                          }
                        }}
                      >
                        <SelectTrigger className="w-full h-9 bg-surface border border-border rounded-lg text-xs font-semibold text-fg">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[999999]">
                          <SelectItem value="amount">Amount ({sym})</SelectItem>
                          <SelectItem value="percent">Percent (%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="relative flex-1 flex items-center">
                      <span className="absolute left-3 text-xs font-semibold text-fg-muted">
                        {customInputType === "percent" ? "%" : sym}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={customInputType === "percent" ? 100 : maxAllowed}
                        value={customAmountStr}
                        onChange={(e) => setCustomAmountStr(e.target.value)}
                        placeholder={
                          customInputType === "percent"
                            ? "Enter % (max 100)"
                            : `Enter amount (max ${maxAllowed.toFixed(2)})`
                        }
                        className="w-full h-9 pl-7 pr-3 rounded-lg border border-border bg-surface text-xs font-semibold text-fg focus:outline-none focus:border-primary-500 tabular-nums"
                      />
                    </div>
                  </div>
                  {customInputType === "percent" && !isAmountInvalid && computedCustomAmount > 0 && (
                    <p className="text-[11px] text-fg-muted font-medium tabular-nums">
                      Requests {sym}{computedCustomAmount.toFixed(2)} ({parsedCustom}% of {sym}{maxAllowed.toFixed(2)})
                    </p>
                  )}
                  {isAmountInvalid && (
                    <p className="text-[11px] text-danger-fg-600 font-medium">
                      {customInputType === "percent"
                        ? "Percentage must be greater than 0% and cannot exceed 100%."
                        : `Amount must be greater than ${sym}0 and cannot exceed ${sym}${maxAllowed.toFixed(2)}.`}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Payment category: the workflow this Payment follows (default workflow unless changed) */}
          {paymentAmountConfig && paymentWorkflows.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide" style={MUTED_STYLE}>
                Payment Category
              </p>
              <Select value={paymentWorkflowId} onValueChange={setPaymentWorkflowId} disabled={Boolean(createdPaymentIdRef.current)}>
                <SelectTrigger className="w-full h-10 bg-surface border border-border rounded-lg text-sm font-medium text-fg">
                  <SelectValue placeholder="Select workflow" />
                </SelectTrigger>
                <SelectContent className="z-[999999]">
                  {paymentWorkflows.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}{w.id === defaultPaymentWorkflow(paymentWorkflows).id ? " (default)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-fg-muted">The payment starts in the first stage of this workflow. You can change it later in the payment.</p>
            </div>
          )}

          {/* 1. Copy Link block */}
          {!hideLinkSection && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide" style={MUTED_STYLE}>
              {linkLabel || (target.kind === "flow" ? "FLOW LINK" : "FORM LINK")}
            </p>
            <div className="flex items-center gap-3 px-3 py-2.5 bg-surface border border-border rounded-lg">
              <Link2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span className="text-xs font-mono truncate flex-1" style={{ color: "var(--fg-muted-alt2)" }}>
                {formUrl}
              </span>
              <button
                type="button"
                onClick={() => { ensurePayment(); navigator.clipboard.writeText(formUrl); toast.success("Link copied to clipboard"); }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary-50 rounded-lg border border-border shrink-0 transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
            </div>

            {target.kind === "form" && target.status === "draft" && (
              <div className="flex items-start gap-2 px-3 py-2 bg-warning-50 border border-warning-200 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-warning-fg-600 shrink-0 mt-0.5" />
                <p className="text-xs" style={{ fontFamily: "Outfit, sans-serif", color: "var(--warning-fg-800-alt)" }}>
                  This form is a draft — the link won't be publicly live until it's published.
                </p>
              </div>
            )}
          </div>
          )}

          {/* Share Link Block (hidden when opened from Send Invoice since Send Invoice already handles sharing) */}
          {!onApplyPaymentLink && (
            <div className="rounded-xl border border-border bg-surface-subtle/40 overflow-hidden">
            <button
              type="button"
              onClick={hideLinkSection || lockChannel ? undefined : () => setIsShareBlockOpen((v) => !v)}
              disabled={hideLinkSection || lockChannel}
              className={`w-full px-4 py-3 flex items-center justify-between gap-2 bg-surface-subtle/80 border-b border-border/70 text-left ${
                hideLinkSection || lockChannel ? "cursor-default" : "cursor-pointer"
              }`}
            >
              <div className="flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 text-fg-muted" />
                <span className="text-xs font-bold uppercase tracking-wide" style={MUTED_STYLE}>
                  {hideLinkSection ? "Share Details" : "Share Link"}
                </span>
              </div>
              {!(hideLinkSection || lockChannel) && (
                <ChevronDown
                  className={`w-4 h-4 text-fg-muted transition-transform ${
                    isShareBlockOpen ? "rotate-180" : ""
                  }`}
                />
              )}
            </button>

            {(hideLinkSection || lockChannel || isShareBlockOpen) && (
              <div className="p-4 space-y-5 bg-surface">
                {/* 2. Channel Dropdown */}
                <div className="space-y-2">
                  <label className="block text-sm font-semibold" style={LABEL_STYLE}>
                    Channel
                  </label>
                  <Select
                    value={channel}
                    disabled={lockChannel}
                    onValueChange={(v) => handleChannelChange(v as ShareChannel)}
                  >
                    <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                      <SelectValue placeholder="Select channel" />
                    </SelectTrigger>
                    <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg">
                      <SelectItem value="sms" className="text-xs rounded-lg cursor-pointer">SMS</SelectItem>
                      <SelectItem value="whatsapp" className="text-xs rounded-lg cursor-pointer">WhatsApp</SelectItem>
                      <SelectItem value="email" className="text-xs rounded-lg cursor-pointer">Email</SelectItem>
                      <SelectItem value="patient_app" className="text-xs rounded-lg cursor-pointer">Patient Companion App</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* 3. Connected Account / Delivery Channel */}
                {channel === "patient_app" ? (
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold" style={LABEL_STYLE}>
                      Delivery Destination
                    </label>
                    <div className="flex items-center gap-2.5 px-3 py-2.5 bg-surface-subtle border border-line rounded-lg text-xs text-fg-secondary">
                      <Smartphone className="w-4 h-4 text-primary-fg-600 shrink-0" />
                      <span style={{ fontFamily: "Outfit, sans-serif" }}>
                        Direct Sync to Patient Companion App / Portal
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold" style={LABEL_STYLE}>
                      Connected Account
                    </label>
                    <Select
                      value={connectedAccount || undefined}
                      onValueChange={setConnectedAccount}
                    >
                      <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                        <SelectValue placeholder={`Select ${CHANNEL_CONFIG[channel].label} account...`} />
                      </SelectTrigger>
                      <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                        {(() => {
                          const base = CONNECTED_ACCOUNTS[channel] || [];
                          const list =
                            initialConnectedAccount && !base.some((a) => a.value === initialConnectedAccount)
                              ? [{ value: initialConnectedAccount, label: initialConnectedAccount }, ...base]
                              : base;
                          return list.map((acc) => (
                            <SelectItem key={acc.value} value={acc.value} className="text-xs rounded-lg cursor-pointer">
                              {acc.label}
                            </SelectItem>
                          ));
                        })()}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* 4. Combined Recipients Section (Fixed single client OR picker) */}
                <div className="space-y-2">
                  <label className="block text-sm font-semibold" style={LABEL_STYLE}>
                    {fixedClient ? "Recipient" : "Recipients"}
                  </label>
                  {fixedClient ? (
                    <div className="flex items-center justify-between px-3 py-2.5 bg-surface-subtle border border-border rounded-lg">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-fg truncate">{fixedClient.name}</p>
                        <p className="text-xs text-fg-muted truncate">
                          {channel === "email"
                            ? fixedClient.email || "No email on file"
                            : fixedClient.phone || fixedClient.email || "No contact info"}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-surface border border-line text-fg-muted shrink-0">
                        Fixed
                      </span>
                    </div>
                  ) : (
                    <ShareRecipientPicker
                      channel={channel}
                      selectedClients={selectedClients}
                      onClientsChange={setSelectedClients}
                      selectedLiterals={selectedLiterals}
                      onLiteralsChange={setSelectedLiterals}
                    />
                  )}
                </div>

                {/* 5. Channel-specific message body panel */}
                {channel === "sms" && <SmsPanel formUrl={formUrl} initialMessage={initialMessage} hideLinkSection={hideLinkSection} initialTemplateId={initialTemplateId} />}
                {channel === "email" && (
                  <EmailPanel
                    formName={target.name}
                    formUrl={formUrl}
                    initialSubject={initialSubject}
                    initialMessage={initialMessage}
                    hideLinkSection={hideLinkSection}
                    initialTemplateId={initialTemplateId}
                  />
                )}
                {channel === "whatsapp" && <WhatsAppPanel onCloseDrawer={onClose} initialTemplateId={initialTemplateId} />}
                {channel === "patient_app" && <PatientAppPanel formName={target.name} />}
              </div>
            )}
          </div>
          )}
      </div>
    </CustomSideDrawer>
  );
}
