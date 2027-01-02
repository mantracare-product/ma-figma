import React, { createContext, useContext, useState, useEffect } from "react";
import { ClientInvoice, InvoiceLineItem, InvoiceStatus, ReportDefinition, ReportDataSource, InvoiceFieldRule, InvoiceFieldRulesMap, Payment } from "../types/invoiceTypes";
import { addActivityEntry } from "../../lib/activityLog";
import { useFieldRegistry } from "./FieldRegistryContext";
import { DEFAULT_ENTITY_PROCESSES } from "../../lib/useProcessStore";
import { mapInvoiceStatusToCategory, findStageForCategory } from "../../lib/entityMigration";
import { invoiceService } from "../../lib/invoiceService";
import { getStoredClaims, saveClaim } from "../../lib/claimsStore";
import { addClaimPayment, paymentsReceived, getClaimPayments } from "../../lib/claimPayments";
import { migratePayments } from "../../lib/claimInvoiceMigration";
import { fmtMoney } from "../../lib/regionMoney";

export function ensureInvoiceStage(inv: ClientInvoice): ClientInvoice {
  return inv;
}

interface CreateInvoiceOptions {
  appointmentId?: string;
  appointmentTitle?: string;
  createdBy?: "system" | string;
  discountType?: "amount" | "percent";
  discountValue?: number;
  discountAmount?: number;
  dueDate?: string;
  paymentMode?: string;
}

interface InvoiceContextType {
  invoices: ClientInvoice[];
  payments: Payment[];
  clientCredits: Record<string, number>;
  getClientCredit: (clientId: string) => number;
  addClientCredit: (clientId: string, amount: number, note?: string) => void;
  useClientCredit: (clientId: string, amount: number, invoiceId?: string) => void;
  fieldRules: InvoiceFieldRulesMap;
  updateFieldRule: (rule: InvoiceFieldRule) => void;
  createInvoiceFromAppointment: (
    appointment: {
      id?: string | number;
      clientId: string;
      clientName: string;
      clientEmail?: string;
      clientPhone?: string;
      title?: string;
    },
    lineItems: InvoiceLineItem[],
    options?: CreateInvoiceOptions
  ) => ClientInvoice;
  updateInvoice: (invoiceId: string, patch: Partial<ClientInvoice>) => void;
  deleteInvoice: (invoiceId: string) => void;
  updateInvoiceStatus: (invoiceId: string, status: InvoiceStatus) => void;
  sendInvoice: (invoiceId: string, channel?: "whatsapp" | "sms" | "email") => void;
  simulatePayment: (invoiceId: string) => void;
  recordPayment: (paymentParamsList: Omit<Payment, "id" | "createdAt">[]) => void;
  getPaymentsByInvoice: (invoiceId: string) => Payment[];
  getPaymentsByClient: (clientId: string) => Payment[];
  voidInvoice: (invoiceId: string) => void;
  getInvoiceById: (invoiceId: string) => ClientInvoice | undefined;
  getInvoicesByClient: (clientId: string) => ClientInvoice[];
  getReportData: (dataSource: ReportDataSource, filters?: Record<string, any>, groupBy?: string) => any;
  getReportRows: (dataSource: ReportDataSource) => Record<string, any>[];
  reports: ReportDefinition[];
  saveReport: (report: Omit<ReportDefinition, "id" | "lastRun"> & { id?: string }) => ReportDefinition;
  deleteReport: (reportId: string) => void;
}

const DEFAULT_FIELD_RULES: InvoiceFieldRulesMap = {
  paymentMode: {
    fieldKey: "paymentMode",
    fieldName: "Payment mode",
    requiredAtStage: "sent",
    showAlways: false,
    enableTooltip: false,
    visibleToUserIds: [],
  },
};

const INITIAL_INVOICES: ClientInvoice[] = [];


// ─── Record-level mock rows used by the custom report engine ─────────────────
const daysOfWeekList = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const getRelativeMockDate = (daysAgo: number, timeStr = "10:00") => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const dateStr = d.toISOString().split("T")[0];
  const dayOfWeek = daysOfWeekList[d.getDay()];
  return { date: dateStr, created: dateStr, dayOfWeek, time: timeStr };
};

