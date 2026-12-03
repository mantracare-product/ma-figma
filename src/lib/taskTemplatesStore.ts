import { useState, useEffect, useCallback } from "react";
import type { TaskTemplate } from "../types/task";

const STORAGE_KEY = "ma_task_templates_v1";
const SYNC_EVENT = "ma_task_templates_updated";

const SEED_TASK_TEMPLATES: TaskTemplate[] = [
  {
    id: "tpl-task-1",
    title: "New Patient Insurance Eligibility Check",
    description:
      "Verify active coverage, copay, deductible, and prior authorization requirements before the scheduled appointment.",
    categoryId: "process-task-default",
    categoryName: "General Tasks",
    isImportant: true,
    scopeLevel: "admin",
    checklists: [
      {
        id: "tpl-chk-1",
        title: "Verification Steps",
        items: [
          {
            id: "tpl-item-1",
            text: "Confirm member ID and payer portal status",
            isCompleted: false,
            isImportant: false,
            description: "Check payer portal or clearinghouse eligibility response.",
          },
          {
            id: "tpl-item-2",
            text: "Document copay and deductible responsibility",
            isCompleted: false,
            isImportant: false,
          },
        ],
      },
    ],
    attachments: [],
    deadlineSettings: {
      useDefaultDeadline: true,
      defaultDeadlineValue: 2,
      defaultDeadlineUnit: "days",
      assigneeCanChangeDeadline: true,
      askReasonForChange: true,
      skipOffDay: true,
      timePlanningEnabled: true,
      timeTakenValue: 1,
      timeTakenUnit: "hour",
    },
    createdBy: {
      id: "admin-1",
      name: "Platform Administrator",
      role: "SuperAdmin",
    },
    createdAt: "2026-11-10T09:00:00.000Z",
    updatedAt: "2026-11-10T09:00:00.000Z",
  },
  {
    id: "tpl-task-2",
    title: "Quarterly HIPAA Compliance Review",
    description:
      "Complete quarterly access review, workstation security check, and staff training sign-offs.",
    categoryId: "process-task-compliance",
    categoryName: "Compliance & Credentialing",
    isImportant: false,
    scopeLevel: "admin",
    checklists: [
      {
        id: "tpl-chk-2",
        title: "Compliance Checklist",
        items: [
          {
            id: "tpl-item-3",
            text: "Audit user permissions and inactive accounts",
            isCompleted: false,
            isImportant: true,
          },
          {
            id: "tpl-item-4",
            text: "Confirm signed BAA records are up to date",
            isCompleted: false,
            isImportant: false,
          },
        ],
      },
    ],
    attachments: [],
    deadlineSettings: {
      useDefaultDeadline: true,
      defaultDeadlineValue: 5,
      defaultDeadlineUnit: "days",
      assigneeCanChangeDeadline: false,
      askReasonForChange: false,
      skipOffDay: true,
      timePlanningEnabled: true,
      timeTakenValue: 4,
      timeTakenUnit: "hour",
    },
    createdBy: {
      id: "admin-1",
      name: "Platform Administrator",
      role: "SuperAdmin",
    },
    createdAt: "2026-11-14T11:30:00.000Z",
    updatedAt: "2026-11-14T11:30:00.000Z",
  },
];

function readStoredTemplates(): TaskTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TASK_TEMPLATES));
      return SEED_TASK_TEMPLATES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_TASK_TEMPLATES;
  } catch {
    return SEED_TASK_TEMPLATES;
  }
}

function writeStoredTemplates(items: TaskTemplate[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function useTaskTemplates() {
  const [templates, setTemplates] = useState<TaskTemplate[]>(() => readStoredTemplates());

  useEffect(() => {
    const onSync = () => setTemplates(readStoredTemplates());
    window.addEventListener(SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const createTemplate = useCallback(
    (data: Omit<TaskTemplate, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: TaskTemplate = {
        ...data,
        id: `tpl-task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      };
      const next = [created, ...readStoredTemplates()];
      writeStoredTemplates(next);
      setTemplates(next);
      return created;
    },
    []
  );

  const updateTemplate = useCallback((id: string, patch: Partial<TaskTemplate>) => {
    const next = readStoredTemplates().map((tpl) =>
      tpl.id === id ? { ...tpl, ...patch, updatedAt: new Date().toISOString() } : tpl
    );
    writeStoredTemplates(next);
    setTemplates(next);
  }, []);

  const deleteTemplate = useCallback((id: string) => {
    const next = readStoredTemplates().filter((tpl) => tpl.id !== id);
    writeStoredTemplates(next);
    setTemplates(next);
  }, []);

  return {
    templates,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  };
}
