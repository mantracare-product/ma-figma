import React, { useEffect, useState } from "react";
import {
  FileText,
  FileCode,
  Link2,
  Copy,
  Pencil,
  Trash2,
  Share2,
  ChevronDown,
  Send,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import ShareFormDrawer from "../webform/ShareFormDrawer";
import type { ShareChannel, SharePaymentAmountConfig } from "../webform/shareTypes";
import { getDefaultDocumentTemplate } from "../../../lib/documentTemplatesStore";
import { fmtMoney } from "../../../lib/regionMoney";

export interface SendInvoicePaymentLink {
  id: string;
  label: string;
  url: string;
  amount?: number;
}

export interface SendInvoiceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: any | null;
  balanceDue: number;
  paymentAmountConfig?: SharePaymentAmountConfig;
  onSendInvoice: (payload: {
    channel: "email" | "sms" | "whatsapp";
    format: "pdf" | "word";
    paymentLinks: SendInvoicePaymentLink[];
  }) => void;
}

const CONNECTED_ACCOUNTS: Record<ShareChannel, Array<{ value: string; label: string }>> = {
  email: [
    { value: "billing@mantracare.com", label: "billing@mantracare.com" },
    { value: "support@mantracare.com", label: "support@mantracare.com" },
  ],
  sms: [
    { value: "+15551234567", label: "+1 (555) 123-4567" },
    { value: "+15559876543", label: "+1 (555) 987-6543" },
  ],
  whatsapp: [
    { value: "+15551234567", label: "+1 (555) 123-4567 (WhatsApp Business)" },
    { value: "+15550001122", label: "+1 (555) 000-1122" },
  ],
  patient_app: [],
};