const createMockCalls = () => {
  const rawCalls = [
    { id: "CALL-101", client: "Sarah Jenkins", clientId: "c-1", service: "Patient Intake", duration: 105, durationFormatted: "1m 45s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Positive", cost: 0.25, responsible: "John Smith", type: "Outbound", daysAgo: 0, time: "10:15", isWorking: true },
    { id: "CALL-102", client: "Michael Chang", clientId: "c-2", service: "Appointment Scheduling", duration: 75, durationFormatted: "1m 15s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Neutral", cost: 0.18, responsible: "Sarah Johnson", type: "Outbound", daysAgo: 0, time: "14:20", isWorking: true },
    { id: "CALL-103", client: "Elena Rostova", clientId: "c-3", service: "Insurance Verification", duration: 318, durationFormatted: "5m 18s", durationBucket: "5+ Mins", status: "Completed", sentiment: "Positive", cost: 0.58, responsible: "John Smith", type: "Inbound", daysAgo: 0, time: "19:40", isWorking: false },
    { id: "CALL-104", client: "David Miller", clientId: "c-5", service: "Follow-up Calls", duration: 110, durationFormatted: "1m 50s", durationBucket: "1–2 Mins", status: "Handoff", sentiment: "Negative", cost: 0.22, responsible: "Lisa Anderson", type: "Inbound", daysAgo: 1, time: "08:15", isWorking: false },
    { id: "CALL-105", client: "Priya Nair", clientId: "c-4", service: "Billing Support", duration: 224, durationFormatted: "3m 44s", durationBucket: "2–5 Mins", status: "Completed", sentiment: "Positive", cost: 0.41, responsible: "Sarah Johnson", type: "Outbound", daysAgo: 1, time: "11:30", isWorking: true },
    { id: "CALL-106", client: "Emma Brown", clientId: "c-2", service: "Patient Intake", duration: 95, durationFormatted: "1m 35s", durationBucket: "1–2 Mins", status: "Failed", sentiment: "Neutral", cost: 0.14, responsible: "Michael Chen", type: "Outbound", daysAgo: 2, time: "15:45", isWorking: true },
    { id: "CALL-107", client: "Oliver Davis", clientId: "c-3", service: "Appointment Scheduling", duration: 280, durationFormatted: "4m 40s", durationBucket: "2–5 Mins", status: "Completed", sentiment: "Positive", cost: 0.52, responsible: "Emily Davis", type: "Inbound", daysAgo: 2, time: "20:10", isWorking: false },
    { id: "CALL-108", client: "James Wilson", clientId: "c-1", service: "Follow-up Calls", duration: 80, durationFormatted: "1m 20s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Neutral", cost: 0.20, responsible: "Lisa Anderson", type: "Outbound", daysAgo: 3, time: "09:40", isWorking: true },
    { id: "CALL-109", client: "Sarah Johnson", clientId: "CL-001", service: "Patient Intake", duration: 45, durationFormatted: "0m 45s", durationBucket: "< 1 Min", status: "Failed", sentiment: "Neutral", cost: 0.08, responsible: "John Smith", type: "Outbound", daysAgo: 3, time: "18:45", isWorking: false },
    { id: "CALL-110", client: "Rahul Patel", clientId: "CL-014", service: "Follow-up Calls", duration: 115, durationFormatted: "1m 55s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Positive", cost: 0.26, responsible: "Michael Chen", type: "Inbound", daysAgo: 4, time: "13:10", isWorking: false },
    { id: "CALL-111", client: "Fatima Hassan", clientId: "CL-024", service: "Billing Support", duration: 190, durationFormatted: "3m 10s", durationBucket: "2–5 Mins", status: "Completed", sentiment: "Positive", cost: 0.35, responsible: "Sarah Johnson", type: "Outbound", daysAgo: 4, time: "16:20", isWorking: true },
    { id: "CALL-112", client: "Vikram Singh", clientId: "CL-016", service: "Appointment Scheduling", duration: 65, durationFormatted: "1m 05s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Positive", cost: 0.15, responsible: "Lisa Anderson", type: "Outbound", daysAgo: 5, time: "10:30", isWorking: true },
    { id: "CALL-113", client: "Kavya Iyer", clientId: "CL-019", service: "Insurance Verification", duration: 340, durationFormatted: "5m 40s", durationBucket: "5+ Mins", status: "Completed", sentiment: "Neutral", cost: 0.62, responsible: "Emily Davis", type: "Inbound", daysAgo: 5, time: "11:50", isWorking: true },
    { id: "CALL-114", client: "Deepika Nair", clientId: "CL-021", service: "Appointment Scheduling", duration: 118, durationFormatted: "1m 58s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Positive", cost: 0.24, responsible: "Sarah Johnson", type: "Outbound", daysAgo: 6, time: "15:20", isWorking: true },
    { id: "CALL-115", client: "Ahmed Al-Mansoori", clientId: "CL-023", service: "Patient Intake", duration: 210, durationFormatted: "3m 30s", durationBucket: "2–5 Mins", status: "Completed", sentiment: "Positive", cost: 0.38, responsible: "John Smith", type: "Inbound", daysAgo: 6, time: "21:30", isWorking: false },
    { id: "CALL-116", client: "Charlotte Evans", clientId: "CL-029", service: "Insurance Verification", duration: 90, durationFormatted: "1m 30s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Neutral", cost: 0.19, responsible: "Emily Davis", type: "Outbound", daysAgo: 8, time: "12:15", isWorking: true },
    { id: "CALL-117", client: "Youssef Said", clientId: "CL-027", service: "Follow-up Calls", duration: 38, durationFormatted: "0m 38s", durationBucket: "< 1 Min", status: "Failed", sentiment: "Neutral", cost: 0.07, responsible: "Michael Chen", type: "Outbound", daysAgo: 10, time: "07:50", isWorking: false },
    { id: "CALL-118", client: "Rohan Kumar", clientId: "CL-020", service: "Patient Intake", duration: 102, durationFormatted: "1m 42s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Positive", cost: 0.22, responsible: "Lisa Anderson", type: "Inbound", daysAgo: 14, time: "14:10", isWorking: true },
    { id: "CALL-119", client: "Jennifer White", clientId: "CL-011", service: "Billing Support", duration: 275, durationFormatted: "4m 35s", durationBucket: "2–5 Mins", status: "Completed", sentiment: "Positive", cost: 0.51, responsible: "Sarah Johnson", type: "Outbound", daysAgo: 18, time: "16:40", isWorking: true },
    { id: "CALL-120", client: "James Taylor", clientId: "CL-008", service: "Patient Intake", duration: 72, durationFormatted: "1m 12s", durationBucket: "1–2 Mins", status: "Completed", sentiment: "Neutral", cost: 0.16, responsible: "John Smith", type: "Outbound", daysAgo: 24, time: "17:15", isWorking: true },
  ];

  return rawCalls.map((c) => {
    const meta = getRelativeMockDate(c.daysAgo, c.time);
    const shiftLabel = c.isWorking ? "Working Hours (9AM–6PM)" : "After Working Hours";
    return {
      ...c,
      date: meta.date,
      created: meta.date,
      dayOfWeek: meta.dayOfWeek,
      shift: shiftLabel,
      timeOfDay: shiftLabel,
    };
  });
};

const createMockAppointments = () => {
  const rawAppts = [
    { id: "appt-1", service: "Initial Consultation", client: "James Wilson", provider: "John Smith", duration: 60, status: "Completed", daysAgo: 0, time: "09:00" },
    { id: "appt-2", service: "Follow-up Visit", client: "Emma Brown", provider: "Sarah Johnson", duration: 30, status: "Scheduled", daysAgo: 0, time: "10:30" },
    { id: "appt-3", service: "Dental Cleaning", client: "Oliver Davis", provider: "Dr. Robert Martinez", duration: 45, status: "Completed", daysAgo: 1, time: "14:00" },
    { id: "appt-4", service: "X-Ray Imaging", client: "Priya Nair", provider: "Dr. Robert Martinez", duration: 20, status: "Cancelled", daysAgo: 1, time: "11:00" },
    { id: "appt-5", service: "Initial Consultation", client: "Sarah Jenkins", provider: "John Smith", duration: 60, status: "Completed", daysAgo: 2, time: "13:30" },
    { id: "appt-6", service: "Physiotherapy Session", client: "David Miller", provider: "Sarah Johnson", duration: 45, status: "No-show", daysAgo: 2, time: "15:00" },
    { id: "appt-7", service: "Blood Test & Lab Panel", client: "Michael Chang", provider: "Dr. Robert Martinez", duration: 30, status: "Completed", daysAgo: 3, time: "09:15" },
    { id: "appt-8", service: "Dental Cleaning", client: "Elena Rostova", provider: "Dr. Robert Martinez", duration: 45, status: "Completed", daysAgo: 3, time: "11:30" },
    { id: "appt-9", service: "Follow-up Visit", client: "James Wilson", provider: "John Smith", duration: 30, status: "Scheduled", daysAgo: 4, time: "14:00" },
    { id: "appt-10", service: "Initial Consultation", client: "Charlotte Evans", provider: "Sarah Johnson", duration: 60, status: "Completed", daysAgo: 4, time: "16:00" },
    { id: "appt-11", service: "X-Ray Imaging", client: "James Wilson", provider: "Dr. Robert Martinez", duration: 20, status: "Completed", daysAgo: 5, time: "10:00" },
    { id: "appt-12", service: "Physiotherapy Session", client: "Sarah Jenkins", provider: "Sarah Johnson", duration: 45, status: "Scheduled", daysAgo: 5, time: "11:30" },
    { id: "appt-13", service: "Follow-up Visit", client: "Michael Chang", provider: "John Smith", duration: 30, status: "Completed", daysAgo: 6, time: "14:30" },
    { id: "appt-14", service: "Initial Consultation", client: "Priya Sharma", provider: "Dr. Robert Martinez", duration: 60, status: "Completed", daysAgo: 7, time: "09:30" },
    { id: "appt-15", service: "Dental Cleaning", client: "Sarah Jenkins", provider: "Dr. Robert Martinez", duration: 45, status: "Scheduled", daysAgo: 8, time: "11:00" },
    { id: "appt-16", service: "Blood Test & Lab Panel", client: "James Wilson", provider: "Sarah Johnson", duration: 30, status: "Completed", daysAgo: 10, time: "15:00" },
    { id: "appt-17", service: "Initial Consultation", client: "Vikram Singh", provider: "John Smith", duration: 60, status: "Scheduled", daysAgo: 12, time: "10:00" },
    { id: "appt-18", service: "Follow-up Visit", client: "David Miller", provider: "Sarah Johnson", duration: 30, status: "Scheduled", daysAgo: 14, time: "11:45" },
    { id: "appt-19", service: "Dental Cleaning", client: "Michael Chang", provider: "Dr. Robert Martinez", duration: 45, status: "Completed", daysAgo: 18, time: "14:15" },
  ];

  return rawAppts.map((a) => {
    const meta = getRelativeMockDate(a.daysAgo, a.time);
    return {
      ...a,
      date: meta.date,
      created: meta.date,
      dayOfWeek: meta.dayOfWeek,
    };
  });
};

