import { useState, useEffect, useCallback } from "react";
import {
  TaskEntity,
  TaskStatus,
  TaskChecklist,
  TaskChecklistItem,
  TaskObserver,
  TaskSubtask,
  TaskFileAttachment,
  TaskRecurrenceConfig,
  TaskTimePlanningConfig,
  TaskStudioItem,
  TaskStudioItemResource,
  TaskItemCompletion,
  TaskResponsiblePerson,
} from "../types/task";
import { addNotification } from "./notificationsStore";
import { recordAuditLog } from "./auditLogsStore";
import { addActivityEntry } from "./activityLog";
import { eventBus } from "./eventBus";
import { getPendingRequiredForms } from "./taskFormsStore";
import { toast } from "sonner";
import { checkPaymentStageGate, capturePaymentStageSnapshot } from "./paymentGate";

/** Returns the reason a task cannot be completed yet, or null. Shared by every completion path. */
export function getCompletionBlockReason(task: Pick<TaskEntity, "id" | "attachedForms" | "studioItems">): string | null {
  const pending = getPendingRequiredForms(task);
  if (pending.length === 0) return null;
  return `Submit the required form${pending.length === 1 ? "" : "s"} first: ${pending.map((f) => f.formName).join(", ")}`;
}

export const TASKS_STORAGE_KEY = "mantra_tasks_store";
export const TASKS_STORE_EVENT = "mantra-tasks-updated";
export const OVERDUE_NOTIFIED_STORAGE_KEY = "mantra_overdue_notified_tasks";

export function getNotifiedOverdueTaskIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(OVERDUE_NOTIFIED_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function saveNotifiedOverdueTaskId(taskId: string): void {
  if (typeof window === "undefined") return;
  try {
    const set = getNotifiedOverdueTaskIds();
    set.add(taskId);
    localStorage.setItem(OVERDUE_NOTIFIED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

export function checkAndNotifyOverdueTasks(): void {
  if (typeof window === "undefined") return;
  const tasks = getStoredTasks();
  const notifiedIds = getNotifiedOverdueTaskIds();
  const now = new Date();

  tasks.forEach((task) => {
    if (
      task.status === "completed" ||
      task.scopeLevel === "admin" ||
      task.taskType === "feature_nurture" ||
      notifiedIds.has(task.id)
    ) {
      return;
    }

    let isPastDeadline = false;
    if (task.deadlineDate) {
      const deadlineStr = task.deadlineTime
        ? `${task.deadlineDate}T${task.deadlineTime}`
        : `${task.deadlineDate}T23:59:59`;
      const deadlineDateObj = new Date(deadlineStr);
      if (!isNaN(deadlineDateObj.getTime()) && now > deadlineDateObj) {
        isPastDeadline = true;
      }
    } else if (task.deadline) {
      const lower = task.deadline.toLowerCase();
      if (lower.includes("yesterday")) {
        isPastDeadline = true;
      } else {
        const parsed = Date.parse(task.deadline);
        if (!isNaN(parsed) && now.getTime() > parsed) {
          isPastDeadline = true;
        }
      }
    }

    if (isPastDeadline) {
      saveNotifiedOverdueTaskId(task.id);
      const observersList = task.observers?.map((o) => o.name).join(", ");
      const assigneeName = task.assignee?.assigneeName || "Assignee";
      const notifyMessage = observersList
        ? `Task '${task.title}' assigned to ${assigneeName} is overdue. Observers notified: ${observersList}`
        : `Task '${task.title}' assigned to ${assigneeName} is past its planned deadline (${task.deadline || "Scheduled date"}).`;

      addNotification({
        type: "task",
        title: "Task Overdue Alert",
        message: notifyMessage,
        link: `/tasks/${task.id}`,
        module: "tasks",
        meta: { taskId: task.id, module: "tasks" },
      });
    }
  });
}

export const INITIAL_TASKS: TaskEntity[] = [
  {
    id: "tsk-form-demo",
    code: "TSK-100",
    title: "Collect intake details (form attached)",
    description: "Demo: this task has a required form. Mark as done stays blocked until it is submitted.",
    status: "pending",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: false,
    scopeLevel: "client",
    assignee: { scopeLevel: "client", assigneeName: "Dr. Alistair Mehta" },
    creator: { id: "usr-admin-1", name: "Super Admin", role: "Platform Administrator" },
    deadline: "Next week",
    createdAt: "2026-12-10 09:00 AM",
    updatedAt: "2026-12-10 09:00 AM",
    checklists: [],
    observers: [],
    subtasks: [],
    attachments: [],
    attachedForms: [
      { formId: 3, formName: "Support Request", required: true, order: 0 },
      { formId: 1, formName: "Contact Us", required: false, order: 1 },
    ],
  },
  {
    id: "tsk-001",
    code: "TSK-101",
    title: "Verify Patient Insurance Eligibility for Fasting Labs",
    description: "Coordinate with payer clearinghouse to verify coverage for upcoming fast-panel labs across oncology outpatient clients.",
    status: "in_progress",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: true,
    scopeLevel: "client",
    assignee: {
      scopeLevel: "client",
      assigneeName: "Dr. Alistair Mehta",
    },
    creator: {
      id: "usr-admin-1",
      name: "Super Admin",
      role: "Platform Administrator",
    },
    project: "Oncology Care Pathway",
    deadline: "Tomorrow, 5:00 PM",
    createdAt: "2026-11-04 09:30 AM",
    updatedAt: "2026-11-05 10:00 AM",
    checklists: [
      {
        id: "chk-1",
        title: "Eligibility Checklist",
        items: [
          { id: "item-1", text: "Pull active insurance ID and group number", isCompleted: true, isImportant: true },
          { id: "item-2", text: "Run clearinghouse 270/271 real-time eligibility inquiry", isCompleted: true, isImportant: false },
          { id: "item-3", text: "Confirm in-network coverage for CPT 80061 & 82947", isCompleted: false, isImportant: true },
          { id: "item-4", text: "Attach copay estimate to client portal profile", isCompleted: false, isImportant: false },
        ],
      },
    ],
    observers: [
      { id: "obs-1", name: "Elena Rostova", role: "Care Coordinator" },
      { id: "obs-2", name: "David Miller", role: "Billing Specialist" },
    ],
    subtasks: [],
    recurrence: {
      enabled: false,
      interval: 1,
      unit: "weeks",
      startDate: "2026-11-04",
      createAtTime: "09:00",
      deadlineOffsetDays: 2,
      stopRule: "never",
      skipWeekends: true,
    },
    timePlanning: {
      startDate: "2026-11-04",
      dueDate: "2026-11-06",
      durationDays: 2,
      assigneeCanEditDates: true,
      skipWeekends: true,
      useSubtaskDates: false,
    },
    attachments: [
      { id: "att-1", name: "Lab_CPT_Authorization_Sheet.pdf", size: "340 KB", type: "application/pdf", uploadedAt: "Yesterday" },
    ],
  },
  {
    id: "tsk-002",
    code: "TSK-102",
    title: "Quarterly Provider Credentialing & CAQH Audit",
    description: "Review provider credentials, state medical license expirations, and DEA renewal documents for all active clinic practitioners.",
    status: "in_progress",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-compliance",
    workflowName: "Compliance & Credentialing",
    isImportant: false,
    scopeLevel: "admin",
    assignee: {
      scopeLevel: "org_role",
      orgName: "Demo Mantra Care",
      roleName: "Clinical Director",
      adminScopeName: "Healthcare (5 industries, US)",
      assigneeName: "Clinical Director",
    },
    creator: {
      id: "usr-admin-1",
      name: "Super Admin",
      role: "Platform Administrator",
    },
    project: "Compliance & Governance",
    deadline: "Nov 15, 2026",
    createdAt: "2026-11-03 11:15 AM",
    updatedAt: "2026-11-03 11:15 AM",
    checklists: [
      {
        id: "chk-2-1",
        title: "License Documents",
        items: [
          { id: "item-2-1", text: "Pull CAQH attestations updated within last 120 days", isCompleted: false, isImportant: true },
          { id: "item-2-2", text: "Verify active malpractice insurance certificate", isCompleted: false, isImportant: false },
        ],
      },
    ],
    observers: [
      { id: "obs-3", name: "Sarah Johnson", role: "Practice Admin" },
    ],
    subtasks: [],
    recurrence: {
      enabled: true,
      interval: 3,
      unit: "months",
      startDate: "2026-11-01",
      createAtTime: "08:30",
      deadlineOffsetDays: 14,
      stopRule: "never",
      skipWeekends: true,
    },
    timePlanning: {
      startDate: "2026-11-03",
      dueDate: "2026-11-15",
      durationDays: 12,
      assigneeCanEditDates: true,
      skipWeekends: true,
      useSubtaskDates: false,
    },
    attachments: [],
  },
  {
    id: "tsk-003",
    code: "TSK-103",
    title: "Post-Consultation Physical Therapy Regimen Review",
    description: "Follow up with patient regarding lumbar flexion routine, verify pain score trajectory and update therapy plan notes.",
    status: "in_progress",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-followup",
    workflowName: "Patient Care Follow-up",
    isImportant: true,
    scopeLevel: "client",
    assignee: {
      scopeLevel: "client",
      clientId: "CL-001",
      clientName: "Sarah Johnson",
      assigneeName: "Sarah Johnson",
    },
    creator: {
      id: "usr-doc-1",
      name: "Dr. Alistair Mehta",
      role: "Lead Physician",
    },
    project: "Rehabilitation Protocol",
    deadline: "Friday, 4:00 PM",
    createdAt: "2026-11-02 02:00 PM",
    updatedAt: "2026-11-05 08:30 AM",
    checklists: [
      {
        id: "chk-3-1",
        title: "Follow-up Items",
        items: [
          { id: "it-3-1", text: "Complete Day 3 pain log via portal", isCompleted: true, isImportant: true },
          { id: "it-3-2", text: "Confirm tolerability of isometric exercises", isCompleted: true, isImportant: false },
          { id: "it-3-3", text: "Schedule 2-week in-clinic re-evaluation", isCompleted: false, isImportant: true },
        ],
      },
    ],
    observers: [
      { id: "obs-pt-1", name: "Marcus Vance", role: "Therapy Tech" },
    ],
    subtasks: [],
    recurrence: {
      enabled: false,
      interval: 1,
      unit: "weeks",
      startDate: "2026-11-02",
      createAtTime: "09:00",
      deadlineOffsetDays: 3,
      stopRule: "never",
      skipWeekends: true,
    },
    timePlanning: {
      startDate: "2026-11-02",
      dueDate: "2026-11-07",
      durationDays: 5,
      assigneeCanEditDates: false,
      skipWeekends: true,
      useSubtaskDates: false,
    },
    attachments: [
      { id: "att-pt-1", name: "Lumbar_Spine_Protocol_V2.pdf", size: "1.2 MB", type: "application/pdf", uploadedAt: "Nov 02" },
    ],
    isPage: true,
    htmlContent: `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 24px; color: #1e293b; background: #ffffff; line-height: 1.6; }
    .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; background: #eff6ff; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px; }
    h1 { margin: 0 0 6px 0; font-size: 20px; color: #0f172a; }
    p.lead { color: #64748b; font-size: 13px; margin: 0; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    .card-title { font-weight: 700; font-size: 13px; color: #334155; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.04em; }
    ol { margin: 0; padding-left: 20px; font-size: 13px; }
    li { margin-bottom: 6px; }
    .alert { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 12px; border-radius: 8px; font-size: 12px; font-weight: 500; }
  </style>
</head>
<body>
  <div class="header">
    <div class="badge">Clinical Care Protocol</div>
    <h1>Post-Consultation Physical Therapy Regimen</h1>
    <p class="lead">Personalized Lumbar Flexion & Spinal Stabilization Protocol for Sarah Johnson</p>
  </div>
  <div class="card">
    <div class="card-title">Daily Exercise Instructions</div>
    <ol>
      <li><strong>Pelvic Tilts:</strong> Perform 3 sets of 10 repetitions twice daily on a firm surface.</li>
      <li><strong>Knee-to-Chest Stretches:</strong> Hold each leg for 20 seconds; 3 repetitions per side.</li>
      <li><strong>Isometric Quad Sets:</strong> 10-second holds, 15 reps morning and evening.</li>
    </ol>
  </div>
  <div class="alert">
    <strong>Notice:</strong> Discontinue any movement that produces sharp radicular discomfort exceeding 4/10 on the VAS pain scale. Log all observations in your patient portal daily log.
  </div>
</body>
</html>`,
  },
  {
    id: "tsk-004",
    code: "TSK-104",
    title: "Complete Intake Medical History & HIPAA Consent",
    description: "Patient to review medication disclosures and electronically sign HIPAA privacy authorization form prior to intake session.",
    status: "deferred",
    stageName: "Task Overdue",
    stageId: "task-stg-overdue",
    workflowId: "process-task-compliance",
    workflowName: "Compliance & Credentialing",
    isImportant: false,
    scopeLevel: "portal",
    assignee: {
      scopeLevel: "contact",
      clientId: "CL-001",
      clientName: "Sarah Johnson",
      assigneeName: "Sarah Johnson",
    },
    creator: {
      id: "usr-sys-1",
      name: "Automated Intake System",
      role: "System Bot",
    },
    project: "Patient Onboarding",
    deadline: "Nov 08, 2026",
    createdAt: "2026-11-01 10:00 AM",
    updatedAt: "2026-11-04 03:20 PM",
    checklists: [
      {
        id: "chk-portal-1",
        title: "Intake Requirements",
        items: [
          { id: "it-p1", text: "Verify primary care physician details", isCompleted: true, isImportant: false },
          { id: "it-p2", text: "Upload front and back photo of insurance card", isCompleted: true, isImportant: true },
          { id: "it-p3", text: "E-sign HIPAA disclosure agreement", isCompleted: false, isImportant: true },
        ],
      },
    ],
    observers: [
      { id: "obs-4", name: "Dr. Alistair Mehta", role: "Attending Clinician" },
    ],
    subtasks: [],
    timePlanning: {
      startDate: "2026-11-01",
      dueDate: "2026-11-08",
      durationDays: 7,
      assigneeCanEditDates: false,
      skipWeekends: false,
      useSubtaskDates: false,
    },
    attachments: [],
  },
  {
    id: "tsk-005",
    code: "TSK-105",
    title: "Automated Monthly Billing Reconciliation",
    description: "Reconcile Stripe payouts against internal ledger balances and flagged chargeback disputes.",
    status: "completed",
    stageName: "Task Completed",
    stageId: "task-stg-completed",
    workflowId: "process-task-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: false,
    scopeLevel: "admin",
    assignee: {
      scopeLevel: "org_role",
      orgName: "Demo Mantra Care",
      roleName: "Financial Analyst",
      adminScopeName: "All Industries & Countries",
      assigneeName: "Financial Analyst",
    },
    creator: {
      id: "usr-admin-1",
      name: "Super Admin",
      role: "Platform Administrator",
    },
    project: "Revenue Cycle",
    deadline: "Nov 03, 2026",
    createdAt: "2026-10-31 09:00 AM",
    updatedAt: "2026-11-03 04:00 PM",
    checklists: [
      {
        id: "chk-rec-1",
        title: "Reconciliation Steps",
        items: [
          { id: "it-r1", text: "Export monthly statement CSV from Stripe", isCompleted: true, isImportant: false },
          { id: "it-r2", text: "Match invoice IDs against QuickBooks ledger", isCompleted: true, isImportant: true },
          { id: "it-r3", text: "File dispute report for transaction #TX-9902", isCompleted: true, isImportant: false },
        ],
      },
    ],
    observers: [
      { id: "obs-5", name: "Elena Rostova", role: "Operations Lead" },
    ],
    subtasks: [],
    timePlanning: {
      startDate: "2026-10-31",
      dueDate: "2026-11-03",
      durationDays: 3,
      assigneeCanEditDates: true,
      skipWeekends: true,
      useSubtaskDates: false,
    },
    attachments: [],
  },
  {
    id: "tsk-009",
    code: "TSK-109",
    title: "Review Outpatient Lab Results & Critical Values for Oncology Cohort",
    description: "Review comprehensive metabolic panels, CBC with diff, and renal clearance markers for chemotherapy cycle 3 outpatients. Sign off on pending lab orders.",
    status: "in_progress",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: true,
    scopeLevel: "client",
    assignee: {
      scopeLevel: "client",
      assigneeName: "Dr. Alistair Mehta",
      roleName: "Lead Physician",
    },
    creator: {
      id: "usr-admin-1",
      name: "Super Admin",
      role: "Clinical Director",
    },
    project: "Oncology Care Pathway",
    deadline: "Today, 6:00 PM",
    deadlineDate: "2026-11-05",
    deadlineTime: "18:00",
    createdAt: "2026-11-05 08:00 AM",
    updatedAt: "2026-11-05 09:30 AM",
    checklists: [
      {
        id: "chk-9-1",
        title: "Lab Evaluation Steps",
        items: [
          { id: "it-9-1", text: "Review absolute neutrophil count (ANC) thresholds (>1500/mcL)", isCompleted: true, isImportant: true },
          { id: "it-9-2", text: "Confirm glomerular filtration rate (eGFR > 60 mL/min)", isCompleted: true, isImportant: false },
          { id: "it-9-3", text: "Electronically counter-sign pending LabCorp and Quest requisition orders", isCompleted: false, isImportant: true },
          { id: "it-9-4", text: "Send clinical notification to pharmacy team for infusion clearance", isCompleted: false, isImportant: false },
        ],
      },
    ],
    observers: [
      { id: "obs-6", name: "Elena Rostova", role: "Care Coordinator" },
    ],
    subtasks: [],
    attachments: [
      { id: "att-9-1", name: "Cohort_3_Lab_Panels_Merged.pdf", size: "480 KB", type: "application/pdf", uploadedAt: "Today 08:15 AM" },
    ],
  },
  {
    id: "tsk-010",
    code: "TSK-110",
    title: "Pre-Operative Clearance Documentation & Surgical Risk Assessment",
    description: "Review pre-op cardiac clearance notes, 12-lead ECG traces, and surgical consent documentation for upcoming elective arthroscopy.",
    status: "in_progress",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: false,
    scopeLevel: "client",
    assignee: {
      scopeLevel: "client",
      assigneeName: "Dr. Alistair Mehta",
      roleName: "Attending Clinician",
    },
    creator: {
      id: "usr-coord-1",
      name: "David Miller",
      role: "Surgical Coordinator",
    },
    project: "Pre-Op Surgical Clearance",
    deadline: "Tomorrow, 11:30 AM",
    deadlineDate: "2026-11-06",
    deadlineTime: "11:30",
    createdAt: "2026-11-04 02:15 PM",
    updatedAt: "2026-11-05 10:20 AM",
    checklists: [
      {
        id: "chk-10-1",
        title: "Pre-Op Clearance Items",
        items: [
          { id: "it-10-1", text: "Confirm ASA Physical Status classification (Class II)", isCompleted: true, isImportant: false },
          { id: "it-10-2", text: "Verify NPO protocol compliance guidelines communicated to patient", isCompleted: false, isImportant: true },
          { id: "it-10-3", text: "Sign off pre-anesthesia medication reconciliation sheet", isCompleted: false, isImportant: true },
        ],
      },
    ],
    observers: [
      { id: "obs-7", name: "David Miller", role: "Surgical Coordinator" },
    ],
    subtasks: [],
    attachments: [
      { id: "att-10-1", name: "12_Lead_ECG_Trace_Report.pdf", size: "1.1 MB", type: "application/pdf", uploadedAt: "Yesterday" },
    ],
  },
  {
    id: "tsk-011",
    code: "TSK-111",
    title: "Annual Peer Review & Medical Protocol Adherence Sign-off",
    description: "Complete peer chart reviews across 10 randomized patient cases and confirm alignment with current clinical practice guidelines.",
    status: "in_progress",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "process-task-compliance",
    workflowName: "Compliance & Credentialing",
    isImportant: false,
    scopeLevel: "client",
    assignee: {
      scopeLevel: "client",
      assigneeName: "Dr. Alistair Mehta",
      roleName: "Lead Physician",
    },
    creator: {
      id: "usr-admin-1",
      name: "Super Admin",
      role: "Chief Medical Officer",
    },
    project: "Quality & Compliance",
    deadline: "Nov 12, 2026",
    deadlineDate: "2026-11-12",
    deadlineTime: "17:00",
    createdAt: "2026-11-03 04:00 PM",
    updatedAt: "2026-11-05 11:00 AM",
    checklists: [
      {
        id: "chk-11-1",
        title: "Peer Review Checkpoints",
        items: [
          { id: "it-11-1", text: "Review charting compliance for 5 random acute care visits", isCompleted: true, isImportant: false },
          { id: "it-11-2", text: "Review prescription rationale and DEA schedule II audit logs", isCompleted: true, isImportant: true },
          { id: "it-11-3", text: "Submit signed QA/QI feedback summary to Medical Board", isCompleted: false, isImportant: true },
        ],
      },
    ],
    observers: [
      { id: "obs-8", name: "Elena Rostova", role: "Compliance Lead" },
    ],
    subtasks: [],
    attachments: [],
  },
  {
    id: "tsk-012",
    code: "TSK-112",
    title: "Telehealth Consultation Follow-up & Prescription Refill Requests",
    description: "Review and approve 4 pending e-prescriptions and triage 2 refill requests submitted via the patient companion portal.",
    status: "completed",
    stageName: "Task Completed",
    stageId: "task-stg-completed",
    workflowId: "process-task-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: true,
    scopeLevel: "client",
    assignee: {
      scopeLevel: "client",
      assigneeName: "Dr. Alistair Mehta",
      roleName: "Lead Physician",
    },
    creator: {
      id: "usr-sys-1",
      name: "Automated Intake System",
      role: "Portal Dispatcher",
    },
    project: "Patient Care Follow-up",
    deadline: "Nov 04, 2026",
    deadlineDate: "2026-11-04",
    deadlineTime: "16:00",
    createdAt: "2026-11-04 09:00 AM",
    updatedAt: "2026-11-04 03:45 PM",
    checklists: [
      {
        id: "chk-12-1",
        title: "Refill Protocol",
        items: [
          { id: "it-12-1", text: "Cross-reference blood pressure logs for Lisinopril refill", isCompleted: true, isImportant: true },
          { id: "it-12-2", text: "Transmit electronic refill order to CVS Pharmacy #4092", isCompleted: true, isImportant: true },
          { id: "it-12-3", text: "Send portal notification to patient confirming fulfillment", isCompleted: true, isImportant: false },
        ],
      },
    ],
    observers: [
      { id: "obs-9", name: "Elena Rostova", role: "Care Coordinator" },
    ],
    subtasks: [],
    attachments: [],
  },
];

interface DemoPopupSpec {
  id: string;
  code: string;
  title: string;
  description: string;
  surface: "client" | "portal";
  trigger: {
    event: "on_login" | "on_signup" | "on_page_visit" | "scheduled";
    pagePath?: string;
    scheduledAt?: string;
  };
  targetRole: string;
  isImportant?: boolean;
  scopeCategory?: string;
  observers?: Array<{ id: string; name: string; role: string }>;
  items: Array<{
    id: string;
    title: string;
    description: string;
    checklistId: string;
    checklistTitle: string;
    isImportant?: boolean;
    resource?: {
      type: "image" | "video" | "url";
      source?: "upload" | "url";
      value: string;
      name?: string;
    };
  }>;
}

function buildDemoPopupTask(spec: DemoPopupSpec): TaskEntity {
  const isPortal = spec.surface === "portal";
  const isAllUsers = spec.targetRole === "All Users" || spec.targetRole === "Client Portal";
  const respId = isPortal ? "all-portal-users" : isAllUsers ? "all-app-users" : `role-${spec.id}`;
  const respName = isAllUsers ? "All Users" : spec.targetRole;
  const scopeCat = spec.scopeCategory || "Healthcare";

  const checklistsMap = new Map<string, { id: string; title: string; items: any[] }>();
  spec.items.forEach((it) => {
    if (!checklistsMap.has(it.checklistId)) {
      checklistsMap.set(it.checklistId, { id: it.checklistId, title: it.checklistTitle, items: [] });
    }
    checklistsMap.get(it.checklistId)!.items.push({
      id: it.id,
      text: it.title,
      isCompleted: false,
      isImportant: Boolean(it.isImportant),
    });
  });

  return {
    id: spec.id,
    code: spec.code,
    title: spec.title,
    description: spec.description,
    taskType: "feature_nurture",
    nurture: {
      enabled: true,
      description: spec.description,
      status: "live",
      audience: [spec.surface],
      trigger: spec.trigger,
      popup: { maxShows: 3, gapDays: 1, stopOnStart: true, stopOnComplete: true },
    },
    creator: { id: "admin-1", name: "Platform Administrator", role: "SuperAdmin" },
    createdAt: "2026-11-30 09:00 AM",
    updatedAt: "2026-11-30 09:00 AM",
    status: "pending",
    stageName: "Task Created",
    stageId: "task-stg-created",
    workflowId: "wf-tasks-default",
    workflowName: "Clinical & Operational Tasks",
    isImportant: Boolean(spec.isImportant),
    scopeLevel: "admin",
    targetRole: spec.targetRole,
    scopingRules: [
      {
        id: `sc-${spec.id}`,
        industryCategory: scopeCat,
        industries: [],
        locations: [],
      },
    ],
    assignee: {
      scopeLevel: "org_role",
      assigneeName: respName,
      roleName: spec.targetRole,
      adminScopeName: scopeCat,
    },
    assignees: [
      {
        scopeLevel: "org_role",
        assigneeName: respName,
        roleName: spec.targetRole,
        adminScopeName: scopeCat,
      },
    ],
    responsiblePeople: [
      { id: respId, name: respName, role: spec.targetRole, type: "org_role", category: scopeCat },
    ],
    responsibleType: "org_role",
    studioItems: spec.items.map((it, idx) => ({
      id: it.id,
      title: it.title,
      description: it.description,
      checklistId: it.checklistId,
      checklistTitle: it.checklistTitle,
      resource: it.resource,
      isImportant: Boolean(it.isImportant),
      order: idx,
      completion: {},
    })),
    checklists: Array.from(checklistsMap.values()),
    observers: spec.observers || [],
    subtasks: [],
    attachments: [],
  };
}

const DEMO_MANAGEMENT_TASKS: TaskEntity[] = [
  buildDemoPopupTask({
    id: "tsk-demo-app-signup",
    code: "TSK-201",
    title: "Welcome to MantraAssist — Workspace Quickstart",
    description: "Complete these essential setup steps to configure your clinic workspace, telephony, and team.",
    surface: "client",
    trigger: { event: "on_signup" },
    targetRole: "All Users",
    isImportant: true,
    observers: [{ id: "obs-demo-1", name: "Dr. Alistair Mehta", role: "Lead Physician" }],
    items: [
      {
        id: "demo-201-1",
        title: "Watch the 2-minute workspace walkthrough",
        description: "See how AI Receptionist, Tasks, and Patient Portal work together.",
        checklistId: "chk-201-1",
        checklistTitle: "1. Organization Setup",
        isImportant: true,
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Workspace Walkthrough",
        },
      },
      {
        id: "demo-201-2",
        title: "Verify clinic hours & primary location",
        description: "Confirm your opening hours and address for automated patient booking.",
        checklistId: "chk-201-1",
        checklistTitle: "1. Organization Setup",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
          name: "Clinic Setup",
        },
      },
      {
        id: "demo-201-3",
        title: "Configure AI telephony & call routing",
        description: "Connect your clinic phone line so AI can answer and triage calls 24/7.",
        checklistId: "chk-201-2",
        checklistTitle: "2. Team & Telephony",
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Telephony Setup",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-telephony-setup",
    code: "TSK-200",
    title: "Setup AI Telephony & Call Routing",
    description: "Connect your clinic phone number and configure 24/7 AI call answering and escalation.",
    surface: "client",
    trigger: { event: "on_signup" },
    targetRole: "All Users",
    isImportant: true,
    observers: [{ id: "obs-demo-1", name: "Dr. Alistair Mehta", role: "Lead Physician" }],
    items: [
      {
        id: "demo-200-1",
        title: "Connect your primary phone number",
        description: "Provision a local or toll-free number or forward your existing clinic line.",
        checklistId: "chk-200-1",
        checklistTitle: "1. Phone Line",
        isImportant: true,
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Telephony Setup Guide",
        },
      },
      {
        id: "demo-200-2",
        title: "Configure greeting & after-hours routing",
        description: "Set your AI receptionist greeting, escalation rules, and voicemail fallback.",
        checklistId: "chk-200-1",
        checklistTitle: "1. Phone Line",
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Call Routing Walkthrough",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-login",
    code: "TSK-202",
    title: "What's New: AI Scribe & Smart Task Studio",
    description: "Explore the latest release designed to cut clinical documentation time in half.",
    surface: "client",
    trigger: { event: "on_login" },
    targetRole: "All Users",
    isImportant: true,
    observers: [{ id: "obs-demo-2", name: "Elena Rostova", role: "Care Coordinator" }],
    items: [
      {
        id: "demo-202-1",
        title: "Preview Smart Task Studio & Sequential Checklists",
        description: "Watch how guided checklists keep every team member aligned.",
        checklistId: "chk-202-1",
        checklistTitle: "Feature Highlights",
        isImportant: true,
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Feature Highlights Video",
        },
      },
      {
        id: "demo-202-2",
        title: "Review Clinical AI Scribe Templates",
        description: "One-click SOAP note generation directly from patient encounters.",
        checklistId: "chk-202-1",
        checklistTitle: "Feature Highlights",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80",
          name: "AI Scribe Preview",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-tasks",
    code: "TSK-203",
    title: "Mastering Sequential Checklists & Team Tasks",
    description: "Learn how to assign, track, and complete multi-step clinical workflows.",
    surface: "client",
    trigger: { event: "on_page_visit", pagePath: "/tasks" },
    targetRole: "All Users",
    items: [
      {
        id: "demo-203-1",
        title: "Create your first team checklist",
        description: "Group deliverables into clear sequential steps with attachments.",
        checklistId: "chk-203-1",
        checklistTitle: "Tasks Guide",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1200&q=80",
          name: "Tasks Workflow",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-clients",
    code: "TSK-204",
    title: "Patient Intake & Contact Directory Tour",
    description: "Manage patient demographics, insurance cards, and visit history in one view.",
    surface: "client",
    trigger: { event: "on_page_visit", pagePath: "/clients" },
    targetRole: "Lead Physician",
    items: [
      {
        id: "demo-204-1",
        title: "Explore unified patient profiles",
        description: "Access clinical notes, documents, and billing status from a single screen.",
        checklistId: "chk-204-1",
        checklistTitle: "Directory Essentials",
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Patient Directory Tour",
        },
      },
      {
        id: "demo-204-2",
        title: "Verify insurance & intake forms",
        description: "Automated eligibility checks run prior to every scheduled visit.",
        checklistId: "chk-204-1",
        checklistTitle: "Directory Essentials",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=1200&q=80",
          name: "Patient Intake",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-appointments",
    code: "TSK-205",
    title: "Automated Appointment Reminders & No-Show Prevention",
    description: "Reduce missed visits with SMS, WhatsApp, and voice confirmation workflows.",
    surface: "client",
    trigger: { event: "on_page_visit", pagePath: "/appointments" },
    targetRole: "All Users",
    items: [
      {
        id: "demo-205-1",
        title: "Enable 24-hour patient reminders",
        description: "Automatically confirm or reschedule upcoming clinic appointments.",
        checklistId: "chk-205-1",
        checklistTitle: "Scheduling Setup",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=1200&q=80",
          name: "Calendar Reminders",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-chats",
    code: "TSK-206",
    title: "Omnichannel Inbox: WhatsApp, SMS & Email Agents",
    description: "Respond to patient inquiries across every channel from one unified inbox.",
    surface: "client",
    trigger: { event: "on_page_visit", pagePath: "/chats" },
    targetRole: "All Users",
    items: [
      {
        id: "demo-206-1",
        title: "Test AI-assisted replies in Chats",
        description: "Draft accurate responses using your clinic knowledge base.",
        checklistId: "chk-206-1",
        checklistTitle: "Inbox Walkthrough",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
          name: "Omnichannel Inbox",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-scribe",
    code: "TSK-207",
    title: "AI Scribe Clinical Note Generation Guide",
    description: "Capture ambient consultations and export structured SOAP notes in seconds.",
    surface: "client",
    trigger: { event: "on_page_visit", pagePath: "/scribe" },
    targetRole: "Physician",
    items: [
      {
        id: "demo-207-1",
        title: "Record a sample encounter",
        description: "See real-time transcription and ICD-10 coding suggestions.",
        checklistId: "chk-207-1",
        checklistTitle: "AI Scribe Quickstart",
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "AI Scribe Demo",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-invoices",
    code: "TSK-208",
    title: "Smart Billing & Claims Reconciliation",
    description: "Track patient invoices, ERA postings, and pending insurance claims effortlessly.",
    surface: "client",
    trigger: { event: "on_page_visit", pagePath: "/invoices" },
    targetRole: "All Users",
    items: [
      {
        id: "demo-208-1",
        title: "Review automated invoice generation",
        description: "Send payment links directly to the patient portal.",
        checklistId: "chk-208-1",
        checklistTitle: "Billing Overview",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=80",
          name: "Billing & Invoices",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-app-scheduled",
    code: "TSK-209",
    title: "Q4 HIPAA & Compliance Readiness Checklist",
    description: "Scheduled quarterly audit for clinic staff permissions and data security.",
    surface: "client",
    trigger: { event: "scheduled", scheduledAt: "2026-11-01T09:00" },
    targetRole: "All Users",
    isImportant: true,
    items: [
      {
        id: "demo-209-1",
        title: "Audit active team roles & access logs",
        description: "Ensure only authorized personnel have access to PHI.",
        checklistId: "chk-209-1",
        checklistTitle: "Compliance Audit",
        isImportant: true,
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&q=80",
          name: "Security Audit",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-portal-login",
    code: "TSK-210",
    title: "Welcome to Your Patient Care Portal",
    description: "Everything you need for your upcoming visit, tasks, and care plan in one place.",
    surface: "portal",
    trigger: { event: "on_login" },
    targetRole: "Client Portal",
    isImportant: true,
    items: [
      {
        id: "demo-210-1",
        title: "Watch your 1-minute Patient Portal tour",
        description: "Learn how to view tasks, upload documents, and message your care team.",
        checklistId: "chk-210-1",
        checklistTitle: "1. Getting Started",
        isImportant: true,
        resource: {
          type: "video",
          source: "url",
          value: "https://youtu.be/211UG5b9swI",
          name: "Patient Portal Tour",
        },
      },
      {
        id: "demo-210-2",
        title: "Complete your pre-visit health questionnaire",
        description: "Helps your doctor prepare before your appointment.",
        checklistId: "chk-210-2",
        checklistTitle: "2. Pre-Visit Prep",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1200&q=80",
          name: "Pre-Visit Checklist",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-portal-tasks",
    code: "TSK-211",
    title: "How to Complete Your Care Tasks & Checklists",
    description: "Follow your care team's step-by-step instructions and mark each item done.",
    surface: "portal",
    trigger: { event: "on_page_visit", pagePath: "/patient/tasks" },
    targetRole: "Client Portal",
    items: [
      {
        id: "demo-211-1",
        title: "Review each care step in order",
        description: "Completed steps automatically notify your clinical care coordinator.",
        checklistId: "chk-211-1",
        checklistTitle: "Care Tasks Guide",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=1200&q=80",
          name: "Patient Care Tasks",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-portal-book",
    code: "TSK-212",
    title: "Online Appointment Booking & Check-In Guide",
    description: "Schedule your visit or check in from your phone before arriving at the clinic.",
    surface: "portal",
    trigger: { event: "on_page_visit", pagePath: "/patient/book" },
    targetRole: "Client Portal",
    items: [
      {
        id: "demo-212-1",
        title: "Choose your preferred provider & time slot",
        description: "Instant confirmation with calendar reminders.",
        checklistId: "chk-212-1",
        checklistTitle: "Booking Guide",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
          name: "Online Booking",
        },
      },
    ],
  }),
  buildDemoPopupTask({
    id: "tsk-demo-portal-bill",
    code: "TSK-213",
    title: "Viewing Statements & Making Online Payments",
    description: "View itemized visit statements and pay securely online anytime.",
    surface: "portal",
    trigger: { event: "on_page_visit", pagePath: "/patient/bill" },
    targetRole: "Client Portal",
    items: [
      {
        id: "demo-213-1",
        title: "Download statements or pay via card/UPI",
        description: "Receipts are saved automatically in your portal.",
        checklistId: "chk-213-1",
        checklistTitle: "Billing Help",
        resource: {
          type: "image",
          source: "url",
          value: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80",
          name: "Online Payments",
        },
      },
    ],
  }),
];

INITIAL_TASKS.unshift(...DEMO_MANAGEMENT_TASKS);

export function getPersonTaskProgress(task: TaskEntity, personIdOrName?: string) {
  const items = task.studioItems || [];
  if (items.length === 0) {
    const done = task.status === "completed";
    return { completed: 0, total: 0, percent: done ? 100 : 0, isFinished: done };
  }
  const key = (personIdOrName || task.responsiblePeople?.[0]?.id || task.responsiblePeople?.[0]?.name || "").toLowerCase().trim();
  const completed = items.filter((it) => {
    if (!it.completion) return false;
    if (!key) {
      return Object.values(it.completion).some((v) => v?.done);
    }
    for (const [k, v] of Object.entries(it.completion)) {
      if (k.toLowerCase().trim() === key && v?.done) return true;
    }
    return false;
  }).length;
  const total = items.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    completed,
    total,
    percent,
    isFinished: total > 0 && completed === total,
  };
}

export function getTaskOverallProgress(task: TaskEntity) {
  const people = (task.responsiblePeople && task.responsiblePeople.length > 0)
    ? task.responsiblePeople
    : [{
        id: task.assignee?.userId || task.assignee?.clientId || task.assignee?.assigneeName || "resp-1",
        name: task.assignee?.assigneeName || "Assignee",
        role: task.assignee?.roleName,
        type: (task.assignee?.scopeLevel === "contact" ? "contact" : "member") as "member" | "contact",
      }];
  const items = task.studioItems || [];
  const breakdown = people.map((p) => {
    const progById = getPersonTaskProgress(task, p.id);
    const progByName = p.name ? getPersonTaskProgress(task, p.name) : progById;
    const effectiveProg = progById.completed >= progByName.completed ? progById : progByName;
    return {
      person: p,
      completed: effectiveProg.completed,
      total: effectiveProg.total,
      percent: effectiveProg.percent,
      isFinished: effectiveProg.isFinished,
    };
  });

  const finishedCount = breakdown.filter((b) => b.isFinished).length;
  const totalPeople = people.length;
  const percent = totalPeople > 0 ? Math.round((finishedCount / totalPeople) * 100) : 0;
  return {
    finishedPeopleCount: finishedCount,
    totalPeopleCount: totalPeople,
    percent,
    isAllDone: totalPeople > 0 && finishedCount === totalPeople,
    breakdown,
  };
}

export function migrateTaskEntity(t: any): TaskEntity {
  let stageName = t.stageName;
  let stageId = t.stageId;
  if (!stageName) {
    if (t.status === "completed") {
      stageName = "Task Completed";
      stageId = "task-stg-completed";
    } else if (t.status === "deferred") {
      stageName = "Task Overdue";
      stageId = "task-stg-overdue";
    } else {
      stageName = "Task Created";
      stageId = "task-stg-created";
    }
  }

  // 1. Migrate / Resolve Responsible People
  let responsiblePeople: TaskResponsiblePerson[] = t.responsiblePeople || [];
  if (!responsiblePeople || responsiblePeople.length === 0) {
    if (t.assignees && t.assignees.length > 0) {
      responsiblePeople = t.assignees.map((a: any, idx: number) => ({
        id: a.userId || a.clientId || `resp-${idx}-${(a.assigneeName || "").toLowerCase().replace(/\s+/g, "-")}`,
        name: a.assigneeName || "Responsible Member",
        role: a.roleName,
        category: a.category,
        type: (a.scopeLevel === "contact" ? "contact" : "member") as "member" | "contact",
        avatar: a.assigneeAvatar,
      }));
    } else if (t.assignee) {
      responsiblePeople = [{
        id: t.assignee.userId || t.assignee.clientId || (t.assignee.assigneeName ? `resp-${t.assignee.assigneeName.toLowerCase().replace(/\s+/g, "-")}` : "resp-1"),
        name: t.assignee.assigneeName || "Responsible Member",
        role: t.assignee.roleName,
        category: t.assignee.category,
        type: (t.assignee.scopeLevel === "contact" ? "contact" : "member") as "member" | "contact",
        avatar: t.assignee.assigneeAvatar,
      }];
    }
  }

  // 2. Migrate / Construct Studio Items (Checklists + HTML Page Content)
  let studioItems: TaskStudioItem[] = Array.isArray(t.studioItems) ? t.studioItems : [];
  if (t.studioItems === undefined) {
    studioItems = [];

    // If task was configured with isPage & htmlContent, insert first item with HTML block resource
    if (t.htmlContent) {
      studioItems.push({
        id: `item-page-${t.id}`,
        title: "Clinical Document & Care Protocol",
        description: "Interactive HTML patient document",
        resource: {
          type: "html",
          value: t.htmlContent,
          name: "Care Protocol Document",
        },
        isImportant: true,
        order: 0,
        completion: {},
      });
    }

    // Convert existing checklists and their items into studio items
    if (t.checklists && t.checklists.length > 0) {
      t.checklists.forEach((chk: any, cIdx: number) => {
        chk.items?.forEach((it: any, iIdx: number) => {
          const compMap: Record<string, TaskItemCompletion> = {};
          if (it.isCompleted) {
            responsiblePeople.forEach((p) => {
              compMap[p.id] = { done: true, doneAt: t.updatedAt };
              if (p.name) compMap[p.name] = { done: true, doneAt: t.updatedAt };
            });
          }
          studioItems.push({
            id: it.id || `item-${cIdx}-${iIdx}`,
            title: it.text || `Item ${iIdx + 1}`,
            description: "",
            isImportant: !!it.isImportant,
            order: studioItems.length,
            completion: compMap,
          });
        });
      });
    }
  }

  // Ensure all items have completion object & order
  studioItems = studioItems.map((item, idx) => ({
    ...item,
    order: item.order !== undefined ? item.order : idx,
    completion: item.completion || {},
  }));

  const initialMatching = INITIAL_TASKS.find((init) => init.id === t.id);
  const observers = t.observers && t.observers.length > 0 ? t.observers : (initialMatching?.observers || []);
  const workflowId = t.workflowId || initialMatching?.workflowId || "process-task-default";
  const workflowName = t.workflowName || initialMatching?.workflowName || "Clinical & Operational Tasks";

  const assignee = {
    ...t.assignee,
    clientId: t.assignee?.clientId || initialMatching?.assignee?.clientId,
    clientName: t.assignee?.clientName || initialMatching?.assignee?.clientName,
    orgName: t.assignee?.orgName || initialMatching?.assignee?.orgName || (t.scopeLevel === "admin" ? "Demo Mantra Care" : undefined),
    adminScopeName: t.assignee?.adminScopeName || initialMatching?.assignee?.adminScopeName || (t.scopeLevel === "admin" ? "Healthcare Scope" : undefined),
  };

  const scopeLevel = t.scopeLevel || initialMatching?.scopeLevel || "client";

  const nurture =
    t.taskType === "feature_nurture" && t.nurture
      ? {
          ...t.nurture,
          audience:
            Array.isArray(t.nurture.audience) && t.nurture.audience.length > 0
              ? t.nurture.audience
              : ["client", "portal"],
        }
      : t.nurture;

  return {
    ...t,
    taskType: t.taskType || "standard",
    nurture,
    isPage: undefined, // Removed from active use per requirements
    subtasks: [],
    scopeLevel,
    assignee,
    workflowId,
    workflowName,
    observers,
    responsiblePeople,
    studioItems,
    stageName,
    stageId: stageId || (stageName === "Task Completed" ? "task-stg-completed" : stageName === "Task Overdue" ? "task-stg-overdue" : "task-stg-created"),
  };
}

export function getStoredTasks(): TaskEntity[] {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) {
      const migratedInit = INITIAL_TASKS.map((t) => migrateTaskEntity(t));
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(migratedInit));
      return migratedInit;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Automatically merge in any missing initial tasks
      const existingIds = new Set(parsed.map((t: any) => t.id));
      const missingInitial = INITIAL_TASKS.filter((init) => !existingIds.has(init.id));
      const combined = [...parsed, ...missingInitial];

      return combined.map((t: any) => migrateTaskEntity(t));
    }
    return INITIAL_TASKS.map((t) => migrateTaskEntity(t));
  } catch {
    return INITIAL_TASKS.map((t) => migrateTaskEntity(t));
  }
}

export function saveStoredTasks(tasks: TaskEntity[]): void {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // QuotaExceededError fallback: strip oversized inline base64 data URLs (>50KB) so the task still persists
    try {
      const compact = tasks.map((t) => ({
        ...t,
        attachments: (t.attachments || []).map((a) =>
          a.url && a.url.startsWith("data:") && a.url.length > 50000
            ? { ...a, url: "" }
            : a
        ),
        studioItems: (t.studioItems || []).map((si) =>
          si.resource?.value &&
          si.resource.value.startsWith("data:") &&
          si.resource.value.length > 50000
            ? { ...si, resource: { ...si.resource, value: "" } }
            : si
        ),
      }));
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(compact));
    } catch (err2) {
      console.error("Failed to persist tasks:", err2);
    }
  }
  window.dispatchEvent(new CustomEvent(TASKS_STORE_EVENT, { detail: tasks }));
  window.dispatchEvent(new Event("storage"));
}

export function useTasks() {
  const [tasks, setTasks] = useState<TaskEntity[]>(() => getStoredTasks());

  useEffect(() => {
    const handleUpdate = () => {
      setTasks(getStoredTasks());
    };
    window.addEventListener(TASKS_STORE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(TASKS_STORE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  // Periodic overdue task check (fires once per overdue task, every 60s)
  useEffect(() => {
    checkAndNotifyOverdueTasks();
    const interval = setInterval(checkAndNotifyOverdueTasks, 60000);
    return () => clearInterval(interval);
  }, []);

  const createMultipleTasks = useCallback(
    (tasksData: Array<Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">>) => {
      const current = getStoredTasks();
      const nowLocal = new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" });

      let maxNumber = current.reduce((max, t) => {
        const match = t.code?.match(/TSK-(\d+)/);
        if (match) {
          const num = parseInt(match[1], 10);
          return num > max ? num : max;
        }
        return max;
      }, 100);

      const timestamp = Date.now();
      const newTasks: TaskEntity[] = tasksData.map((data, idx) => {
        maxNumber += 1;
        const uniqueId = `tsk-${timestamp}-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
        const taskCode = `TSK-${maxNumber}`;

        const task: TaskEntity = {
          ...data,
          id: uniqueId,
          code: taskCode,
          createdAt: nowLocal,
          updatedAt: nowLocal,
        };

        // 1. In-app notification log
        addNotification({
          type: "task",
          title: "New Task Assigned",
          message: `${task.code}: ${task.title} assigned to ${task.assignee?.assigneeName || "Responsible Person"}`,
          link: `/${task.scopeLevel === "admin" ? "admin/tasks" : "tasks"}/${task.id}`,
          meta: { taskId: task.id },
        });

        // 2. Centralized Audit Log entry
        try {
          recordAuditLog({
            actorId: task.creator?.id || "admin-1",
            actorName: task.creator?.name || "Platform Administrator",
            actorEmail: task.creator?.id?.includes("@") ? task.creator.id : "admin@mantra.care",
            actorRole: task.creator?.role || "SuperAdmin",
            action: "created",
            module: "Tasks",
            entityType: "Task",
            entityId: task.id,
            targetName: `${task.code}: ${task.title} (${task.assignee?.assigneeName || "Responsible Person"})`,
            summary: `Created task ${task.code} assigned to ${task.assignee?.assigneeName || "Responsible Person"}`,
            after: task,
          });
        } catch {}

        // 3. Client Activity Log entry if assigned to contact/client
        try {
          const contactId =
            task.assignee?.clientId ||
            (task.assignee?.scopeLevel === "contact" ? task.assignee?.userId : undefined);
          if (contactId) {
            addActivityEntry({
              clientId: contactId,
              processId: task.workflowId || "task-flow",
              processName: task.workflowName || "Task Workflow",
              type: "task_assigned",
              status: "success",
              refId: task.id,
              direction: "outbound",
              details: {
                primary: `Task ${task.code}: ${task.title} assigned to ${task.assignee?.assigneeName}`,
                secondary: task.deadline ? `Deadline: ${task.deadline}` : undefined,
              },
            });
          }
        } catch {}

        return task;
      });

      const updated = [...newTasks, ...current];
      saveStoredTasks(updated);
      newTasks.forEach((task) => {
        void eventBus.emit("task.created", "task", task.id, task);
      });
      return newTasks;
    },
    []
  );

  const createTask = useCallback(
    (newTaskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">) => {
      const [created] = createMultipleTasks([newTaskData]);
      return created;
    },
    [createMultipleTasks]
  );

  const updateTask = useCallback((id: string, patch: Partial<TaskEntity>) => {
    const current = getStoredTasks();
    if (patch.status === "completed") {
      const target = current.find((t) => t.id === id);
      const reason = target && target.status !== "completed" ? getCompletionBlockReason(target) : null;
      if (reason) {
        toast.error(reason);
        return;
      }
    }
    let updatedTask: TaskEntity | undefined;
    const updated = current.map((t) => {
      if (t.id === id) {
        if (patch.assignee && patch.assignee.assigneeName !== t.assignee.assigneeName) {
          addNotification({
            type: "task",
            title: "Task Reassigned",
            message: `${t.code}: '${t.title}' reassigned to ${patch.assignee.assigneeName}`,
            link: `/${t.scopeLevel === "admin" ? "admin/tasks" : "tasks"}/${t.id}`,
            meta: { taskId: t.id },
          });
        }
        updatedTask = {
          ...t,
          ...patch,
          updatedAt: new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" }),
        };
        return updatedTask;
      }
      return t;
    });
    saveStoredTasks(updated);
    if (updatedTask) {
      void eventBus.emit("task.updated", "task", updatedTask.id, updatedTask);
    }
  }, []);

  const deleteTask = useCallback((id: string) => {
    const current = getStoredTasks();
    const updated = current.filter((t) => t.id !== id);
    saveStoredTasks(updated);
  }, []);

  const toggleTaskStatus = useCallback((id: string, newStatus: TaskStatus) => {
    const current = getStoredTasks();
    if (newStatus === "completed") {
      const target = current.find((t) => t.id === id);
      const reason = target && target.status !== "completed" ? getCompletionBlockReason(target) : null;
      if (reason) {
        toast.error(reason);
        return;
      }
    }
    let affectedTask: TaskEntity | undefined;
    const updated = current.map((t) => {
      if (t.id === id) {
        let stageName = t.stageName;
        let stageId = t.stageId;
        if (newStatus === "completed") {
          stageName = "Task Completed";
          stageId = "task-stg-completed";
        } else if (newStatus === "deferred") {
          stageName = "Task Overdue";
          stageId = "task-stg-overdue";
        }

        const items = (t.studioItems || []).map((it) => {
          const comp = { ...(it.completion || {}) };
          (t.responsiblePeople || []).forEach((p) => {
            comp[p.id] = { done: newStatus === "completed", doneAt: newStatus === "completed" ? new Date().toISOString() : undefined };
            if (p.name) comp[p.name] = { done: newStatus === "completed", doneAt: newStatus === "completed" ? new Date().toISOString() : undefined };
          });
          return { ...it, completion: comp };
        });

        affectedTask = {
          ...t,
          studioItems: items,
          status: newStatus,
          stageName,
          stageId,
          updatedAt: new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" }),
        };
        return affectedTask;
      }
      return t;
    });
    saveStoredTasks(updated);

    if (affectedTask) {
      void eventBus.emit("task.updated", "task", affectedTask.id, affectedTask);
    }

    if (affectedTask && newStatus === "completed") {
      addNotification({
        type: "task",
        title: "Task Completed",
        message: `${affectedTask.code}: '${affectedTask.title}' has been marked completed`,
        link: `/${affectedTask.scopeLevel === "admin" ? "admin/tasks" : "tasks"}/${affectedTask.id}`,
        module: "tasks",
        meta: { taskId: affectedTask.id, module: "tasks" },
      });
    }
  }, []);

  const updateTaskStage = useCallback((id: string, stageName: string, stageId?: string) => {
    const current = getStoredTasks();
    const targetTask = current.find((t) => t.id === id);
    if (targetTask) {
      const gate = checkPaymentStageGate({
        recordType: "task",
        recordId: id,
        processId: (targetTask as any).processId,
        fromStageId: targetTask.stageId || targetTask.stageName,
        toStageId: stageId || stageName,
        targetStageName: stageName,
      });
      if (!gate.allowed) {
        toast.error(gate.message || "Payment required before leaving Payment stage.");
        return;
      }
      if (stageId) {
        capturePaymentStageSnapshot("task", id, stageId);
      }
    }
    const normalized = stageName.toLowerCase();
    let nextStatus: TaskStatus = "in_progress";
    if (normalized.includes("completed") || normalized.includes("won")) {
      nextStatus = "completed";
    } else if (normalized.includes("overdue") || normalized.includes("lost")) {
      nextStatus = "deferred";
    } else if (normalized.includes("created")) {
      nextStatus = "pending";
    }

    if (nextStatus === "completed") {
      const target = current.find((t) => t.id === id);
      const reason = target && target.status !== "completed" ? getCompletionBlockReason(target) : null;
      if (reason) {
        toast.error(reason);
        return;
      }
    }

    let affectedTask: TaskEntity | undefined;
    const updated = current.map((t) => {
      if (t.id === id) {
        affectedTask = {
          ...t,
          stageName,
          stageId: stageId || t.stageId,
          status: nextStatus,
          updatedAt: new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" }),
        };
        return affectedTask;
      }
      return t;
    });
    saveStoredTasks(updated);

    if (affectedTask) {
      void eventBus.emit("task.updated", "task", affectedTask.id, affectedTask);
      if (nextStatus === "completed") {
        addNotification({
          type: "task",
          title: "Task Completed",
          message: `${affectedTask.code}: '${affectedTask.title}' moved to ${stageName}`,
          link: `/${affectedTask.scopeLevel === "admin" ? "admin/tasks" : "tasks"}/${affectedTask.id}`,
          module: "tasks",
          meta: { taskId: affectedTask.id, module: "tasks" },
        });
      } else {
        addNotification({
          type: "task",
          title: "Task Stage Updated",
          message: `${affectedTask.code}: '${affectedTask.title}' is now in ${stageName}`,
          link: `/${affectedTask.scopeLevel === "admin" ? "admin/tasks" : "tasks"}/${affectedTask.id}`,
          module: "tasks",
          meta: { taskId: affectedTask.id, module: "tasks" },
        });
      }
    }
  }, []);

  const toggleChecklistItem = useCallback((taskId: string, checklistId: string, itemId: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        const nextChecklists = t.checklists.map((chk) => {
          if (chk.id === checklistId) {
            return {
              ...chk,
              items: chk.items.map((it) => (it.id === itemId ? { ...it, isCompleted: !it.isCompleted } : it)),
            };
          }
          return chk;
        });
        return {
          ...t,
          checklists: nextChecklists,
          updatedAt: new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" }),
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const toggleItemImportance = useCallback((taskId: string, checklistId: string, itemId: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        const nextChecklists = t.checklists.map((chk) => {
          if (chk.id === checklistId) {
            return {
              ...chk,
              items: chk.items.map((it) => (it.id === itemId ? { ...it, isImportant: !it.isImportant } : it)),
            };
          }
          return chk;
        });
        return {
          ...t,
          checklists: nextChecklists,
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const addChecklistItem = useCallback((taskId: string, checklistId: string, text: string, isImportant = false) => {
    if (!text.trim()) return;
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        const nextChecklists = t.checklists.map((chk) => {
          if (chk.id === checklistId) {
            const newItem: TaskChecklistItem = {
              id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              text: text.trim(),
              isCompleted: false,
              isImportant,
            };
            return {
              ...chk,
              items: [...chk.items, newItem],
            };
          }
          return chk;
        });
        return {
          ...t,
          checklists: nextChecklists,
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const deleteChecklistItem = useCallback((taskId: string, checklistId: string, itemId: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        const nextChecklists = t.checklists.map((chk) => {
          if (chk.id === checklistId) {
            return {
              ...chk,
              items: chk.items.filter((it) => it.id !== itemId),
            };
          }
          return chk;
        });
        return {
          ...t,
          checklists: nextChecklists,
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const addChecklist = useCallback((taskId: string, title: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        const newChk: TaskChecklist = {
          id: `chk-${Date.now()}`,
          title: title.trim() || `Checklist ${t.checklists.length + 1}`,
          items: [],
        };
        return {
          ...t,
          checklists: [...t.checklists, newChk],
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const deleteChecklist = useCallback((taskId: string, checklistId: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          checklists: t.checklists.filter((chk) => chk.id !== checklistId),
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const addObserver = useCallback((taskId: string, observer: TaskObserver) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        if (t.observers.some((o) => o.id === observer.id || o.name === observer.name)) {
          return t;
        }
        return {
          ...t,
          observers: [...t.observers, observer],
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const removeObserver = useCallback((taskId: string, observerId: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          observers: t.observers.filter((o) => o.id !== observerId),
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const addSubtask = useCallback((taskId: string, title: string, assigneeName?: string, deadline?: string) => {
    if (!title.trim()) return;
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        const newSub: TaskSubtask = {
          id: `sub-${Date.now()}`,
          title: title.trim(),
          isCompleted: false,
          assigneeName,
          deadline,
        };
        return {
          ...t,
          subtasks: [...t.subtasks, newSub],
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    const current = getStoredTasks();
    const updated = current.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, isCompleted: !s.isCompleted } : s)),
        };
      }
      return t;
    });
    saveStoredTasks(updated);
  }, []);

  const toggleStudioItemCompletion = useCallback((
    taskId: string,
    itemId: string,
    personId: string,
    personName?: string
  ) => {
    const current = getStoredTasks();
    let affectedTask: TaskEntity | undefined;
    let didCompleteNow = false;

    const updated = current.map((t) => {
      if (t.id === taskId) {
        const items = (t.studioItems || []).map((it) => {
          if (it.id === itemId) {
            const comp = { ...(it.completion || {}) };
            const currentDone = !!(comp[personId]?.done || (personName && comp[personName]?.done));
            const nextDone = !currentDone;
            const entry = { done: nextDone, doneAt: nextDone ? new Date().toISOString() : undefined };
            comp[personId] = entry;
            if (personName) {
              comp[personName] = entry;
            }
            return {
              ...it,
              completion: comp,
            };
          }
          return it;
        });

        // Compute overall task completion
        const tempTask: TaskEntity = {
          ...t,
          studioItems: items,
        };
        const overall = getTaskOverallProgress(tempTask);
        let nextStatus = t.status;
        let nextStageName = t.stageName;
        let nextStageId = t.stageId;

        if (overall.isAllDone && t.status !== "completed") {
          nextStatus = "completed";
          nextStageName = "Task Completed";
          nextStageId = "task-stg-completed";
          didCompleteNow = true;
        } else if (!overall.isAllDone && t.status === "completed") {
          nextStatus = "in_progress";
          nextStageName = "Task Created";
          nextStageId = "task-stg-created";
        }

        affectedTask = {
          ...t,
          studioItems: items,
          status: nextStatus,
          stageName: nextStageName,
          stageId: nextStageId,
          updatedAt: new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" }),
        };
        return affectedTask;
      }
      return t;
    });

    saveStoredTasks(updated);

    if (affectedTask && didCompleteNow) {
      addNotification({
        type: "task",
        title: "Task Completed",
        message: `${affectedTask.code}: '${affectedTask.title}' completed by all responsible members!`,
        link: `/${affectedTask.scopeLevel === "admin" ? "admin/tasks" : "tasks"}/${affectedTask.id}`,
        module: "tasks",
        meta: { taskId: affectedTask.id, module: "tasks" },
      });
    }
  }, []);

  return {
    tasks,
    setTasks,
    createTask,
    createMultipleTasks,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStage,
    toggleChecklistItem,
    toggleItemImportance,
    addChecklistItem,
    deleteChecklistItem,
    addChecklist,
    deleteChecklist,
    addObserver,
    removeObserver,
    addSubtask,
    toggleSubtask,
    toggleStudioItemCompletion,
  };
}

