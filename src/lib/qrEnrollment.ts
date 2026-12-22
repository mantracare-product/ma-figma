import type { Client } from "./clientsStore";
import { getQRMappings, incrementQRScanCount, type ClientPortalQRCode } from "./clientPortalSettingsStore";
import { getStoredTasks, saveStoredTasks } from "./tasksStore";
import type { TaskEntity, TaskTemplate } from "../types/task";

const TEMPLATE_KEY = "ma_task_templates_v1";

function readTemplates(): TaskTemplate[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(TEMPLATE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface QREnrollmentResult {
  /** `processes` / `processStages` / `stage` to merge onto the single contact record. */
  clientPatch: Partial<Client> & { processStages: any[] };
  tasksCreated: TaskEntity[];
  workflowNames: string[];
}

/**
 * Enroll ONE contact into every workflow mapped on a QR code.
 *  - the contact record is created once by the caller; this returns the fields to merge on it
 *  - each workflow gets its own initial stage (`processStages`), `stage` shows the first one for older screens
 *  - each workflow's task templates are instantiated once per (contact, workflow, template); re-running is a no-op
 */
export function enrollContactFromQR(client: Pick<Client, "id" | "name">, qr: ClientPortalQRCode): QREnrollmentResult {
  const mappings = getQRMappings(qr);
  const templates = readTemplates();
  const existing = getStoredTasks();
  const already = new Set(existing.filter((t: any) => t.sourceQrId === qr.id && t.assignee?.clientId === client.id).map((t: any) => `${t.workflowId}::${t.templateId}`));
  const created: TaskEntity[] = [];
  const now = new Date().toISOString();

  const addTaskFromTemplate = (tid: string, workflowId: string, workflowName: string) => {
    const tpl = templates.find((t) => t.id === tid);
    if (!tpl || already.has(`${workflowId}::${tid}`)) return;
    already.add(`${workflowId}::${tid}`);
    const seq = existing.length + created.length + 1;
    const task: any = {
      id: `tsk-qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: `TSK-${1000 + seq}`,
      title: tpl.title,
      description: tpl.description,
      status: "pending",
      stageName: "Task Created",
      stageId: "task-stg-created",
      workflowId,
      workflowName,
      isImportant: tpl.isImportant,
      scopeLevel: "client",
      assignee: { scopeLevel: "client", clientId: client.id, clientName: client.name, assigneeName: client.name },
      creator: { id: "system", name: "Client Portal QR", role: "System" },
      createdAt: now,
      updatedAt: now,
      checklists: (tpl.checklists || []).map((c) => ({ ...c, id: `${c.id}-${Date.now()}`, items: c.items.map((i) => ({ ...i, isCompleted: false })) })),
      studioItems: tpl.studioItems,
      attachedForms: (tpl as any).attachedForms,
      observers: [],
      subtasks: [],
      attachments: tpl.attachments || [],
      deadlineSettings: tpl.deadlineSettings,
      timePlanning: tpl.timePlanning,
      sourceQrId: qr.id,
      templateId: tid,
    };
    created.push(task);
  };

  for (const m of mappings) {
    for (const tid of m.taskTemplateIds || []) {
      addTaskFromTemplate(tid, m.pipelineId, m.pipelineName);
    }
  }
  const primaryWf = mappings[0];
  for (const tid of qr.taskTemplateIds || []) {
    addTaskFromTemplate(tid, primaryWf?.pipelineId || "", primaryWf?.pipelineName || "");
  }
  if (created.length) saveStoredTasks([...created, ...existing]);
  incrementQRScanCount(qr.id);

  const processStages = mappings.map((m) => ({ processId: m.pipelineId, processName: m.pipelineName, stageId: m.stageId || "", stageName: m.stageName || "" }));
  const first = mappings[0];
  return {
    clientPatch: {
      processes: Array.from(new Set(mappings.map((m) => m.pipelineName))),
      stage: first ? `${first.pipelineName}: ${first.stageName || ""}` : undefined,
      processStages,
    } as any,
    tasksCreated: created,
    workflowNames: mappings.map((m) => m.pipelineName),
  };
}