const MOCK_REPORT_ROWS: Record<string, Record<string, any>[]> = {
  calls: createMockCalls(),
  appointments: createMockAppointments(),
  clients: [
    { client: "James Wilson", clientId: "c-1", stage: "Scheduled", process: "Appointment Scheduling", value: 480, appointmentsCount: 4, callsCount: 3, status: "Active", responsible: "John Smith", created: getRelativeMockDate(45).date, lastContact: getRelativeMockDate(1).date, hospitalLocation: "New York Main Clinic", doctor: "Dr. Robert Martinez", bitrix_id: "BX-9021" },
    { client: "Sarah Jenkins", clientId: "c-1b", stage: "Schedule Appointment", process: "Patient Intake", value: 360, appointmentsCount: 3, callsCount: 4, status: "Active", responsible: "John Smith", created: getRelativeMockDate(30).date, lastContact: getRelativeMockDate(1).date, hospitalLocation: "Downtown Branch", doctor: "Dr. Robert Martinez", bitrix_id: "BX-9022" },
    { client: "Michael Chang", clientId: "c-2", stage: "Insurance Verification", process: "Patient Intake", value: 310, appointmentsCount: 3, callsCount: 2, status: "Active", responsible: "Sarah Johnson", created: getRelativeMockDate(25).date, lastContact: getRelativeMockDate(2).date, hospitalLocation: "New York Main Clinic", doctor: "Dr. Sarah Lee", bitrix_id: "BX-9023" },
    { client: "David Miller", clientId: "c-5", stage: "Confirmed", process: "Appointment Scheduling", value: 216, appointmentsCount: 2, callsCount: 3, status: "Active", responsible: "Lisa Anderson", created: getRelativeMockDate(20).date, lastContact: getRelativeMockDate(3).date, hospitalLocation: "Westside Specialty Center", doctor: "Dr. Robert Martinez", bitrix_id: "BX-9024" },
    { client: "Elena Rostova", clientId: "c-3", stage: "Initial Contact", process: "Follow-up Calls", value: 180, appointmentsCount: 1, callsCount: 2, status: "Active", responsible: "John Smith", created: getRelativeMockDate(15).date, lastContact: getRelativeMockDate(3).date, hospitalLocation: "Downtown Branch", doctor: "Dr. Sarah Lee", bitrix_id: "BX-9025" },
    { client: "Oliver Davis", clientId: "c-3b", stage: "Document Check", process: "Insurance Verification", value: 125, appointmentsCount: 1, callsCount: 2, status: "Pending", responsible: "Sarah Johnson", created: getRelativeMockDate(12).date, lastContact: getRelativeMockDate(4).date, hospitalLocation: "New York Main Clinic", doctor: "Dr. Robert Martinez", bitrix_id: "BX-9026" },
    { client: "Priya Nair", clientId: "c-4", stage: "Insurance Verification", process: "Billing Support", value: 194, appointmentsCount: 1, callsCount: 1, status: "Active", responsible: "Emily Davis", created: getRelativeMockDate(10).date, lastContact: getRelativeMockDate(5).date, hospitalLocation: "East Coast Regional", doctor: "Dr. Sarah Lee", bitrix_id: "BX-9027" },
    { client: "Emma Brown", clientId: "c-2b", stage: "Initial Contact", process: "Patient Intake", value: 75, appointmentsCount: 1, callsCount: 2, status: "Inactive", responsible: "Michael Chen", created: getRelativeMockDate(8).date, lastContact: getRelativeMockDate(6).date, hospitalLocation: "Westside Specialty Center", doctor: "Dr. Sarah Lee", bitrix_id: "BX-9028" },
    { client: "Charlotte Evans", clientId: "CL-029", stage: "Approval", process: "Insurance Verification", value: 150, appointmentsCount: 1, callsCount: 1, status: "Active", responsible: "Robert Wilson", created: getRelativeMockDate(5).date, lastContact: getRelativeMockDate(2).date, hospitalLocation: "Downtown Branch", doctor: "Dr. Robert Martinez", bitrix_id: "BX-9029" },
    { client: "Vikram Singh", clientId: "CL-016", stage: "Slot Selection", process: "Appointment Scheduling", value: 150, appointmentsCount: 1, callsCount: 2, status: "Active", responsible: "John Smith", created: getRelativeMockDate(3).date, lastContact: getRelativeMockDate(1).date, hospitalLocation: "New York Main Clinic", doctor: "Dr. Robert Martinez", bitrix_id: "BX-9030" },
  ],
  team: [
    { member: "John Smith", role: "Senior Agent", calls: 48, appts: 12, rating: 4.9, status: "Active", created: "2025-01-15", responsible: "Admin" },
    { member: "Sarah Johnson", role: "Agent", calls: 42, appts: 9, rating: 4.8, status: "Active", created: "2025-03-02", responsible: "Admin" },
    { member: "Dr. Robert Martinez", role: "Practitioner", calls: 18, appts: 14, rating: 5.0, status: "Active", created: "2024-11-10", responsible: "Admin" },
    { member: "Lisa Anderson", role: "Agent", calls: 36, appts: 5, rating: 4.7, status: "Active", created: "2025-06-20", responsible: "Admin" },
    { member: "Michael Chen", role: "Agent", calls: 30, appts: 4, rating: 4.6, status: "On Leave", created: "2025-09-01", responsible: "Admin" },
    { member: "Emily Davis", role: "Coordinator", calls: 22, appts: 7, rating: 4.8, status: "Active", created: "2025-02-14", responsible: "Admin" },
  ],
  messaging: [
    { id: "msg-1", client: "Sarah Jenkins", channel: "WhatsApp", status: "Delivered", messages: 6, botContained: "Yes", created: getRelativeMockDate(1).date, responsible: "AI Bot" },
    { id: "msg-2", client: "Michael Chang", channel: "WhatsApp", status: "Read", messages: 4, botContained: "Yes", created: getRelativeMockDate(2).date, responsible: "AI Bot" },
    { id: "msg-3", client: "Elena Rostova", channel: "SMS", status: "Delivered", messages: 2, botContained: "No", created: getRelativeMockDate(3).date, responsible: "Agent Desk" },
    { id: "msg-4", client: "David Miller", channel: "Email", status: "Failed", messages: 1, botContained: "No", created: getRelativeMockDate(4).date, responsible: "Agent Desk" },
    { id: "msg-5", client: "Priya Nair", channel: "WhatsApp", status: "Read", messages: 8, botContained: "Yes", created: getRelativeMockDate(5).date, responsible: "AI Bot" },
    { id: "msg-6", client: "James Wilson", channel: "WhatsApp", status: "Delivered", messages: 3, botContained: "Yes", created: getRelativeMockDate(6).date, responsible: "AI Bot" },
  ],
  processes: [
    { id: "PR-001", client: "James Wilson", process: "Patient Intake", stage: "Schedule Appointment", status: "Pending", created: getRelativeMockDate(15).date, lastActivity: getRelativeMockDate(1).date, responsible: "John Smith", timeInStage: 2.4 },
    { id: "PR-002", client: "Emma Brown", process: "Patient Intake", stage: "Initial Contact", status: "Failed", created: getRelativeMockDate(14).date, lastActivity: getRelativeMockDate(2).date, responsible: "Sarah Johnson", timeInStage: 4.1 },
    { id: "PR-003", client: "Oliver Davis", process: "Insurance Verification", stage: "Document Check", status: "Pending", created: getRelativeMockDate(12).date, lastActivity: getRelativeMockDate(3).date, responsible: "Michael Chen", timeInStage: 6.3 },
    { id: "PR-004", client: "Priya Nair", process: "Billing Support", stage: "Issue Resolution", status: "Completed", created: getRelativeMockDate(10).date, lastActivity: getRelativeMockDate(2).date, responsible: "Emily Davis", timeInStage: 0.8 },
    { id: "PR-005", client: "Sarah Jenkins", process: "Appointment Scheduling", stage: "Slot Selection", status: "Completed", created: getRelativeMockDate(8).date, lastActivity: getRelativeMockDate(1).date, responsible: "John Smith", timeInStage: 1.2 },
    { id: "PR-006", client: "Michael Chang", process: "Patient Intake", stage: "Insurance Verify", status: "Pending", created: getRelativeMockDate(7).date, lastActivity: getRelativeMockDate(1).date, responsible: "Sarah Johnson", timeInStage: 1.8 },
    { id: "PR-007", client: "Elena Rostova", process: "Follow-up Calls", stage: "Post-Visit Check", status: "Completed", created: getRelativeMockDate(6).date, lastActivity: getRelativeMockDate(2).date, responsible: "Lisa Anderson", timeInStage: 2.1 },
    { id: "PR-008", client: "David Miller", process: "Patient Intake", stage: "Schedule Appointment", status: "Pending", created: getRelativeMockDate(5).date, lastActivity: getRelativeMockDate(1).date, responsible: "Michael Chen", timeInStage: 3.6 },
    { id: "PR-009", client: "James Taylor", process: "Follow-up Calls", stage: "Medication Reminder", status: "Completed", created: getRelativeMockDate(4).date, lastActivity: getRelativeMockDate(3).date, responsible: "Emily Davis", timeInStage: 1.5 },
    { id: "PR-010", client: "Fatima Hassan", process: "Appointment Scheduling", stage: "Confirmation", status: "Failed", created: getRelativeMockDate(4).date, lastActivity: getRelativeMockDate(2).date, responsible: "Sarah Johnson", timeInStage: 5.2 },
    { id: "PR-011", client: "Charlotte Evans", process: "Insurance Verification", stage: "Approval", status: "Completed", created: getRelativeMockDate(3).date, lastActivity: getRelativeMockDate(1).date, responsible: "Robert Wilson", timeInStage: 2.9 },
    { id: "PR-012", client: "Rahul Patel", process: "Follow-up Calls", stage: "Follow-up", status: "Pending", created: getRelativeMockDate(2).date, lastActivity: getRelativeMockDate(1).date, responsible: "Jessica Brown", timeInStage: 3.2 },
    { id: "PR-013", client: "Vikram Singh", process: "Appointment Scheduling", stage: "Slot Selection", status: "Pending", created: getRelativeMockDate(2).date, lastActivity: getRelativeMockDate(1).date, responsible: "Amanda Taylor", timeInStage: 2.7 },
    { id: "PR-014", client: "Kavya Iyer", process: "Patient Intake", stage: "Document Check", status: "Pending", created: getRelativeMockDate(1).date, lastActivity: getRelativeMockDate(0).date, responsible: "Michael Chen", timeInStage: 1.9 },
  ],
};