export default function SendInvoiceDrawer({
  isOpen,
  onClose,
  invoice,
  balanceDue,
  paymentAmountConfig,
  onSendInvoice,
}: SendInvoiceDrawerProps) {
  const [docFormat, setDocFormat] = useState<"pdf" | "word">("pdf");
  const [paymentLinks, setPaymentLinks] = useState<SendInvoicePaymentLink[]>([]);
  const [channel, setChannel] = useState<ShareChannel>("email");
  const [connectedAccount, setConnectedAccount] = useState<string>("billing@mantracare.com");
  const [message, setMessage] = useState<string>("");
  const [isShareBlockOpen, setIsShareBlockOpen] = useState<boolean>(true);

  // Nested Generate Payment Link drawer state
  const [linkDrawerState, setLinkDrawerState] = useState<{
    open: boolean;
    editingId: string | null;
    initialMode: "balance" | "custom";
  }>({ open: false, editingId: null, initialMode: "custom" });

  const roundedBalance = Math.max(0, Math.round(balanceDue * 100) / 100);
  const invNumber = invoice?.invoiceNumber || invoice?.id || "INV";
  const defaultTemplateName =
    getDefaultDocumentTemplate("invoice")?.name || "Tax Invoice & Billing Statement";

  useEffect(() => {
    if (!isOpen || !invoice) return;
    const baseUrl = `https://pay.mantra-assist.mock/${invoice.id}`;
    const defaultUrl =
      roundedBalance > 0 ? `${baseUrl}?amount=${roundedBalance}` : baseUrl;
    const initialLink: SendInvoicePaymentLink = {
      id: "default-full",
      label:
        roundedBalance > 0
          ? `Full Invoice (${fmtMoney(roundedBalance)})`
          : "Full Invoice",
      url: defaultUrl,
      amount: roundedBalance > 0 ? roundedBalance : undefined,
    };
    setDocFormat("pdf");
    setPaymentLinks([initialLink]);
    setChannel("email");
    setConnectedAccount(CONNECTED_ACCOUNTS.email[0]?.value || "");
    setIsShareBlockOpen(true);
    setMessage(
      `Hi ${invoice.clientName || "there"},\n\nPlease find attached your invoice ${invNumber} (${fmtMoney(roundedBalance)} due).\n\nPay online:\n${initialLink.label}: ${initialLink.url}`
    );
  }, [isOpen, invoice?.id, roundedBalance]);

  // Keep message payment links synced when user adds/edits/removes links
  const syncLinksIntoMessage = (links: SendInvoicePaymentLink[]) => {
    const linksText = links.map((l) => `${l.label}: ${l.url}`).join("\n");
    setMessage(
      `Hi ${invoice?.clientName || "there"},\n\nPlease find attached your invoice ${invNumber} (${fmtMoney(roundedBalance)} due).${
        links.length > 0 ? `\n\nPay online:\n${linksText}` : ""
      }`
    );
  };

  if (!invoice) return null;

  const handleLinkOptionPick = (opt: string) => {
    setLinkOptionSelectKey((k) => k + 1);
    const mode: "none" | "installments" | "custom" =
      opt === "installments" ? "installments" : opt === "none" ? "none" : "custom";
    setLinkDrawerState({
      open: true,
      editingId: null,
      initialMode: mode,
    });
  };

  const handleApplyLink = (link: { url: string; label: string; amount?: number }) => {
    let nextLinks: SendInvoicePaymentLink[];
    if (linkDrawerState.editingId) {
      nextLinks = paymentLinks.map((l) =>
        l.id === linkDrawerState.editingId
          ? { ...l, label: link.label, url: link.url, amount: link.amount }
          : l
      );
    } else {
      nextLinks = [
        ...paymentLinks,
        {
          id: `link-${Date.now()}`,
          label: link.label,
          url: link.url,
          amount: link.amount,
        },
      ];
    }
    setPaymentLinks(nextLinks);
    syncLinksIntoMessage(nextLinks);
    toast.success(
      linkDrawerState.editingId ? "Payment link updated" : "Payment link added to invoice"
    );
  };

  const handleSend = () => {
    const mappedChannel: "email" | "sms" | "whatsapp" =
      channel === "whatsapp" ? "whatsapp" : channel === "sms" ? "sms" : "email";
    onSendInvoice({
      channel: mappedChannel,
      format: docFormat,
      paymentLinks,
    });
    toast.success(
      `Invoice ${invNumber} (${docFormat.toUpperCase()}) sent to ${invoice.clientName || "Client"}`
    );
    onClose();
  };

  return (
    <>
      <CustomSideDrawer
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="max-w-[560px] w-full"
        title={
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-fg-muted">
              SEND INVOICE
            </p>
            <h3
              className="text-[17px] font-bold text-fg mt-0.5"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {invNumber} · {fmtMoney(roundedBalance)} due
            </h3>
          </div>
        }
        footer={
          <div className="flex w-full items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-line text-sm font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSend}
              className="h-10 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send Invoice
            </button>
          </div>
        }
      >
        <div className="space-y-5 py-1">
          {/* 1. Attached Invoice Document (PDF or Word, no links) */}
          <div className="rounded-xl border border-line bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                Attached Invoice Document
              </p>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Attached
              </span>
            </div>

            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-subtle border border-line-subtle">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  docFormat === "pdf"
                    ? "bg-rose-50 text-rose-600"
                    : "bg-primary-50 text-primary-fg-600"
                }`}
              >
                {docFormat === "pdf" ? (
                  <FileText className="w-4 h-4" />
                ) : (
                  <FileCode className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-fg truncate">
                  {invNumber}_{defaultTemplateName.replace(/\s+/g, "_")}.
                  {docFormat === "pdf" ? "pdf" : "docx"}
                </p>
                <p className="text-[11px] text-fg-muted">
                  Generated from default template
                </p>
              </div>
              <div className="w-32 shrink-0">
                <Select
                  value={docFormat}
                  onValueChange={(v) => setDocFormat(v as "pdf" | "word")}
                >
                  <SelectTrigger className="w-full h-8 px-2.5 rounded-lg border-line bg-surface text-xs font-semibold text-fg shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[999999]">
                    <SelectItem value="pdf" className="text-xs">
                      PDF (.pdf)
                    </SelectItem>
                    <SelectItem value="word" className="text-xs">
                      Word (.docx)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* 2. Payment Links (Default full invoice + bottom-right "+ Add Payment Link" text button) */}
          <div className="rounded-xl border border-line bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                Payment Links ({paymentLinks.length})
              </p>
            </div>

            <div className="space-y-2">
              {paymentLinks.map((lnk) => (
                <div
                  key={lnk.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-line-subtle bg-surface-subtle/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-fg truncate">
                      {lnk.label}
                    </p>
                    <p className="text-[11px] font-mono text-fg-muted truncate flex items-center gap-1 mt-0.5">
                      <Link2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">{lnk.url}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Copy link"
                      onClick={() => {
                        navigator.clipboard.writeText(lnk.url);
                        toast.success("Payment link copied");
                      }}
                      className="p-1.5 rounded-lg hover:bg-surface text-fg-muted hover:text-fg transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Edit payment link"
                      onClick={() =>
                        setLinkDrawerState({
                          open: true,
                          editingId: lnk.id,
                          initialMode: lnk.id === "default-full" ? "balance" : "custom",
                        })
                      }
                      className="p-1.5 rounded-lg hover:bg-surface text-fg-muted hover:text-primary-fg-600 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {paymentLinks.length > 1 && (
                      <button
                        type="button"
                        title="Remove payment link"
                        onClick={() => {
                          const next = paymentLinks.filter((x) => x.id !== lnk.id);
                          setPaymentLinks(next);
                          syncLinksIntoMessage(next);
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-fg-muted hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() =>
                  setLinkDrawerState({
                    open: true,
                    editingId: null,
                    initialMode: "custom",
                  })
                }
                className="text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:underline cursor-pointer"
              >
                + Add Payment Link
              </button>
            </div>
          </div>

          {/* 3. Share Link Block (Channel, Connected Account, Recipient, Message) */}
          <div className="rounded-xl border border-line bg-surface-subtle/40 overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => setIsShareBlockOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-surface-subtle/80 border-b border-line-subtle text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 text-fg-muted" />
                <span className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                  Share Link
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-fg-muted transition-transform ${
                  isShareBlockOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isShareBlockOpen && (
              <div className="p-4 space-y-4 bg-surface">
                <div>
                  <label className="block text-xs font-semibold text-fg mb-1.5">
                    Channel
                  </label>
                  <Select
                    value={channel}
                    onValueChange={(v) => {
                      const next = v as ShareChannel;
                      setChannel(next);
                      setConnectedAccount(CONNECTED_ACCOUNTS[next][0]?.value || "");
                    }}
                  >
                    <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[999999]">
                      <SelectItem value="email" className="text-xs">
                        Email
                      </SelectItem>
                      <SelectItem value="sms" className="text-xs">
                        SMS
                      </SelectItem>
                      <SelectItem value="whatsapp" className="text-xs">
                        WhatsApp
                      </SelectItem>
                      <SelectItem value="patient_app" className="text-xs">
                        Patient Companion App
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {channel === "patient_app" ? (
                  <div className="flex items-center gap-2.5 px-3 py-2.5 bg-surface-subtle border border-line rounded-xl text-xs text-fg-secondary">
                    <Smartphone className="w-4 h-4 text-primary-fg-600 shrink-0" />
                    <span>Direct Sync to Patient Companion App / Portal</span>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-fg mb-1.5">
                      Connected Account
                    </label>
                    <Select
                      value={connectedAccount}
                      onValueChange={setConnectedAccount}
                    >
                      <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                        <SelectValue placeholder="Select account..." />
                      </SelectTrigger>
                      <SelectContent className="z-[999999]">
                        {CONNECTED_ACCOUNTS[channel].map((acc) => (
                          <SelectItem
                            key={acc.value}
                            value={acc.value}
                            className="text-xs"
                          >
                            {acc.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-fg mb-1.5">
                    Recipient
                  </label>
                  <div className="flex items-center justify-between px-3 py-2.5 bg-surface-subtle border border-line rounded-xl">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-fg truncate">
                        {invoice.clientName || "Client"}
                      </p>
                      <p className="text-[11px] text-fg-muted truncate">
                        {channel === "email"
                          ? invoice.clientEmail || "No email on file"
                          : invoice.clientPhone ||
                            invoice.clientEmail ||
                            "No contact info"}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-surface border border-line text-fg-muted shrink-0">
                      Fixed
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-fg mb-1.5">
                    Message
                  </label>
                  <textarea
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-line bg-surface resize-none focus:outline-none focus:border-primary-500 text-fg"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </CustomSideDrawer>

      {/* Nested Generate Payment Link Drawer (with Share Link block) */}
      <ShareFormDrawer
        target={
          linkDrawerState.open
            ? {
                id: 0,
                name: `${invNumber} · ${fmtMoney(roundedBalance)} due`,
                kind: "form",
                status: "live",
              }
            : null
        }
        headerLabel="GENERATE PAYMENT LINK"
        linkLabel="PAYMENT LINK"
        paymentContext={{ invoiceId: invoice.id, invoiceLabel: invoice.invoiceNumber || invoice.id }}
        customUrl={`https://pay.mantra-assist.mock/${invoice.id}`}
        fixedClient={{
          id: invoice.clientId || invoice.id,
          name: invoice.clientName || "Client",
          email: invoice.clientEmail || "",
          phone: invoice.clientPhone || "",
        }}
        paymentAmountConfig={paymentAmountConfig}
        initialAmountMode={linkDrawerState.initialMode}
        onApplyPaymentLink={handleApplyLink}
        zIndex={10050}
        onClose={() =>
          setLinkDrawerState((prev) => ({ ...prev, open: false, editingId: null }))
        }
      />
    </>
  );
}
