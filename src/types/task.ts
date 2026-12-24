export type TaskStatus = "pending" | "in_progress" | "review" | "completed" | "deferred";

export type TaskScopeLevel = "admin" | "client" | "portal";

export type TaskType = "standard" | "feature_nurture";

export type NurtureSurface = "admin" | "client" | "portal";

export type NurtureTriggerEvent = "on_login" | "on_signup" | "on_page_visit" | "scheduled";

export interface TaskNurtureTrigger {
  event: NurtureTriggerEvent;
  pagePath?: string;
  scheduledAt?: string;
}

export interface TaskNurtureConfig {
  enabled?: boolean;
  description: string;
  status: "draft" | "live";
  audience: NurtureSurface[];
  trigger?: TaskNurtureTrigger;
  popup: {
    maxShows: number;
    gapDays: number;
    stopOnStart: boolean;
    stopOnComplete: boolean;
  };
}

export interface TaskAssigneeScope {
  scopeLevel: "admin" | "org" | "org_role" | "client" | "contact";
  adminScopeId?: string;
  adminScopeName?: string;
  orgId?: string;
  orgName?: string;
  roleId?: string;
  roleName?: string;
  clientId?: string;
  clientName?: string;
  userId?: string;
  assigneeName: string;
  assigneeAvatar?: string;
}

export type TaskStudioResourceType = "file" | "image" | "video" | "url" | "html" | "form";
export type TaskStudioResourceSource = "upload" | "url";

export interface TaskStudioItemResource {
  type: TaskStudioResourceType;
  source?: TaskStudioResourceSource;
  value: string; // URL, data URL, or HTML block string
  name?: string; // Filename or label
  size?: string; // Human readable size (e.g. "240 KB")
  mimeType?: string;
}

export interface TaskItemCompletion {
  done: boolean;
  doneAt?: string;
}

export interface TaskStudioItem {
  id: string;
  title: string;
  description?: string;
  checklistId?: string;
  checklistTitle?: string;
  resource?: TaskStudioItemResource;
  isImportant: boolean;
  order: number;
  completion?: Record<string, TaskItemCompletion>; // personId / personName -> { done, doneAt }
}

export interface TaskResponsiblePerson {
  id: string;
  name: string;
  role?: string;
  category?: string;
  type: "member" | "contact" | "org_role";
  avatar?: string;
  orgId?: string;
  orgName?: string;
}

export interface TaskChecklistItem {
  id: string;
  text: string;
  isCompleted: boolean;
  isImportant: boolean;
  description?: string;
  resource?: TaskStudioItemResource;
}

export interface TaskChecklist {
  id: string;
  title: string;
  items: TaskChecklistItem[];
}

export interface TaskObserver {
  id: string;
  name: string;
  role?: string;
  type?: "member" | "contact" | "org_role";
  avatar?: string;
  category?: string;
}

export interface TaskSubtask {
  id: string;
  title: string;
  isCompleted: boolean;
  assigneeName?: string;
  deadline?: string;
}

export interface TaskRecurrenceConfig {
  enabled: boolean;
  interval: number;
  unit: "days" | "weeks" | "months" | "years";
  startDate: string;
  createAtTime?: string;
  deadlineOffsetDays?: number;
  stopRule: "never" | "count" | "date";
  stopCount?: number;
  stopDate?: string;
  skipWeekends: boolean;
  skipOffDays?: boolean;
  weeklyOffDays?: string[];
  customOffDates?: string[];
}

export interface TaskTimePlanningConfig {
  startDate?: string;
  dueDate?: string;
  durationDays?: number;
  timeTakenValue?: number;
  timeTakenUnit?: "hour" | "day" | "week";
  assigneeCanEditDates: boolean;
  askReasonForChange?: boolean;
  defaultDeadlineValue?: number;
  defaultDeadlineUnit?: "hours" | "days" | "weeks";
  skipWeekends: boolean;
  skipOffDays?: boolean;
  weeklyOffDays?: string[];
  customOffDates?: string[];
  useSubtaskDates: boolean;
}

export interface TaskDeadlineSettings {
  useDefaultDeadline: boolean;
  defaultDeadlineValue: number;
  defaultDeadlineUnit: "hours" | "days" | "weeks";
  assigneeCanChangeDeadline: boolean;
  askReasonForChange: boolean;
  skipOffDay: boolean;
  timePlanningEnabled?: boolean;
  timeTakenValue?: number;
  timeTakenUnit?: "hour" | "day" | "week";
}

/** A Mantra Assist Form attached to a task or task template. `order` is display/fill order. */
export interface TaskAttachedForm {
  formId: number;
  formName: string;
  required: boolean;
  order: number;
}

export interface TaskTemplate {
  id: string;
  title: string;
  description: string;
  categoryId?: string;
  categoryName?: string;
  isImportant: boolean;
  scopeLevel: "admin" | "client";
  scopingRules?: any[];
  checklists: TaskChecklist[];
  studioItems?: TaskStudioItem[];
  attachedForms?: TaskAttachedForm[];
  attachments: TaskFileAttachment[];
  deadlineSettings?: TaskDeadlineSettings;
  timePlanning?: TaskTimePlanningConfig;
  recurrence?: TaskRecurrenceConfig;
  createdBy: {
    id: string;
    name: string;
    role?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TaskFileAttachment {
  id: string;
  name: string;
  size: string;
  type: string;
  uploadedAt: string;
  url?: string;
}

export interface TaskEntity {
  id: string;
  code: string;
  title: string;
  description: string;
  taskType?: TaskType;
  nurture?: TaskNurtureConfig;
  status: TaskStatus;
  stageId?: string;
  stageName?: string;
  workflowId?: string;
  workflowName?: string;
  isImportant: boolean;
  scopeLevel: TaskScopeLevel;
  assignee: TaskAssigneeScope;
  assignees?: TaskAssigneeScope[];
  responsiblePeople?: TaskResponsiblePerson[];
  responsibleType?: "team" | "contact" | "org_role";
  targetRole?: string;
  targetCategory?: string;
  targetOrgId?: string;
  targetOrgName?: string;
  studioItems?: TaskStudioItem[];
  attachedForms?: TaskAttachedForm[];
  /** set when a task was created from a QR registration */
  sourceQrId?: string;
  templateId?: string;
  storytelling?: string;
  creator: {
    id: string;
    name: string;
    role?: string;
  };
  project?: string;
  deadline?: string;
  deadlineDate?: string;
  deadlineTime?: string;
  deadlineSettings?: TaskDeadlineSettings;
  scopingRules?: any[];
  createdAt: string;
  updatedAt: string;
  checklists: TaskChecklist[];
  observers: TaskObserver[];
  subtasks: TaskSubtask[];
  parentTaskId?: string;
  recurrence?: TaskRecurrenceConfig;
  timePlanning?: TaskTimePlanningConfig;
  attachments: TaskFileAttachment[];
  department?: string;
  isPage?: boolean;
  htmlContent?: string;
}

