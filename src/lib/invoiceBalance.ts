import type { ClientInvoice, InvoiceLineItem, Payment } from "../app/types/invoiceTypes";

const round = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export interface InvoiceCategoryBreakdown {
  total: number;
  patientAmount: number;
  patientPaid: number;
  patientBalance: number;
  insuranceAmount: number;
  insurancePaid: number;
  insuranceBalance: number;
  writeOff: number;
  totalPaid: number;
  totalBalance: number;
}

export function getInvoiceCategoryBreakdown(
  inv: ClientInvoice,
  payments: Payment[] = []
): InvoiceCategoryBreakdown {
  const isRefundInv = inv.invoiceCategory === "refund" || round(inv.total) < 0;
  const absTotal = Math.abs(round(inv.total));
  const total = isRefundInv ? -absTotal : absTotal;
  const absInsAmt = Math.max(0, Math.min(absTotal, Math.abs(round(inv.insuranceExpected || 0))));
  const absPatAmt = Math.max(0, round(absTotal - absInsAmt));

  let patientPaid = 0;
  let insurancePaid = 0;
  let writeOff = 0;
  let matchedCount = 0;

  payments.forEach((p: any) => {
    let amt = 0;
    const allocList = Array.isArray(p.allocations) ? p.allocations : [];
    const refList = Array.isArray(p.refundAllocations) ? p.refundAllocations : [];
    const combined = [...allocList, ...refList];
    if (combined.length > 0) {
      const alloc = combined.find((a: any) => a.invoiceId === inv.id);
      if (!alloc) return;
      amt = Math.abs(Number(alloc.amount) || 0);
    } else if (p.invoiceId === inv.id) {
      amt = Math.abs(Number(p.amount) || 0);
    } else {
      return;
    }
    if (amt <= 0) return;
    matchedCount += 1;

    const pt = String(p.paymentType || "").toLowerCase().replace(/[\s_-]+/g, "");
    if (pt === "writeoff") {
      writeOff += amt;
    } else if (pt === "insurance" || Boolean(p.insurerName || p.insurancePayer)) {
      insurancePaid += amt;
    } else {
      patientPaid += amt;
    }
  });

  const itemizedSum = round(patientPaid + insurancePaid + writeOff);
  const fallbackTotalPaid = Math.max(Math.abs(round(inv.amountPaid)), itemizedSum);
  if (matchedCount === 0 && fallbackTotalPaid > 0) {
    patientPaid = Math.min(absPatAmt, fallbackTotalPaid);
    const rem = round(fallbackTotalPaid - patientPaid);
    if (rem > 0) insurancePaid = Math.min(absInsAmt, rem);
  }

  patientPaid = round(patientPaid);
  insurancePaid = round(insurancePaid);
  writeOff = round(writeOff);

  const isClosed = inv.status === "paid" || inv.status === "void";
  const absPatBal = isClosed ? 0 : Math.max(0, round(absPatAmt - patientPaid));
  const absInsBal = isClosed ? 0 : Math.max(0, round(absInsAmt - insurancePaid));
  const totalPaid = round(patientPaid + insurancePaid + writeOff);
  const absTotalBal = isClosed ? 0 : Math.max(0, round(absTotal - totalPaid));

  return {
    total,
    patientAmount: isRefundInv ? -absPatAmt : absPatAmt,
    patientPaid,
    patientBalance: isRefundInv ? (absPatBal > 0 ? -absPatBal : 0) : absPatBal,
    insuranceAmount: isRefundInv ? (absInsAmt > 0 ? -absInsAmt : 0) : absInsAmt,
    insurancePaid,
    insuranceBalance: isRefundInv ? (absInsBal > 0 ? -absInsBal : 0) : absInsBal,
    writeOff,
    totalPaid,
    totalBalance: isRefundInv ? (absTotalBal > 0 ? -absTotalBal : 0) : absTotalBal,
  };
}

export interface SampleInvoiceClaim {
  id: string;
  claimNumber: string;
  payerName: string;
  summary: string;
  insuranceCover: number;
  items: InvoiceLineItem[];
}

export const SAMPLE_INVOICE_CLAIMS: SampleInvoiceClaim[] = [
  {
    id: "SAMPLE-CLM-2041",
    claimNumber: "CLM-2041",
    payerName: "Star Health Insurance",
    summary: "Comprehensive Eye Exam & Refraction",
    insuranceCover: 120,
    items: [
      {
        id: "sc-2041-1",
        source: "service",
        serviceId: "srv-eye-exam",
        code: "92004",
        description: "Comprehensive Ophthalmic Exam",
        quantity: 1,
        unitPrice: 120,
        discountAmount: 0,
        taxPercent: 0,
      },
      {
        id: "sc-2041-2",
        source: "service",
        serviceId: "srv-refraction",
        code: "92015",
        description: "Refraction Assessment",
        quantity: 1,
        unitPrice: 30,
        discountAmount: 0,
        taxPercent: 0,
      },
    ],
  },
  {
    id: "SAMPLE-CLM-2042",
    claimNumber: "CLM-2042",
    payerName: "HDFC Ergo Health",
    summary: "Retinal Scan (OCT) & Consultation",
    insuranceCover: 180,
    items: [
      {
        id: "sc-2042-1",
        source: "service",
        serviceId: "srv-oct",
        code: "92134",
        description: "Retinal OCT Imaging",
        quantity: 1,
        unitPrice: 150,
        discountAmount: 0,
        taxPercent: 0,
      },
      {
        id: "sc-2042-2",
        source: "service",
        serviceId: "srv-followup",
        code: "99213",
        description: "Specialist Follow-up Consultation",
        quantity: 1,
        unitPrice: 70,
        discountAmount: 0,
        taxPercent: 0,
      },
    ],
  },
  {
    id: "SAMPLE-CLM-2043",
    claimNumber: "CLM-2043",
    payerName: "ICICI Lombard",
    summary: "Cataract Pre-Op Diagnostic Panel",
    insuranceCover: 350,
    items: [
      {
        id: "sc-2043-1",
        source: "service",
        serviceId: "srv-biometry",
        code: "92136",
        description: "Optical Biometry & IOL Calculation",
        quantity: 1,
        unitPrice: 250,
        discountAmount: 0,
        taxPercent: 0,
      },
      {
        id: "sc-2043-2",
        source: "service",
        serviceId: "srv-topography",
        code: "92025",
        description: "Corneal Topography",
        quantity: 1,
        unitPrice: 200,
        discountAmount: 0,
        taxPercent: 0,
      },
    ],
  },
];
