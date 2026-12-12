import { jsPDF } from "jspdf";
import type { Claim } from "./claimsStore";
import { getClinicSettings } from "./clinicSettings";
import { getPolicy, getPoliciesForClient } from "./clientInsuranceStore";

/**
 * "Preauth request (Part C)": a SAMPLE of the IRDAI standard cashless request form, filled from the claim.
 * Laid out from the form's sections (patient, insurance, treating doctor, illness, admission, estimate,
 * declarations) and the fields in spec 5.4. It is not the insurer's own stamped form. Never changes the claim.
 */
const INK: [number, number, number] = [15, 23, 42];
const GREY: [number, number, number] = [100, 116, 139];
const BLUE: [number, number, number] = [20, 86, 240];
const rs = (n?: number) => (n === undefined || n === null ? "" : "Rs " + Number(n).toLocaleString("en-IN"));
const dt = (s?: string) => {
  if (!s) return "";
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

const policyOf = (c: Claim) => getPolicy(c.insuranceId) || getPoliciesForClient(c.clientId || c.patientId)[0];
const estimateTotal = (c: Claim) => {
  const e = c.preauthDetails?.estimate;
  // Same total as the Preauth details card: room per day x expected days, plus the other lines
  const sum = e ? (e.roomPerDay || 0) * (c.preauthDetails?.expectedDays || 0) + (e.investigations || 0) + (e.icu || 0) + (e.ot || 0) + (e.professionalFees || 0) + (e.medicines || 0) + (e.other || 0) + (e.package || 0) : 0;
  return sum || c.totalCharge || 0;
};

/** Fields that stay blank on the form, listed as a warning before generating. */
export function partCMissing(c: Claim): string[] {
  const d = c.preauthDetails || {};
  const clinic = getClinicSettings();
  const need: [string, unknown][] = [
    ["Patient name", c.patientName], ["Date of birth", c.patientDob], ["Gender", c.patientGender], ["Contact number", c.patientPhone],
    ["Insurer", c.payer?.name], ["Policy / card number", c.insuredId || policyOf(c)?.policyNo],
    ["Diagnosis", c.diagnosisCodes?.length], ["Treating doctor", c.renderingProviderName],
    ["Doctor registration no.", d.doctorRegistrationNo], ["Presenting complaints", d.complaintAndFindings],
    ["Planned procedure", d.surgeryName || c.packageName], ["Date of admission", c.admissionDate || c.serviceDate],
    ["Room type", d.roomType], ["Expected days in hospital", d.expectedDays], ["Cost estimate", estimateTotal(c)],
    ["Hospital ROHINI ID", clinic.rohiniId],
  ];
  return need.filter(([, v]) => !v).map(([l]) => l);
}

export function buildPartCPdf(c: Claim): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const clinic = getClinicSettings();
  const pol = policyOf(c);
  const d = c.preauthDetails || {};
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 36;
  const inner = W - M * 2;
  let y = M;

  const ensure = (h: number) => { if (y + h > H - 90) { doc.addPage(); y = M; } };
  const heading = (t: string) => {
    ensure(34); y += 8;
    doc.setFillColor(...BLUE).rect(M, y, inner, 15, "F");
    doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(255, 255, 255).text(t.toUpperCase(), M + 6, y + 10.5);
    y += 15;
  };
  const cells = (items: [string, string][], per = 2) => {
    const w = inner / per;
    for (let i = 0; i < items.length; i += per) {
      ensure(30);
      items.slice(i, i + per).forEach(([label, value], k) => {
        const x = M + k * w;
        doc.setDrawColor(203, 213, 225).setLineWidth(0.5).rect(x, y, w, 28);
        doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...GREY).text(label, x + 4, y + 8, { maxWidth: w - 8 });
        doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...INK).text(doc.splitTextToSize(value || " ", w - 8).slice(0, 2), x + 4, y + 20);
      });
      y += 28;
    }
  };

  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...INK).text("REQUEST FOR CASHLESS HOSPITALISATION", M, y + 8);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...GREY).text("Part C: pre-authorisation request (sample layout based on the IRDAI standard form)", M, y + 20);
  doc.text(`Claim ${c.claimNumber}   Date ${dt(new Date().toISOString())}`, W - M, y + 8, { align: "right" });
  y += 28;

  heading("Hospital");
  cells([["Hospital name", clinic.hospitalName], ["ROHINI ID", clinic.rohiniId], ["Address", clinic.address], ["Hospital email", clinic.email]]);

  heading("Patient and insurance");
  cells([
    ["Patient name", c.patientName], ["Gender / date of birth", `${c.patientGender || ""}   ${dt(c.patientDob)}`],
    ["Contact number", c.patientPhone || ""], ["Attendant contact", d.attendantPhone || ""],
    ["Email", c.patientEmail || ""], ["Occupation", d.occupation || ""],
    ["Insurer", c.payer?.name || ""], ["TPA", c.tpaName || pol?.tpaName || ""],
    ["Policy / card number", c.insuredId || pol?.policyNo || ""], ["Employee ID / corporate name", d.employeeIdOrCorporate || ""],
    ["Insured / policy holder", pol?.holderName || c.patientName], ["Other health insurance", d.otherHealthInsurance === true ? "Yes" : d.otherHealthInsurance === false ? "No" : ""],
    ["Family physician", d.familyPhysician || ""], ["Address", c.patientAddress || ""],
  ]);

  heading("Treating doctor");
  cells([
    ["Doctor name", c.renderingProviderName || ""], ["Qualification", d.doctorQualification || ""],
    ["Registration no.", d.doctorRegistrationNo || ""], ["Contact number", d.doctorPhone || ""],
  ]);

  heading("Illness and treatment");
  const chronic = Object.entries(d.chronicIllness || {}).filter(([, v]) => v?.present).map(([k, v]) => `${k.replace(/_/g, " ")}${v?.since ? " (" + v.since + ")" : ""}`).join(", ");
  cells([
    ["Presenting complaints and clinical findings", d.complaintAndFindings || ""], ["Duration of present ailment (days)", d.durationDays ? String(d.durationDays) : ""],
    ["Date of first consultation", dt(d.firstConsultationDate)], ["Past history", d.pastHistory || ""],
    ["Chronic illness (with since)", chronic],
    ["Provisional diagnosis (ICD-10)", (c.diagnosisCodes || []).map((x) => `${x.code} ${x.description}`).join("; ")], ["Line of treatment", (d.lineOfTreatment || []).join(", ").replace(/_/g, " ")],
    ["Planned procedure / surgery", d.surgeryName || c.packageName || ""], ["Procedure code", d.procedureCode || ""],
  ]);
  if (d.accident?.dateOfInjury) cells([["Date of injury", dt(d.accident.dateOfInjury)], ["Reported to police / FIR no.", `${d.accident.reportedToPolice ? "Yes" : "No"}  ${d.accident.firNo || ""}`]]);
  if (d.maternity) cells([["Maternity G / P / L / A", [d.maternity.g, d.maternity.p, d.maternity.l, d.maternity.a].map((v) => v ?? "-").join(" / ")], ["Expected date of delivery", dt(d.maternity.expectedDeliveryDate)]]);

  heading("Admission and estimated cost");
  const e = d.estimate || {};
  cells([
    ["Date of admission", dt(c.admissionDate || c.serviceDate)], ["Admission type / time", [d.admissionType, d.admissionTime].filter(Boolean).join("  ")],
    ["Room type", d.roomType || ""], ["Expected days in hospital / ICU", d.expectedDays || d.icuDays ? `${d.expectedDays ?? ""} / ${d.icuDays ?? ""}` : ""],
    ["Room rent per day", rs(e.roomPerDay)], ["Investigations", rs(e.investigations)],
    ["ICU charges", rs(e.icu)], ["OT charges", rs(e.ot)],
    ["Professional fees", rs(e.professionalFees)], ["Medicines and consumables", rs(e.medicines)],
    ["Other expenses", rs(e.other)], ["Package", rs(e.package)],
  ]);
  cells([["Sum total expected cost of hospitalisation", rs(estimateTotal(c))], ["Amount claimed", rs(c.totalCharge)]]);

  heading("Declaration");
  ensure(110);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...INK);
  doc.text(doc.splitTextToSize("I hereby declare that the information furnished in this form is true and correct to the best of my knowledge. I authorise the hospital to release medical records to the insurer or TPA for processing this request.", inner), M, y + 12);
  y += 50;
  doc.setFontSize(7.5).setTextColor(...GREY);
  doc.text("Signature of the patient / insured", M, y + 30);
  doc.text("Signature of the treating doctor", M + 200, y + 30);
  doc.setDrawColor(148, 163, 184).line(M, y + 24, M + 150, y + 24).line(M + 200, y + 24, M + 350, y + 24);

  // Hospital stamp: the uploaded image, else a dummy drawn stamp
  const sx = W - M - 130;
  const sy = y - 6;
  if (clinic.stampImage) {
    try { doc.addImage(clinic.stampImage, sx, sy, 120, 60); } catch { /* unreadable image: fall back to the drawn stamp */ drawStamp(doc, sx, sy, clinic.hospitalName); }
  } else {
    drawStamp(doc, sx, sy, clinic.hospitalName);
  }

  // SAMPLE on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.saveGraphicsState();
    doc.setGState(new (doc as any).GState({ opacity: 0.1 }));
    doc.setFont("helvetica", "bold").setFontSize(80).setTextColor(100, 116, 139);
    doc.text("SAMPLE", W / 2, H / 2, { align: "center", angle: 35 });
    doc.restoreGraphicsState();
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...GREY).text("SAMPLE form with dummy data. Not an insurer-issued form.", M, H - 20);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 20, { align: "right" });
  }
  return doc;
}

function drawStamp(doc: jsPDF, x: number, y: number, name: string) {
  doc.setDrawColor(30, 64, 175).setLineWidth(1.2).roundedRect(x, y, 120, 60, 6, 6);
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(30, 64, 175);
  doc.text(doc.splitTextToSize((name || "Hospital").toUpperCase(), 108).slice(0, 2), x + 60, y + 22, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(6.5).text("SAMPLE STAMP", x + 60, y + 48, { align: "center" });
}