const INITIAL_REPORTS: ReportDefinition[] = [
  {
    id: "rep-calls-shift",
    name: "Calls: Working Hours vs After Hours",
    type: "custom",
    dataSource: "calls",
    lastRun: "2026-08-12 10:15 AM",
    description: "Volume of calls handled during clinic business hours (9AM–6PM) vs after-hours shifts",
    selectedFields: ["id", "client", "type", "status", "shift", "duration", "sentiment", "responsible"],
    viewType: "table_chart",
    chartType: "bar",
    groupBy: "shift",
    yAxisMode: "count",
    xAxisLabel: "Clinic Shift",
    yAxisLabel: "Call Volume",
    metric: { aggregation: "count", label: "Call Volume" },
    showChart: true,
  },
  {
    id: "rep-calls-1-2min",
    name: "Weekly Volume of 1–2 Min Calls",
    type: "custom",
    dataSource: "calls",
    lastRun: "2026-08-12 11:30 AM",
    description: "Weekly count of short 1–2 minute calls (60 to 120 seconds) plotted across days of the week",
    selectedFields: ["id", "client", "date", "dayOfWeek", "duration", "durationFormatted", "status", "responsible"],
    reportingPeriod: { type: "all" },
    filterConditions: {
      matchType: "AND",
      conditions: [{ id: "f-dur", field: "duration", operator: "between", value: "60, 120", logic: "AND" }],
    },
    viewType: "table_chart",
    chartType: "bar",
    groupBy: "dayOfWeek",
    yAxisMode: "count",
    xAxisLabel: "Day of Week",
    yAxisLabel: "Call Volume (1–2 Min)",
    metric: { aggregation: "count", label: "Call Count" },
    showChart: true,
  },
  {
    id: "rep-appts-service-day",
    name: "Appointments: Service vs Day",
    type: "custom",
    dataSource: "appointments",
    lastRun: "2026-08-12 09:00 AM",
    description: "Distribution of appointment types and clinical services scheduled across days of the week",
    selectedFields: ["id", "client", "service", "provider", "dayOfWeek", "time", "duration", "status"],
    viewType: "table_chart",
    chartType: "stacked_bar",
    groupBy: "dayOfWeek",
    breakdownBy: "service",
    yAxisMode: "count",
    xAxisLabel: "Day of Week",
    yAxisLabel: "Appointments Count",
    metric: { aggregation: "count", label: "Appointments" },
    showChart: true,
  },
  {
    id: "rep-process-clients",
    name: "Processes: Clients by Process",
    type: "custom",
    dataSource: "processes",
    lastRun: "2026-08-12 02:45 PM",
    description: "Number of active clients and pipeline deals currently managed within each operational process",
    selectedFields: ["id", "client", "process", "stage", "status", "timeInStage", "responsible"],
    viewType: "table_chart",
    chartType: "bar",
    groupBy: "process",
    yAxisMode: "count",
    xAxisLabel: "Process Name",
    yAxisLabel: "Active Clients",
    metric: { aggregation: "count", label: "Clients Count" },
    showChart: true,
  },
  {
    id: "rep-client-appts",
    name: "Clients vs Number of Appointments",
    type: "custom",
    dataSource: "clients",
    lastRun: "2026-08-12 04:15 PM",
    description: "Direct X vs Y analysis plotting individual clients against their total scheduled appointments",
    selectedFields: ["client", "appointmentsCount", "callsCount", "process", "stage", "status", "doctor"],
    viewType: "table_chart",
    chartType: "bar",
    groupBy: "client",
    yAxisMode: "field",
    xAxisLabel: "Client / Patient",
    yAxisLabel: "Total Appointments",
    metric: { aggregation: "sum", field: "appointmentsCount", label: "Total Appointments" },
    showChart: true,
  },
  {
    id: "rep-1",
    name: "Revenue & Invoicing Overview",
    type: "custom",
    dataSource: "revenue",
    lastRun: "2026-08-12 10:15 AM",
    description: "Total invoiced, collected revenue, outstanding balances & breakdown by service",
    templateKey: "revenue_invoicing",
    viewType: "table_chart",
    chartType: "bar",
    groupBy: "service",
    yAxisMode: "field",
    xAxisLabel: "Service",
    yAxisLabel: "Total Revenue ($)",
    metric: { aggregation: "sum", field: "total", label: "Total Revenue ($)" },
    showChart: true,
  },
];



const InvoiceContext = createContext<InvoiceContextType | undefined>(undefined);

