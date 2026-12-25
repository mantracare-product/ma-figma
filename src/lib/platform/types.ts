/**
 * Shared mock data model for numbers, calls, limits, integrations and tools.
 * Spec: docs/admin-number-limits-analytics.md (sections 6 to 9).
 * Frontend prototype only: there is no telephony backend behind any of this.
 */

export type NumberDirection = "Inbound" | "Outbound" | "Both";
export type Reputation = "Clean" | "Flagged";

export interface NumberLink {
  type: "agent" | "workflow";
  id: string;
  name: string;
}

export interface ReleaseRequest {
  status: "pending" | "rejected";
  reason: string;
  requestedAt: string;
  decisionReason?: string;
}

export interface NumberHistoryEntry {
  at: string;
  action: string;
  orgId?: string;
}

export interface PlatformNumber {
  id: string;
  number: string;
  country: string;
  provider: string;
  direction: NumberDirection;
  numberSource?: "default" | "custom";
  label?: string;
  priority?: number;
  active?: boolean;
  orgId: string | null;
  reputation: Reputation;
  inRotation: boolean;
  targetCountries: string[];
  links: NumberLink[];
  releaseRequest: ReleaseRequest | null;
  releasedAt: string | null;
  simulateReleaseFailure?: boolean;
  /** Telephony account the number belongs to. */
  accountId?: string;
  history: NumberHistoryEntry[];
}

export type CallStatus =
  | "Completed"
  | "No answer"
  | "Busy"
  | "Failed"
  | "In progress"
  | "Queued"
  | "Scheduled";

export interface PlatformCall {
  id: string;
  orgId: string;
  numberId: string;
  direction: "Inbound" | "Outbound";
  from: string;
  to: string;
  status: CallStatus;
  /** Set once the call has actually started (not for Queued or Scheduled). */
  startedAt: string | null;
  endedAt: string | null;
  queuedAt?: string;
  scheduledAt?: string;
  workflowId?: string;
  workflowStageId?: string;
  workflowStageName?: string;
  agentId?: string;
  overLimit: boolean;
}

export interface OrgLimits {
  concurrent: number;
  per10Min: number;
  per30Min: number;
  perDay: number;
  avgCallAlertSec: number;
}

export interface RotationSettings {
  enabled: boolean;
  autoReplace: boolean;
}

export interface DefaultNumberSettings {
  limits: OrgLimits;
  rotation: RotationSettings;
  priority: number;
  inRotation: boolean;
}

export interface IntegrationAccount {
  id: string;
  orgId: string;
  integrationId: string;
  label: string;
  status: "Connected" | "Error";
  connectedAt: string;
  lastSyncAt: string;
}

/**
 * PROTOTYPE ASSUMPTION: no integration in this product performs a real sync, so
 * these event names are mock definitions, not provider data. The three lead
 * types follow the statuses adLeadSourcesStore records (processed, skipped as
 * duplicate, failed); "imported" is its isImported flag. Call events are derived
 * from call records, never stored.
 */
export type IntegrationEventType =
  | "call_placed"
  | "call_received"
  | "message_sent"
  | "message_delivered"
  | "message_read"
  | "message_replied"
  | "message_failed"
  | "email_sent"
  | "email_received"
  | "email_bounced"
  | "records_synced"
  | "contacts_created"
  | "contacts_updated"
  | "sync_failed"
  | "appointments_synced"
  | "session_note_pushed"
  | "clients_synced"
  | "lead_processed"
  | "lead_skipped_duplicate"
  | "lead_failed";

export interface IntegrationEvent {
  id: string;
  orgId: string;
  integrationId: string;
  accountId: string;
  at: string;
  type: IntegrationEventType;
  status: "Success" | "Error";
  latencyMs?: number;
  message: string;
  /** Records covered by a sync event. */
  count?: number;
  /** Lead brought in by a past-leads import. */
  imported?: boolean;
}

export interface WorkflowTool {
  id: string;
  name: string;
  description: string;
}

export interface PlatformSnapshot {
  now: number;
  numbers: PlatformNumber[];
  calls: PlatformCall[];
  limits: Record<string, OrgLimits>;
  adminLimits: Record<string, OrgLimits>;
  rotation: Record<string, RotationSettings>;
  defaultSettings: DefaultNumberSettings;
  accounts: IntegrationAccount[];
  events: IntegrationEvent[];
  /** workflowId -> ids of the tools turned on. */
  workflowTools: Record<string, string[]>;
}
