import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Download, ExternalLink, FileText, Printer } from "lucide-react";
import type { ClientInvoice } from "../../types/invoiceTypes";
import { DOCUMENT_TEMPLATES_EVENT, getStoredDocumentTemplates, type DocumentTemplate } from "../../../lib/documentTemplatesStore";
import { buildInvoiceHtml, buildInvoicePdf, invoiceTitle } from "../../../lib/invoicePreview";
import { resolvePlaceholderValue } from "../profile/GenerateDocumentDrawer";
import GenerateDocumentDrawer from "../profile/GenerateDocumentDrawer";
import { saveClientDocument } from "../../../lib/clientDocumentsStore";

const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer";
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));

/** The invoice as a document, drawn from the invoice itself, so it changes when items or billing change. */
export default function InvoicePreviewPanel({ invoice }: { invoice: ClientInvoice }) {
  const [templates, setTemplates] = useState<DocumentTemplate[]>(() => getStoredDocumentTemplates());
  const [tplId, setTplId] = useState("");
  const [gen, setGen] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const h = () => setTemplates(getStoredDocumentTemplates());
    window.addEventListener(DOCUMENT_TEMPLATES_EVENT, h);
    return () => window.removeEventListener(DOCUMENT_TEMPLATES_EVENT, h);
  }, []);

  const invoiceTemplates = useMemo(() => templates.filter((t) => t.entities?.includes("invoice")), [templates]);
  const tpl = invoiceTemplates.find((t) => t.id === tplId) || null;
  const client = useMemo(() => ({ id: invoice.clientId, name: invoice.clientName || "Client", email: invoice.clientEmail || "", phone: invoice.clientPhone || "" }), [invoice.clientId, invoice.clientName, invoice.clientEmail, invoice.clientPhone]);

  const html = useMemo(() => {
    if (!tpl) return buildInvoiceHtml(invoice);
    const text = tpl.templateText.replace(/\{\{\s*([^{}]+?)\s*\}\}|\{\s*([a-zA-Z0-9_\- ]+?)\s*\}|«\s*([^»]+?)\s*»/g, (_m, a, b, c) => resolvePlaceholderValue((a || b || c).trim(), client, {}, tpl, invoice));
    return `<!doctype html><html><body style="font-family:Outfit,Arial,sans-serif;font-size:12px;padding:28px;white-space:pre-wrap;color:#0f172a">${esc(text)}</body></html>`;
  }, [invoice, tpl, client]);

  const print = () => { const w = frame.current?.contentWindow; if (w) { w.focus(); w.print(); } };
  const open = () => {
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = buildInvoicePdf(invoice).output("datauristring");
    a.download = `${invoiceTitle(invoice).replace(/[^\w.-]+/g, "_")}.pdf`;
    a.click();
  };

  return (
    <aside className="flex w-full flex-col rounded-xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-6 lg:w-[430px] lg:shrink-0" data-testid="invoice-preview-panel">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
        <select value={tplId} onChange={(e) => setTplId(e.target.value)} aria-label="Templates" data-testid="preview-templates"
          className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-800 outline-none">
          <option value="">Templates: Standard invoice</option>
          {invoiceTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button type="button" className={btn} onClick={() => setGen(true)} data-testid="preview-generate"><FileText className="h-3.5 w-3.5" />Generate from template</button>
        <div className="ml-auto flex gap-1.5">
          <button type="button" className={btn} onClick={print} data-testid="preview-print"><Printer className="h-3.5 w-3.5" />Print</button>
          <button type="button" className={btn} onClick={open} data-testid="preview-open"><ExternalLink className="h-3.5 w-3.5" />Open</button>
          <button type="button" className={btn} onClick={download} data-testid="preview-download"><Download className="h-3.5 w-3.5" />Download</button>
        </div>
      </div>
      <iframe ref={frame} title="Invoice preview" srcDoc={html} data-testid="invoice-preview-frame" className="h-[min(640px,calc(100vh-300px))] w-full rounded-b-xl border-0 bg-white" />
      {gen && (
        <GenerateDocumentDrawer
          isOpen={gen}
          onClose={() => setGen(false)}
          client={client}
          initialTemplate={tpl}
          entityType="invoice"
          entityId={invoice.id}
          invoiceData={invoice}
          onDocumentGenerated={(doc) => { saveClientDocument({ ...doc, showToPatient: doc.showToPatient ?? true } as any); toast.success("Document generated"); }}
        />
      )}
    </aside>
  );
}