export const InvoiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { getAllFields } = useFieldRegistry();

  const [invoices, setInvoices] = useState<ClientInvoice[]>(() => {
    return invoiceService.getInvoices();
  });

  useEffect(() => {
    // Check overdue on mount
    invoiceService.checkOverdueInvoices();
    const unsub = invoiceService.subscribe((updated) => {
      setInvoices(updated);
    });

    const handleSyncPayments = () => {
      try {
        const raw = localStorage.getItem("mantra_payments_v1");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setPayments(migratePayments(parsed));
          }
        }
        // Credits can change outside this context (linking a payment), so take the stored balance
        const cr = JSON.parse(localStorage.getItem("mantra_client_credits_v1") || "null");
        if (cr && typeof cr === "object") setClientCredits((cur) => (JSON.stringify(cur) === JSON.stringify(cr) ? cur : cr));
      } catch {}
    };

    const handleOrgChange = () => {
      setInvoices(invoiceService.getInvoices());
      handleSyncPayments();
    };

    window.addEventListener("mantra_payments_changed", handleSyncPayments);
    window.addEventListener("storage", handleSyncPayments);
    window.addEventListener("organizationChanged", handleOrgChange);
    window.addEventListener("mantra_organization_changed", handleOrgChange);

    return () => {
      unsub();
      window.removeEventListener("mantra_payments_changed", handleSyncPayments);
      window.removeEventListener("storage", handleSyncPayments);
      window.removeEventListener("organizationChanged", handleOrgChange);
      window.removeEventListener("mantra_organization_changed", handleOrgChange);
    };
  }, []);

  const [fieldRules, setFieldRules] = useState<InvoiceFieldRulesMap>(() => {
    const saved = localStorage.getItem("mantra_invoice_field_rules_v1");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return DEFAULT_FIELD_RULES;
  });

  const [clientCredits, setClientCredits] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem("mantra_client_credits_v1");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return {};
  });

  const [payments, setPayments] = useState<Payment[]>(() => {
    const saved = localStorage.getItem("mantra_payments_v1");
    if (saved) {
      try {
        return migratePayments(JSON.parse(saved));
      } catch {}
    }
    return [];
  });

  const [reports, setReports] = useState<ReportDefinition[]>(() => {
    const saved = localStorage.getItem("mantra_reports_v3");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_REPORTS;
  });

  const first_invoices = React.useRef(true);
  useEffect(() => {
    // On the first run, do not overwrite what another part of the app saved while this was mounting
    if (first_invoices.current) {
      first_invoices.current = false;
      if (localStorage.getItem("mantra_invoices_v1") !== null) return;
    }
    localStorage.setItem("mantra_invoices_v1", JSON.stringify(invoices));
  }, [invoices]);

  const first_payments = React.useRef(true);
  useEffect(() => {
    // On the first run, do not overwrite what another part of the app saved while this was mounting
    if (first_payments.current) {
      first_payments.current = false;
      if (localStorage.getItem("mantra_payments_v1") !== null) return;
    }
    localStorage.setItem("mantra_payments_v1", JSON.stringify(payments));
  }, [payments]);

  const first_clientCredits = React.useRef(true);
  useEffect(() => {
    // On the first run, do not overwrite what another part of the app saved while this was mounting
    if (first_clientCredits.current) {
      first_clientCredits.current = false;
      if (localStorage.getItem("mantra_client_credits_v1") !== null) return;
    }
    localStorage.setItem("mantra_client_credits_v1", JSON.stringify(clientCredits));
  }, [clientCredits]);

  useEffect(() => {
    localStorage.setItem("mantra_invoice_field_rules_v1", JSON.stringify(fieldRules));
  }, [fieldRules]);

  useEffect(() => {
    localStorage.setItem("mantra_reports_v3", JSON.stringify(reports));
  }, [reports]);

  const getClientCredit = (clientId: string): number => {
    return clientCredits[clientId] || 0;
  };

  const addClientCredit = (clientId: string, amount: number, note?: string) => {
    if (!clientId || amount <= 0) return;
    setClientCredits((prev) => {
      const current = prev[clientId] || 0;
      const updated = parseFloat((current + amount).toFixed(2));
      return { ...prev, [clientId]: updated };
    });

    addActivityEntry({
      clientId,
      processId: "billing",
      processName: "Billing & Invoicing",
      type: "field_update",
      status: "success",
      refId: "CREDIT-ACC",
      details: {
        primary: `Account credit added: +${fmtMoney(amount)}`,
        secondary: note ? `Reason: ${note}` : `Unallocated payment credited to client account balance`,
      },
    });
  };

  const useClientCredit = (clientId: string, amount: number, invoiceId?: string) => {
    if (!clientId || amount <= 0) return;
    setClientCredits((prev) => {
      const current = prev[clientId] || 0;
      const updated = Math.max(0, parseFloat((current - amount).toFixed(2)));
      return { ...prev, [clientId]: updated };
    });

    addActivityEntry({
      clientId,
      processId: "billing",
      processName: "Billing & Invoicing",
      type: "field_update",
      status: "success",
      refId: invoiceId || "CREDIT-ACC",
      details: {
        primary: `Account credit applied: -${fmtMoney(amount)}`,
        secondary: invoiceId ? `Applied towards Invoice ${invoiceId}` : `Applied from client credit balance`,
      },
    });
  };

  const updateFieldRule = (rule: InvoiceFieldRule) => {
    setFieldRules((prev) => ({ ...prev, [rule.fieldKey]: rule }));
  };

  const createInvoiceFromAppointment = (
    appointment: {
      id?: string | number;
      clientId: string;
      clientName: string;
      clientEmail?: string;
      clientPhone?: string;
      title?: string;
    },
    lineItems: InvoiceLineItem[],
    options?: CreateInvoiceOptions
  ): ClientInvoice => {
    const { invoice } = invoiceService.createInvoiceFromAppointment(appointment, lineItems, options);
    return invoice;
  };

  const updateInvoice = (invoiceId: string, patch: Partial<ClientInvoice>) => {
    const all = invoiceService.getInvoices();
    const updated = all.map((inv) => (inv.id === invoiceId ? { ...inv, ...patch } : inv));
    invoiceService.saveInvoices(updated);
  };

  const deleteInvoice = (invoiceId: string) => {
    invoiceService.deleteInvoice(invoiceId);
  };

  const updateInvoiceStatus = (invoiceId: string, status: InvoiceStatus) => {
    const invProc = DEFAULT_ENTITY_PROCESSES.invoice;
    const cat = mapInvoiceStatusToCategory(status);
    const stage = findStageForCategory(invProc, cat);
    if (stage) {
      invoiceService.moveToStage(invoiceId, stage.id, { type: "manual", ruleName: `Status set to ${status}` });
    }
  };

  const sendInvoice = (invoiceId: string, channel: "whatsapp" | "sms" | "email" = "whatsapp") => {
    invoiceService.sendInvoice(invoiceId, channel);
  };

  const simulatePayment = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (inv) {
      const remaining = Math.max(0, inv.total - (inv.amountPaid || 0));
      invoiceService.recordPayment(invoiceId, remaining, "card_on_file", "Simulated payment");
      setInvoices(invoiceService.getInvoices());
    }
  };

  const recordPayment = (paymentDataList: Omit<Payment, "id" | "createdAt">[]) => {
    const now = new Date().toISOString();
    let currentStored: Payment[] = [];
    try {
      const raw = localStorage.getItem("mantra_payments_v1");
      if (raw) currentStored = migratePayments(JSON.parse(raw));
    } catch {}
    const baseList = currentStored.length > 0 ? currentStored : payments;
    const seenAttempts = new Set(baseList.map((p) => p.paymentAttemptId).filter(Boolean));
    const filteredList = paymentDataList.filter((p) => {
      if (p.paymentAttemptId && seenAttempts.has(p.paymentAttemptId)) {
        return false;
      }
      if (p.invoiceId && p.invoiceId !== "UNLINKED") {
        const inv = invoices.find((i) => i.id === p.invoiceId);
        if (!inv || inv.status === "void") return false;
        const bal = Math.max(0, Number((inv.total - (inv.amountPaid || 0)).toFixed(2)));
        if (Number(p.amount) > bal + 0.01) return false;
      }
      return true;
    });
    if (filteredList.length === 0) return;

    const maxPayNum = baseList.reduce((max, p) => {
      const m = /^pay_(\d+)$/.exec(String(p.id));
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, baseList.length);

    const createdPayments: Payment[] = filteredList.map((p, idx) => ({
      ...p,
      id: `pay_${maxPayNum + idx + 1}`,
      paymentAttemptId: p.paymentAttemptId || `att_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
    }));

    const nextPayments = [...createdPayments, ...baseList];
    try {
      localStorage.setItem("mantra_payments_v1", JSON.stringify(nextPayments));
    } catch {}
    setPayments(nextPayments);
    window.dispatchEvent(new Event("mantra_payments_changed"));

    createdPayments.forEach((p) => {
      // If payment had applied credit, deduct it from client account
      if (p.appliedCreditAmount && p.appliedCreditAmount > 0) {
        useClientCredit(p.clientId, p.appliedCreditAmount, p.invoiceId !== "UNLINKED" ? p.invoiceId : undefined);
      }

      // If this is an unlinked payment / deposit to account
      if (p.invoiceId === "UNLINKED" || p.isUnlinked) {
        addClientCredit(p.clientId, p.amount, p.note || "Unlinked advance payment");
        addActivityEntry({
          clientId: p.clientId,
          processId: "billing",
          processName: "Billing & Invoicing",
          type: "field_update",
          status: "success",
          refId: "PAYMENT-UNLINKED",
          details: {
            primary: `Unlinked payment of ${fmtMoney(p.amount)} received`,
            secondary: `Method: ${p.method.replace("_", " ").toUpperCase()} · Added to client credit balance${p.receiptNumber ? ` · Ref: ${p.receiptNumber}` : ""}`,
          },
        });
      }

      // If a receipt file was uploaded, log to documents & activity
      if (p.receiptFileName) {
        addActivityEntry({
          clientId: p.clientId,
          processId: "billing",
          processName: "Billing & Invoicing",
          type: "receipt_uploaded",
          status: "success",
          refId: p.invoiceId !== "UNLINKED" ? p.invoiceId : "UNLINKED",
          details: {
            primary: `Receipt uploaded: ${p.receiptFileName}`,
            secondary: `Payment receipt (${p.receiptNumber || p.method.replace("_", " ").toUpperCase()}) · ${fmtMoney(p.amount)}`,
          },
        });
      }
    });

    setInvoices((prev) =>
      prev.map((inv) => {
        const matchedAllocations: Array<{ p: Payment; amt: number }> = [];
        createdPayments.forEach((p: any) => {
          if (Array.isArray(p.allocations) && p.allocations.length > 0) {
            const alloc = p.allocations.find((a: any) => a.invoiceId === inv.id);
            if (alloc && Number(alloc.amount) > 0) {
              matchedAllocations.push({ p, amt: Number(alloc.amount) });
            }
          } else if (p.invoiceId === inv.id) {
            matchedAllocations.push({ p, amt: Number(p.amount) || 0 });
          }
        });
        if (matchedAllocations.length === 0) return inv;

        const totalNewPaid = matchedAllocations.reduce((sum, x) => sum + x.amt, 0);
        const remainingDue = Math.max(0, inv.total - (inv.amountPaid || 0));
        
        // Check for overpayment
        let excessCredit = 0;
        let effectivePaymentToInvoice = totalNewPaid;
        if (totalNewPaid > remainingDue) {
          excessCredit = parseFloat((totalNewPaid - remainingDue).toFixed(2));
          effectivePaymentToInvoice = remainingDue;
          if (excessCredit > 0 && inv.clientId) {
            addClientCredit(inv.clientId, excessCredit, `Overpayment on Invoice ${inv.id}`);
          }
        }

        const newAmountPaid = (inv.amountPaid || 0) + effectivePaymentToInvoice;
        const isPaidFull = newAmountPaid >= inv.total;
        const newStatus: InvoiceStatus = isPaidFull
          ? "paid"
          : newAmountPaid > 0
          ? "partial"
          : inv.status;

        const lastPmt = matchedAllocations[matchedAllocations.length - 1].p;

        const updated: ClientInvoice = {
          ...inv,
          amountPaid: newAmountPaid,
          status: newStatus,
          paymentType: lastPmt.paymentType,
          paidAt: isPaidFull ? now : inv.paidAt,
          paymentMode: lastPmt.method === "card_on_file"
            ? "Card on File"
            : lastPmt.method === "cash"
            ? "Cash"
            : lastPmt.method === "check"
            ? "Check"
            : lastPmt.method === "external_terminal"
            ? "External Terminal"
            : lastPmt.method === "bank_transfer"
            ? "Bank Transfer"
            : lastPmt.method === "credit_balance"
            ? "Client Credit Balance"
            : lastPmt.method === "payment_link"
            ? "Payment Link"
            : inv.paymentMode,
        };

        if (updated.clientId) {
          const methodFormatted = lastPmt.method.replace("_", " ").toUpperCase();
          addActivityEntry({
            clientId: updated.clientId,
            processId: "billing",
            processName: "Billing & Invoicing",
            type: "field_update",
            status: "success",
            refId: updated.id,
            details: {
              primary: `Invoice ${updated.id}: ${fmtMoney(totalNewPaid)} recorded via ${methodFormatted}`,
              secondary: `Status: ${newStatus.toUpperCase()} · Remaining: ${fmtMoney(Math.max(0, updated.total - newAmountPaid))}${excessCredit > 0 ? ` (+${fmtMoney(excessCredit)} credited to client balance)` : ""}`,
            },
          });
        }

        return updated;
      })
    );

    // Synchronize through invoiceService to trigger automations & eventBus triggers (e.g. invoice.paid)
    createdPayments.forEach((p: any) => {
      if (Array.isArray(p.allocations) && p.allocations.length > 0) {
        p.allocations.forEach((alloc: any) => {
          if (alloc.invoiceId && Number(alloc.amount) > 0) {
            try {
              invoiceService.recordPayment(alloc.invoiceId, Number(alloc.amount), p.method, p.note, {
                ...p,
                skipPaymentInsert: true,
              });
            } catch (err) {
              console.warn("[InvoiceContext] Error forwarding allocated payment to invoiceService:", err);
            }
          }
        });
      } else if (p.invoiceId && p.invoiceId !== "UNLINKED") {
        try {
          invoiceService.recordPayment(p.invoiceId, p.amount, p.method, p.note, {
            ...p,
            skipPaymentInsert: true,
          });
        } catch (err) {
          console.warn("[InvoiceContext] Error forwarding payment to invoiceService:", err);
        }
      }
    });

    // Sync insurance payments back to any linked claim so ClaimPaymentsTab shows the entry
    createdPayments.forEach((p: any) => {
      const pType = String(p.paymentType || "").toLowerCase();
      const isIns = pType === "insurance" || p.method === "insurance" || p.method === "credit";
      if (!isIns) return;
      const targetInvIds: string[] = Array.isArray(p.allocations) && p.allocations.length > 0
        ? p.allocations.map((a: any) => a.invoiceId).filter(Boolean)
        : p.invoiceId && p.invoiceId !== "UNLINKED"
        ? [p.invoiceId]
        : [];
      const allClaims = getStoredClaims();
      targetInvIds.forEach((invId) => {
        const inv = invoiceService.getInvoices().find((i) => i.id === invId);
        const claimIds = new Set<string>([
          ...(Array.isArray(inv?.claimIds) ? inv!.claimIds! : []),
        ]);
        allClaims.forEach((c) => {
          if (c.invoiceId === invId) claimIds.add(c.id);
        });
        claimIds.forEach((cid) => {
          const clm = allClaims.find((c) => c.id === cid);
          if (!clm) return;
          const amt = Array.isArray(p.allocations)
            ? Number(p.allocations.find((a: any) => a.invoiceId === invId)?.amount || p.amount || 0)
            : Number(p.amount || 0);
          if (amt > 0) {
            addClaimPayment(clm, {
              amount: amt,
              date: p.paymentDate || new Date().toISOString().slice(0, 10),
              utr: p.reference || undefined,
              method: p.method || "bank_transfer",
            });
            const received = paymentsReceived(getClaimPayments(clm.id));
            saveClaim({ ...clm, amountPaid: received });
          }
        });
      });
    });

    // Refresh live invoice state from invoiceService
    setInvoices(invoiceService.getInvoices());
  };

  const getPaymentsByInvoice = (invoiceId: string) => {
    try {
      const raw = localStorage.getItem("mantra_payments_v1");
      const storedList: Payment[] = raw ? migratePayments(JSON.parse(raw)) : [];
      const map = new Map<string, Payment>();
      payments.forEach((p) => map.set(p.id, p));
      storedList.forEach((p) => map.set(p.id, p));
      return Array.from(map.values()).filter(
        (p: any) =>
          p.invoiceId === invoiceId ||
          (Array.isArray(p.allocations) && p.allocations.some((a: any) => a.invoiceId === invoiceId)) ||
          (Array.isArray(p.refundAllocations) && p.refundAllocations.some((a: any) => a.invoiceId === invoiceId))
      );
    } catch {
      return payments.filter((p) => p.invoiceId === invoiceId);
    }
  };

  const getPaymentsByClient = (clientId: string) => {
    try {
      const raw = localStorage.getItem("mantra_payments_v1");
      const storedList: Payment[] = raw ? migratePayments(JSON.parse(raw)) : [];
      const map = new Map<string, Payment>();
      payments.forEach((p) => map.set(p.id, p));
      storedList.forEach((p) => map.set(p.id, p));
      return Array.from(map.values()).filter((p) => p.clientId === clientId);
    } catch {
      return payments.filter((p) => p.clientId === clientId);
    }
  };

  const voidInvoice = (invoiceId: string) => {
    invoiceService.voidInvoice(invoiceId);
  };

  const getInvoiceById = (invoiceId: string) => {
    return invoices.find((inv) => inv.id === invoiceId);
  };

  const getInvoicesByClient = (clientId: string) => {
    return invoices.filter((inv) => inv.clientId === clientId);
  };

  const saveReport = (report: Omit<ReportDefinition, "id" | "lastRun"> & { id?: string }): ReportDefinition => {
    const existing = report.id ? reports.find(r => r.id === report.id) : null;
    const newReport: ReportDefinition = {
      ...report,
      id: report.id || `rep-custom-${Date.now()}`,
      lastRun: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " " + new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    };
    setReports((prev) => existing ? prev.map(r => r.id === report.id ? newReport : r) : [newReport, ...prev]);
    return newReport;
  };

  const deleteReport = (reportId: string) => {
    setReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  const getReportData = (dataSource: ReportDataSource, filters?: Record<string, any>) => {
    switch (dataSource) {
      case "revenue": {
        const totalInvoiced = invoices.filter(i => i.status !== "void").reduce((sum, i) => sum + i.total, 0);
        const totalCollected = invoices.filter(i => i.status === "paid").reduce((sum, i) => sum + i.total, 0);
        const totalOutstanding = invoices.filter(i => i.status === "sent" || i.status === "viewed" || i.status === "overdue").reduce((sum, i) => sum + i.total, 0);
        const overdueCount = invoices.filter(i => i.status === "overdue").length;

        // Breakdown by service
        const serviceMap: Record<string, number> = {};
        invoices.filter(i => i.status !== "void").forEach(inv => {
          inv.lineItems.forEach(item => {
            const name = item.description || "General Service";
            serviceMap[name] = (serviceMap[name] || 0) + item.unitPrice * item.quantity;
          });
        });

        const serviceBreakdown = Object.entries(serviceMap).map(([name, val]) => ({
          name,
          value: Math.round(val),
        }));

        // Monthly trend (mock 4 months)
        const trendData = [
          { month: "May 2026", invoiced: 820, collected: 750 },
          { month: "Jun 2026", invoiced: 1150, collected: 1020 },
          { month: "Jul 2026", invoiced: 1480, collected: 1210 },
          { month: "Aug 2026", invoiced: Math.round(totalInvoiced), collected: Math.round(totalCollected) },
        ];

        return {
          kpis: [
            { label: "Total Invoiced", value: `${fmtMoney(totalInvoiced)}` },
            { label: "Total Collected", value: `${fmtMoney(totalCollected)}` },
            { label: "Outstanding Balance", value: `${fmtMoney(totalOutstanding)}` },
            { label: "Overdue Invoices", value: `${overdueCount}` },
          ],
          table: invoices.map(i => ({
            id: i.id,
            client: i.clientName,
            amount: `${fmtMoney(i.total)}`,
            status: i.status,
            dueDate: i.dueDate,
            created: i.createdAt.split("T")[0],
            source: i.createdBy === "system" ? "Automated Flow" : "Manual Entry",
          })),
          chartData: trendData,
          pieData: serviceBreakdown,
        };
      }
      case "calls": {
        return {
          kpis: [
            { label: "Total Calls", value: "248" },
            { label: "Avg Duration", value: "3m 42s" },
            { label: "Success Rate", value: "91.2%" },
            { label: "Total AI Cost", value: "$42.15" },
          ],
          table: [
            { id: "call-101", client: "Sarah Jenkins", duration: "4m 12s", sentiment: "Positive", status: "Completed", cost: "$0.45" },
            { id: "call-102", client: "Michael Chang", duration: "2m 30s", sentiment: "Neutral", status: "Completed", cost: "$0.28" },
            { id: "call-103", client: "Elena Rostova", duration: "5m 18s", sentiment: "Positive", status: "Completed", cost: "$0.58" },
            { id: "call-104", client: "David Miller", duration: "1m 45s", sentiment: "Negative", status: "Handoff", cost: "$0.20" },
          ],
          chartData: [
            { month: "Mon", calls: 42, success: 38 },
            { month: "Tue", calls: 56, success: 52 },
            { month: "Wed", calls: 63, success: 58 },
            { month: "Thu", calls: 49, success: 44 },
            { month: "Fri", calls: 38, success: 34 },
          ],
        };
      }
      case "appointments": {
        return {
          kpis: [
            { label: "Total Booked", value: "38" },
            { label: "Completed", value: "24" },
            { label: "Cancelled", value: "4" },
            { label: "No-Shows", value: "2" },
          ],
          table: [
            { id: "appt-1", service: "Initial Consultation", client: "James Wilson", provider: "John Smith", date: "2026-05-12", status: "Scheduled" },
            { id: "appt-2", service: "Follow-up Visit", client: "Emma Brown", provider: "Sarah Johnson", date: "2026-05-12", status: "Scheduled" },
            { id: "appt-3", service: "Dental Cleaning", client: "Oliver Davis", provider: "Dr. Robert Martinez", date: "2026-05-13", status: "Completed" },
          ],
          chartData: [
            { month: "Initial Consultation", count: 16 },
            { month: "Follow-up Visit", count: 12 },
            { month: "Dental Cleaning", count: 6 },
            { month: "X-Ray Imaging", count: 4 },
          ],
        };
      }
      case "clients": {
        return {
          kpis: [
            { label: "Total Clients", value: "42" },
            { label: "Active Deals", value: "18" },
            { label: "Conversion Rate", value: "64.5%" },
            { label: "Avg Lifetime Value", value: "$340" },
          ],
          table: [
            { client: "Sarah Jenkins", stage: "Scheduled", process: "Patient Intake", value: "$162.00", lastContact: "Today" },
            { client: "Michael Chang", stage: "Confirmed", process: "Appointment Scheduling", value: "$81.00", lastContact: "Yesterday" },
            { client: "Elena Rostova", stage: "Insurance Verification", process: "Patient Intake", value: "$108.00", lastContact: "3 days ago" },
          ],
          chartData: [
            { month: "Initial Contact", count: 14 },
            { month: "Verification", count: 10 },
            { month: "Intake Form", count: 8 },
            { month: "Scheduled", count: 10 },
          ],
        };
      }
      case "team": {
        return {
          kpis: [
            { label: "Active Members", value: "6" },
            { label: "Calls Handled", value: "184" },
            { label: "Appts Booked", value: "32" },
            { label: "Avg Resolution", value: "4m 10s" },
          ],
          table: [
            { member: "John Smith", role: "Senior Agent", calls: 48, appts: 12, rating: "4.9" },
            { member: "Sarah Johnson", role: "Agent", calls: 42, appts: 9, rating: "4.8" },
            { member: "Dr. Robert Martinez", role: "Practitioner", calls: 18, appts: 6, rating: "5.0" },
            { member: "Lisa Anderson", role: "Agent", calls: 36, appts: 5, rating: "4.7" },
          ],
          chartData: [
            { month: "John Smith", count: 48 },
            { month: "Sarah Johnson", count: 42 },
            { month: "Lisa Anderson", count: 36 },
            { month: "Dr. Martinez", count: 18 },
          ],
        };
      }
      case "messaging": {
        return {
          kpis: [
            { label: "Total Messages", value: "1,420" },
            { label: "WhatsApp Outbound", value: "980" },
            { label: "Bot Containment", value: "88.4%" },
            { label: "Human Takeovers", value: "12" },
          ],
          table: [
            { channel: "WhatsApp", total: "980", botHandled: "870", humanHandled: "110", avgTime: "1.2s" },
            { channel: "SMS", total: "310", botHandled: "290", humanHandled: "20", avgTime: "0.8s" },
            { channel: "Email", total: "130", botHandled: "100", humanHandled: "30", avgTime: "4.5s" },
          ],
          chartData: [
            { month: "Mon", messages: 240 },
            { month: "Tue", messages: 310 },
            { month: "Wed", messages: 380 },
            { month: "Thu", messages: 290 },
            { month: "Fri", messages: 200 },
          ],
        };
      }
      case "processes": {
        const procRows = MOCK_REPORT_ROWS.processes || [];
        const completedCount = procRows.filter((p) => p.status === "Completed").length;
        const pendingCount = procRows.filter((p) => p.status === "Pending").length;
        const failedCount = procRows.filter((p) => p.status === "Failed").length;
        const avgTimeInStage =
          procRows.reduce((sum, p) => sum + (p.timeInStage || 0), 0) / (procRows.length || 1);

        return {
          kpis: [
            { label: "Active Deals/Processes", value: `${procRows.length}` },
            { label: "Completed Rate", value: `${Math.round((completedCount / procRows.length) * 100)}%` },
            { label: "Pending Reviews", value: `${pendingCount}` },
            { label: "Avg Time in Stage", value: `${avgTimeInStage.toFixed(1)} days` },
          ],
          table: procRows.map((p) => ({
            id: p.id,
            client: p.client,
            process: p.process,
            stage: p.stage,
            status: p.status,
            timeInStage: `${p.timeInStage} days`,
            created: p.created,
            responsible: p.responsible,
          })),
          chartData: [
            { name: "Patient Intake", count: 4, total: 11.9 },
            { name: "Insurance Verify", count: 2, total: 8.1 },
            { name: "Appt Scheduling", count: 2, total: 5.2 },
            { name: "Follow-up Calls", count: 2, total: 0 },
          ],
        };
      }
      default:
        return { kpis: [], table: [], chartData: [] };
    }
  };

  const getReportRows = (dataSource: ReportDataSource): Record<string, any>[] => {
    if (dataSource === "revenue") {
      return invoices
        .filter((i) => i.status !== "void")
        .map((i) => ({
          id: i.id,
          client: i.clientName,
          amount: i.total,
          total: i.total,
          status: i.status,
          dueDate: i.dueDate,
          created: i.createdAt.split("T")[0],
          date: i.createdAt.split("T")[0],
          service: i.lineItems.map((l) => l.description).join(", ") || "General Service",
          paymentMode: i.paymentMode || "",
        }));
    }

    if (dataSource === "calls") {
      return (MOCK_REPORT_ROWS.calls || []).map((row) => {
        const isWorking =
          row.shift?.toLowerCase().includes("working") ||
          row.timeOfDay?.toLowerCase().includes("working") ||
          (row.time >= "09:00" && row.time <= "18:00");
        const shiftLabel = isWorking ? "Working Hours (9AM–6PM)" : "After Working Hours";
        return {
          ...row,
          shift: row.shift || shiftLabel,
          timeOfDay: row.timeOfDay || shiftLabel,
          durationBucket:
            row.durationBucket ||
            (row.duration < 60
              ? "< 1 Min"
              : row.duration <= 120
              ? "1–2 Mins"
              : row.duration <= 300
              ? "2–5 Mins"
              : "5+ Mins"),
        };
      });
    }

    if (dataSource === "clients") {
      const custom = getAllFields("client");
      const base = (MOCK_REPORT_ROWS.clients || []).map((row) => ({ ...row }));
      // Attach mock values for client custom registry fields (count-only dimension)
      custom.forEach((f, idx) => {
        if (f.key === "name" || f.key === "status" || f.key === "processes") return;
        base.forEach((row, i) => {
          row[f.key] = `${f.label} ${((i + idx) % 3) + 1}`;
        });
      });
      return base;
    }

    return (MOCK_REPORT_ROWS[dataSource] || []).map((row) => ({ ...row }));
  };

  return (
    <InvoiceContext.Provider
      value={{
        invoices,
        payments,
        clientCredits,
        getClientCredit,
        addClientCredit,
        useClientCredit,
        fieldRules,
        updateFieldRule,
        createInvoiceFromAppointment,
        updateInvoice,
        deleteInvoice,
        updateInvoiceStatus,
        sendInvoice,
        simulatePayment,
        recordPayment,
        getPaymentsByInvoice,
        getPaymentsByClient,
        voidInvoice,
        getInvoiceById,
        getInvoicesByClient,
        getReportData,
        getReportRows,
        reports,
        saveReport,
        deleteReport,
      }}
    >
      {children}
    </InvoiceContext.Provider>
  );
};

const FALLBACK_INVOICE_CONTEXT: InvoiceContextType = {
  invoices: [],
  payments: [],
  clientCredits: {},
  getClientCredit: () => 0,
  addClientCredit: () => {},
  useClientCredit: () => {},
  fieldRules: DEFAULT_FIELD_RULES,
  updateFieldRule: () => {},
  createInvoiceFromAppointment: () => ({} as ClientInvoice),
  updateInvoice: () => {},
  deleteInvoice: () => {},
  updateInvoiceStatus: () => {},
  sendInvoice: () => {},
  simulatePayment: () => {},
  recordPayment: () => {},
  getPaymentsByInvoice: () => [],
  getPaymentsByClient: () => [],
  voidInvoice: () => {},
  getInvoiceById: () => undefined,
  getInvoicesByClient: () => [],
  getReportData: () => ({ kpis: [], chartData: [] }),
  getReportRows: () => [],
  reports: [],
  saveReport: (report) => ({ ...report, id: "fallback" } as any),
  deleteReport: () => {},
};

export const useInvoices = (): InvoiceContextType => {
  const ctx = useContext(InvoiceContext);
  if (!ctx) {
    return FALLBACK_INVOICE_CONTEXT;
  }
  return ctx;
};
