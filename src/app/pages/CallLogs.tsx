import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Search, Filter, Download, Phone, FileText, Play, Calendar, StopCircle, Settings as SettingsIcon, Eye, ChevronLeft, ChevronRight, ChevronDown, ChevronsLeft, ChevronsRight, AlertCircle, X, Pause, TrendingUp, Clock, GitBranch, RefreshCw, Zap, Star, Headphones, User, CheckCircle2, Volume2, Users, Target, Award, Brain, Shield, MessageSquare, Sparkles, ThumbsUp, ThumbsDown, Info, MoreVertical, Trash2, CalendarClock, Plus } from "lucide-react";
import { PiArrowSquareOutBold, PiArrowSquareInBold, PiPhoneIncoming, PiPhoneOutgoing } from "react-icons/pi";
import { Button } from "../components/ui/Button";
import { Tooltip } from "../components/ui/Tooltip";
import { Modal } from "../components/ui/Modal";
import { Drawer } from "../components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { toast } from "sonner";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { DataExportModal } from "../components/common/DataExportModal";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { InfoTooltip } from "../components/help/InfoTooltip";
import CallDetailDrawer from "../components/telephony/CallDetailDrawer";
import ScheduleCallDrawer, { ScheduleCallClientOption } from "../components/telephony/ScheduleCallDrawer";
import { useClients, type Client } from "../../lib/clientsStore";
import { getStoredCallLogs, PROCESS_LOGS_STORE_EVENT } from "../../lib/processLogsStore";
import { TableComponent, TableColumn, TableRowAction, TableBulkAction } from "../components/ui/TableComponent";
import CallAgentRulesView, { CallAgentFilter, getCallAgentCounts } from "../components/telephony/CallAgentRulesView";
import CallAgentDrawer from "../components/telephony/CallAgentDrawer";
import { useCallAgentStore, CallAgentRule } from "../../lib/callAgentStore";

interface CallLog {
  id: string;
  client: string;
  clientId: string;
  type: string;
  status: string;
  process: string;
  lastStage?: string;
  currentStage: string;
  duration: string;
  date: string;
  hasRecording: boolean;
  hasTranscript: boolean;
  hasScheduledCall: boolean;
  parentCallId?: string;
  childCallIds?: string[];
  relationshipReason?: "Call Trigger" | "Stage Change" | "Retry" | "Manual Trigger";
  // Call agent fields
  agentId?: string;
  agentName?: string;
  actions?: CallAction[];
  retryAttempt?: number;
  scheduledAt?: string;
  phone?: string;
}

type CallAction =
  | { type: "stage_update"; stage?: string }
  | { type: "appointment_booked"; appointmentId: string }
  | { type: "transfer_to_human" };



// Comprehensive call logs dataset (100 calls total)
// Distribution: 70 Outbound, 30 Inbound | 65 Completed, 20 Failed, 15 Pending
// All calls mapped to valid clients with correct process assignments
const initialCallLogs: (Omit<CallLog, "process"> & { process?: string })[] = [
  // Latest calls first (Apr 13-14)
  { id: "CALL-001", client: "Sarah Johnson", clientId: "CL-001", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "4:32", date: "2024-04-13 14:30", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-002", client: "Priya Sharma", clientId: "CL-013", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:45", date: "2024-04-13 13:15", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-003", client: "Ahmed Al-Mansoori", clientId: "CL-023", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Document Check", duration: "5:20", date: "2024-04-13 11:40", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-004", client: "Jennifer White", clientId: "CL-011", type: "Outbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "2:15", date: "2024-04-13 10:00", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-005", client: "Arjun Desai", clientId: "CL-018", type: "Outbound", status: "Pending", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "", date: "2024-04-13 09:30", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-006", client: "Charlotte Evans", clientId: "CL-029", type: "Outbound", status: "Completed", lastStage: "Document Check", currentStage: "Approval", duration: "6:10", date: "2024-04-13 08:15", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-007", client: "David Martinez", clientId: "CL-006", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:55", date: "2024-04-12 16:45", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-008", client: "Deepika Nair", clientId: "CL-021", type: "Outbound", status: "Completed", lastStage: "Slot Selection", currentStage: "Confirmation", duration: "2:30", date: "2024-04-12 15:20", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-009", client: "Youssef Said", clientId: "CL-027", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "4:48", date: "2024-04-12 14:10", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-010", client: "Michael Chen", clientId: "CL-002", type: "Outbound", status: "Failed", lastStage: "N/A", currentStage: "Initial Contact", duration: "0:00", date: "2024-04-12 13:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-011", client: "Priya Sharma", clientId: "CL-013", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "5:15", date: "2024-04-12 11:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-012", client: "Lisa Anderson", clientId: "CL-007", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "3:20", date: "2024-04-12 10:15", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-013", client: "Emily Davis", clientId: "CL-003", type: "Outbound", status: "Completed", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "4:05", date: "2024-04-11 16:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-014", client: "Rahul Patel", clientId: "CL-014", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "2:45", date: "2024-04-11 15:30", hasRecording: true, hasTranscript: false, hasScheduledCall: false },
  { id: "CALL-015", client: "James Taylor", clientId: "CL-008", type: "Outbound", status: "Completed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "3:35", date: "2024-04-11 14:20", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-016", client: "Kavya Iyer", clientId: "CL-019", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Document Check", duration: "5:50", date: "2024-04-11 13:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-017", client: "Omar Al-Rashid", clientId: "CL-025", type: "Outbound", status: "Pending", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "", date: "2024-04-11 11:45", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-018", client: "Ananya Reddy", clientId: "CL-015", type: "Outbound", status: "Completed", lastStage: "Payment Reminder", currentStage: "Issue Resolution", duration: "6:25", date: "2024-04-11 10:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-019", client: "Fatima Hassan", clientId: "CL-024", type: "Inbound", status: "Completed", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "4:18", date: "2024-04-10 16:40", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-020", client: "Amanda Clark", clientId: "CL-009", type: "Outbound", status: "Failed", lastStage: "Slot Selection", currentStage: "Confirmation", duration: "0:00", date: "2024-04-10 15:15", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-021", client: "Sarah Johnson", clientId: "CL-001", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "5:05", date: "2024-04-10 14:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-022", client: "Vikram Singh", clientId: "CL-016", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "2:55", date: "2024-04-10 13:30", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-023", client: "Jennifer White", clientId: "CL-011", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:40", date: "2024-04-10 12:10", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-024", client: "Robert Wilson", clientId: "CL-004", type: "Outbound", status: "Pending", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "", date: "2024-04-10 11:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-025", client: "Michael Chen", clientId: "CL-002", type: "Outbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "4:20", date: "2024-04-09 16:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-026", client: "Amanda Clark", clientId: "CL-009", type: "Outbound", status: "Completed", lastStage: "Slot Selection", currentStage: "Confirmation", duration: "3:15", date: "2024-04-09 15:00", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-027", client: "Oliver Thompson", clientId: "CL-028", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "5:45", date: "2024-04-09 14:20", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-028", client: "Rohan Kumar", clientId: "CL-020", type: "Outbound", status: "Failed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "0:00", date: "2024-04-09 13:10", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-029", client: "Vikram Singh", clientId: "CL-016", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "2:38", date: "2024-04-09 11:45", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-030", client: "Emily Davis", clientId: "CL-003", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "4:52", date: "2024-04-09 10:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-031", client: "Robert Wilson", clientId: "CL-004", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "3:25", date: "2024-04-08 16:15", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-032", client: "Rohan Kumar", clientId: "CL-020", type: "Inbound", status: "Completed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "5:30", date: "2024-04-08 15:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-033", client: "David Martinez", clientId: "CL-006", type: "Outbound", status: "Pending", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "", date: "2024-04-08 14:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-034", client: "Priya Sharma", clientId: "CL-013", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "0:00", date: "2024-04-08 12:30", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-035", client: "Matthew Lewis", clientId: "CL-012", type: "Outbound", status: "Completed", lastStage: "Document Check", currentStage: "Approval", duration: "4:45", date: "2024-04-08 11:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-036", client: "Ahmed Al-Mansoori", clientId: "CL-023", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "6:15", date: "2024-04-07 16:45", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-037", client: "Ananya Reddy", clientId: "CL-015", type: "Inbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "3:50", date: "2024-04-07 15:20", hasRecording: true, hasTranscript: false, hasScheduledCall: false },
  { id: "CALL-038", client: "Arjun Desai", clientId: "CL-018", type: "Outbound", status: "Completed", lastStage: "Payment Reminder", currentStage: "Issue Resolution", duration: "5:25", date: "2024-04-07 14:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-039", client: "Jennifer White", clientId: "CL-011", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "0:00", date: "2024-04-07 12:45", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-040", client: "Oliver Thompson", clientId: "CL-028", type: "Outbound", status: "Completed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "4:10", date: "2024-04-07 11:15", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-041", client: "Matthew Lewis", clientId: "CL-012", type: "Outbound", status: "Completed", lastStage: "Document Check", currentStage: "Approval", duration: "3:35", date: "2024-04-06 16:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-042", client: "Fatima Hassan", clientId: "CL-024", type: "Outbound", status: "Pending", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "", date: "2024-04-06 15:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-043", client: "Youssef Said", clientId: "CL-027", type: "Inbound", status: "Completed", lastStage: "Payment Reminder", currentStage: "Issue Resolution", duration: "5:50", date: "2024-04-06 14:20", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-044", client: "Lisa Anderson", clientId: "CL-007", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "2:40", date: "2024-04-06 13:00", hasRecording: true, hasTranscript: false, hasScheduledCall: false },
  { id: "CALL-045", client: "Deepika Nair", clientId: "CL-021", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "0:00", date: "2024-04-06 11:30", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-046", client: "Kavya Iyer", clientId: "CL-019", type: "Outbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "4:25", date: "2024-04-05 16:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-047", client: "Sarah Johnson", clientId: "CL-001", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "5:10", date: "2024-04-05 14:45", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-048", client: "Rahul Patel", clientId: "CL-014", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:15", date: "2024-04-05 13:20", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-049", client: "Emily Davis", clientId: "CL-003", type: "Outbound", status: "Completed", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "6:05", date: "2024-04-05 12:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-050", client: "Michael Chen", clientId: "CL-002", type: "Outbound", status: "Pending", lastStage: "N/A", currentStage: "Initial Contact", duration: "", date: "2024-04-05 10:30", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-051", client: "Priya Sharma", clientId: "CL-013", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "4:35", date: "2024-04-04 16:15", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-052", client: "Amanda Clark", clientId: "CL-009", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "0:00", date: "2024-04-04 15:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-053", client: "Vikram Singh", clientId: "CL-016", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "3:50", date: "2024-04-04 14:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-054", client: "James Taylor", clientId: "CL-008", type: "Outbound", status: "Completed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "2:45", date: "2024-04-04 12:30", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-055", client: "Omar Al-Rashid", clientId: "CL-025", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "5:20", date: "2024-04-04 11:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-056", client: "Charlotte Evans", clientId: "CL-029", type: "Outbound", status: "Completed", lastStage: "Document Check", currentStage: "Approval", duration: "4:50", date: "2024-04-03 16:45", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-057", client: "Arjun Desai", clientId: "CL-018", type: "Outbound", status: "Pending", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "", date: "2024-04-03 15:20", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-058", client: "David Martinez", clientId: "CL-006", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:25", date: "2024-04-03 14:00", hasRecording: true, hasTranscript: false, hasScheduledCall: false },
  { id: "CALL-059", client: "Ananya Reddy", clientId: "CL-015", type: "Outbound", status: "Completed", lastStage: "Payment Reminder", currentStage: "Issue Resolution", duration: "6:30", date: "2024-04-03 12:40", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-060", client: "Youssef Said", clientId: "CL-027", type: "Outbound", status: "Failed", lastStage: "N/A", currentStage: "Initial Contact", duration: "0:00", date: "2024-04-03 11:15", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-061", client: "Robert Wilson", clientId: "CL-004", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "5:05", date: "2024-04-02 16:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-062", client: "Deepika Nair", clientId: "CL-021", type: "Inbound", status: "Completed", lastStage: "Slot Selection", currentStage: "Confirmation", duration: "2:55", date: "2024-04-02 14:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-063", client: "Lisa Anderson", clientId: "CL-007", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "4:20", date: "2024-04-02 13:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-064", client: "Rohan Kumar", clientId: "CL-020", type: "Outbound", status: "Pending", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "", date: "2024-04-02 11:30", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-065", client: "Ahmed Al-Mansoori", clientId: "CL-023", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Document Check", duration: "5:45", date: "2024-04-02 10:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-066", client: "Fatima Hassan", clientId: "CL-024", type: "Outbound", status: "Failed", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "0:00", date: "2024-04-01 16:20", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-067", client: "Jennifer White", clientId: "CL-011", type: "Inbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "4:15", date: "2024-04-01 15:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-068", client: "Kavya Iyer", clientId: "CL-019", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Document Check", duration: "3:40", date: "2024-04-01 13:45", hasRecording: true, hasTranscript: false, hasScheduledCall: false },
  { id: "CALL-069", client: "Michael Chen", clientId: "CL-002", type: "Outbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "5:25", date: "2024-04-01 12:20", hasRecording: true, hasTranscript: true, hasScheduledCall: true },
  { id: "CALL-070", client: "Oliver Thompson", clientId: "CL-028", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "2:30", date: "2024-04-01 10:50", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-071", client: "Rahul Patel", clientId: "CL-014", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "4:05", date: "2024-03-31 16:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-072", client: "Emily Davis", clientId: "CL-003", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "6:20", date: "2024-03-31 15:10", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-073", client: "Sarah Johnson", clientId: "CL-001", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "0:00", date: "2024-03-31 14:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-074", client: "Vikram Singh", clientId: "CL-016", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "3:15", date: "2024-03-31 12:40", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-075", client: "Amanda Clark", clientId: "CL-009", type: "Outbound", status: "Pending", lastStage: "Slot Selection", currentStage: "Confirmation", duration: "", date: "2024-03-31 11:15", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-076", client: "James Taylor", clientId: "CL-008", type: "Outbound", status: "Completed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "5:35", date: "2024-03-30 16:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-077", client: "Priya Sharma", clientId: "CL-013", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "4:50", date: "2024-03-30 14:45", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-078", client: "Arjun Desai", clientId: "CL-018", type: "Outbound", status: "Failed", lastStage: "Payment Reminder", currentStage: "Issue Resolution", duration: "0:00", date: "2024-03-30 13:30", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-079", client: "David Martinez", clientId: "CL-006", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:45", date: "2024-03-30 12:00", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-080", client: "Ananya Reddy", clientId: "CL-015", type: "Outbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "2:20", date: "2024-03-30 10:30", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-081", client: "Youssef Said", clientId: "CL-027", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "5:15", date: "2024-03-29 16:20", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-082", client: "Matthew Lewis", clientId: "CL-012", type: "Outbound", status: "Pending", lastStage: "Document Check", currentStage: "Approval", duration: "", date: "2024-03-29 15:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-083", client: "Deepika Nair", clientId: "CL-021", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "4:30", date: "2024-03-29 13:45", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-084", client: "Charlotte Evans", clientId: "CL-029", type: "Outbound", status: "Completed", lastStage: "Document Check", currentStage: "Approval", duration: "6:05", date: "2024-03-29 12:20", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-085", client: "Lisa Anderson", clientId: "CL-007", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "0:00", date: "2024-03-29 10:50", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-086", client: "Ahmed Al-Mansoori", clientId: "CL-023", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "3:55", date: "2024-03-28 16:10", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-087", client: "Rohan Kumar", clientId: "CL-020", type: "Inbound", status: "Completed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "5:40", date: "2024-03-28 14:50", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-088", client: "Kavya Iyer", clientId: "CL-019", type: "Outbound", status: "Completed", lastStage: "N/A", currentStage: "Initial Contact", duration: "2:50", date: "2024-03-28 13:25", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-089", client: "Fatima Hassan", clientId: "CL-024", type: "Outbound", status: "Pending", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "", date: "2024-03-28 12:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-090", client: "Robert Wilson", clientId: "CL-004", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "4:25", date: "2024-03-28 10:35", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-091", client: "Oliver Thompson", clientId: "CL-028", type: "Outbound", status: "Failed", lastStage: "Insurance Verification", currentStage: "Schedule Appointment", duration: "0:00", date: "2024-03-27 16:00", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-092", client: "Jennifer White", clientId: "CL-011", type: "Inbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Payment Reminder", duration: "5:20", date: "2024-03-27 14:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-093", client: "Sarah Johnson", clientId: "CL-001", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "3:35", date: "2024-03-27 13:10", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-094", client: "Omar Al-Rashid", clientId: "CL-025", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "2:45", date: "2024-03-27 11:40", hasRecording: true, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-095", client: "Michael Chen", clientId: "CL-002", type: "Outbound", status: "Pending", lastStage: "N/A", currentStage: "Initial Contact", duration: "", date: "2024-03-27 10:15", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-096", client: "Rahul Patel", clientId: "CL-014", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Follow-up", duration: "6:10", date: "2024-03-26 16:30", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-097", client: "Arjun Desai", clientId: "CL-018", type: "Inbound", status: "Completed", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "4:45", date: "2024-03-26 15:05", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-098", client: "Vikram Singh", clientId: "CL-016", type: "Outbound", status: "Failed", lastStage: "Initial Contact", currentStage: "Slot Selection", duration: "0:00", date: "2024-03-26 13:40", hasRecording: false, hasTranscript: false, hasScheduledCall: true },
  { id: "CALL-099", client: "Emily Davis", clientId: "CL-003", type: "Outbound", status: "Completed", lastStage: "Follow-up", currentStage: "Billing Inquiry", duration: "5:30", date: "2024-03-26 12:15", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
  { id: "CALL-100", client: "Priya Sharma", clientId: "CL-013", type: "Outbound", status: "Completed", lastStage: "Initial Contact", currentStage: "Insurance Verification", duration: "3:20", date: "2024-03-26 10:45", hasRecording: true, hasTranscript: true, hasScheduledCall: false },
];

type MetricTone = "success" | "warning" | "neutral";

const metricToneStyles: Record<MetricTone, { bg: string; text: string }> = {
  success: { bg: "bg-emerald-50", text: "text-emerald-800" },
  warning: { bg: "bg-amber-50", text: "text-amber-800" },
  neutral: { bg: "bg-slate-50", text: "text-slate-900" },
};

function MetricTile({
  label,
  value,
  tone = "neutral",
  tooltip,
}: {
  label: string;
  value: string;
  phrase?: string;
  tone?: MetricTone;
  tooltip?: string;
}) {
  const { bg, text } = metricToneStyles[tone];
  const mutedLabel = tone === "neutral" ? "text-slate-500" : text;

  return (
    <div className={`min-w-0 rounded-xl p-3.5 ${bg} h-full flex flex-col justify-between`}>
      <div className="flex items-start justify-between gap-2 mb-1">
        <p
          className={`text-[11px] leading-snug ${mutedLabel}`}
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {label}
        </p>
        <Tooltip text={tooltip || label}>
          <Info className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 flex-shrink-0 cursor-help mt-0.5" />
        </Tooltip>
      </div>
      <p
        className="text-xl font-bold break-words leading-snug"
        style={{ fontFamily: "DM Sans, sans-serif" }}
      >
        <span className={text}>{value}</span>
      </p>
    </div>
  );
}

function MetricGroup({
  label,
  columns = 2,
  defaultOpen = true,
  children,
}: {
  label: string;
  columns?: 2 | 3;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between mb-2 group"
        aria-expanded={open}
      >
        <p
          className="text-[12px] text-slate-400 group-hover:text-slate-600 transition-colors"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {label}
        </p>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""
            }`}
        />
      </button>
      {open && (
        <div
          className={`grid gap-2.5 items-stretch ${columns === 3 ? "grid-cols-3" : "grid-cols-2"
            }`}
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

// ── Static section wrapper (no collapse) ─────────────────────────────────────
function MetricSection({
  label,
  columns = 2,
  children,
}: {
  label: string;
  columns?: 2 | 3;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p
        className="text-[12px] text-slate-400 mb-2"
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        {label}
      </p>
      <div
        className="grid gap-2.5 items-stretch"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {children}
      </div>
    </div>
  );
}

// ── Deterministic per-call metrics ───────────────────────────────────────────
interface CallReviewMetrics {
  // Outcome
  callOutcome: { value: string; tone: MetricTone; phrase: string };
  clientHappiness: { value: string; tone: MetricTone; phrase: string };
  howLong: { value: string; phrase: string };
  whatNext: { value: string; phrase: string };
  // Outcome & Disconnection
  disconnectReason: { value: string; phrase: string };
  bargeInCount: { value: string; phrase: string };
  toolFailure: { value: string; tone: MetricTone; phrase: string };
  loopDetected: { value: string; tone: MetricTone; phrase: string };
  // Sentiment arc
  sentimentStart: { value: string; tone: MetricTone; phrase: string };
  sentimentMid: { value: string; tone: MetricTone; phrase: string };
  sentimentEnd: { value: string; tone: MetricTone; phrase: string };
  // Talk-time
  aiSpokePercent: { value: string; phrase: string };
  longestStretch: { value: string; phrase: string };
  silencePercent: { value: string; phrase: string };
  warmthPercent: { value: string; phrase: string };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (Math.imul(h, 16777619) >>> 0);
  }
  return h;
}

function makePrng(seed: number) {
  // mulberry32
  let s = seed >>> 0;
  return function (): number {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

const SENTIMENT_OPTIONS: Array<{
  value: string;
  tone: MetricTone;
  phrases: string[];
}> = [
    { value: "Positive", tone: "success", phrases: ["Warm greeting", "Engaged and responsive", "Upbeat throughout", "Resolution confirmed"] },
    { value: "Neutral", tone: "neutral", phrases: ["Steady tone", "Clarifying details", "Matter-of-fact", "Calm and focused"] },
    { value: "Negative", tone: "warning", phrases: ["Sounded hesitant", "Signs of frustration", "Uncertain responses", "Needed reassurance"] },
  ];

function pickSentiment(rng: () => number) {
  const weights = [0.5, 0.35, 0.15]; // positive, neutral, negative
  const roll = rng();
  let cum = 0;
  for (let i = 0; i < weights.length; i++) {
    cum += weights[i];
    if (roll < cum) {
      const opt = SENTIMENT_OPTIONS[i];
      const phrase = opt.phrases[Math.floor(rng() * opt.phrases.length)];
      return { value: opt.value, tone: opt.tone as MetricTone, phrase };
    }
  }
  const opt = SENTIMENT_OPTIONS[1];
  return { value: opt.value, tone: opt.tone as MetricTone, phrase: opt.phrases[0] };
}

function getCallReviewMetrics(call: CallLog): CallReviewMetrics {
  const rng = makePrng(hashStr(call.id));
  const isCompleted = call.status === "Completed";

  // ── Outcome (real fields) ────────────────────────────────────────────────
  const callOutcome: CallReviewMetrics["callOutcome"] =
    call.status !== "Completed"
      ? { value: "No Outcome", tone: "neutral", phrase: call.status === "Failed" ? "Call did not connect" : "Call hasn't happened yet" }
      : call.lastStage && call.lastStage !== "N/A" && call.lastStage !== call.currentStage
        ? { value: "Stage Advanced", tone: "success", phrase: `${call.lastStage} → ${call.currentStage}` }
        : { value: "No Change", tone: "neutral", phrase: `Remained at ${call.currentStage}` };

  const rawDuration = call.duration;
  const noDuration = !rawDuration || rawDuration === "0:00";
  const howLong: CallReviewMetrics["howLong"] = noDuration
    ? { value: "—", phrase: "No duration recorded" }
    : { value: rawDuration, phrase: "Total call length" };

  // Generate a near-future follow-up date (seeded)
  const futureDays = Math.floor(randRange(rng, 3, 14));
  const baseDate = new Date("2024-04-15");
  baseDate.setDate(baseDate.getDate() + futureDays);
  const followUpLabel = baseDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  const whatNext: CallReviewMetrics["whatNext"] = call.hasScheduledCall
    ? { value: "Scheduled", phrase: `Follow-up on ${followUpLabel}` }
    : { value: "None", phrase: "No follow-up logged" };

  // ── Call Outcome & Disconnection ──────────────────────────────────────────
  const disconnectOptions = ["Caller Disconnected", "Completed Naturally", "No Answer", "Voicemail Detected"];
  const disconnectReason = isCompleted
    ? { value: disconnectOptions[Math.floor(rng() * disconnectOptions.length)], phrase: "How the call ended" }
    : { value: "—", phrase: "No data for this call" };

  const bargeIns = isCompleted ? Math.floor(randRange(rng, 0, 8)) : 0;
  const bargeInCount = isCompleted
    ? { value: `${bargeIns}`, phrase: bargeIns > 4 ? "Higher than usual — client interrupted often" : "Normal range" }
    : { value: "—", phrase: "No data for this call" };

  const hadToolFailure = isCompleted ? rng() < 0.15 : false;
  const toolFailure = isCompleted
    ? { value: hadToolFailure ? "Yes" : "No", tone: (hadToolFailure ? "warning" : "success") as MetricTone, phrase: hadToolFailure ? "An automated action failed mid-call" : "All automated actions succeeded" }
    : { value: "—", tone: "neutral" as MetricTone, phrase: "No data for this call" };

  const hadLoop = isCompleted ? rng() < 0.1 : false;
  const loopDetected = isCompleted
    ? { value: hadLoop ? "Yes" : "No", tone: (hadLoop ? "warning" : "success") as MetricTone, phrase: hadLoop ? "AI repeated itself during the call" : "No repetition detected" }
    : { value: "—", tone: "neutral" as MetricTone, phrase: "No data for this call" };

  // ── Happiness (randomised only for completed) ────────────────────────────
  const noData = { value: "—", tone: "neutral" as MetricTone, phrase: "No data for this call" };

  let clientHappiness: CallReviewMetrics["clientHappiness"];
  if (isCompleted) {
    const score = Math.round(randRange(rng, 3.0, 5.0) * 10) / 10;
    const tone: MetricTone = score >= 4.0 ? "success" : score >= 3.0 ? "neutral" : "warning";
    clientHappiness = { value: `${score.toFixed(1)} / 5`, tone, phrase: "Estimated from tone and words" };
  } else {
    clientHappiness = { ...noData };
  }

  // ── Sentiment arc ────────────────────────────────────────────────────────
  const sentimentStart = isCompleted ? pickSentiment(rng) : { ...noData };
  const sentimentMid = isCompleted ? pickSentiment(rng) : { ...noData };
  const sentimentEnd = isCompleted ? pickSentiment(rng) : { ...noData };

  // ── Talk-time ────────────────────────────────────────────────────────────
  let aiSpokePercent: CallReviewMetrics["aiSpokePercent"];
  let longestStretch: CallReviewMetrics["longestStretch"];
  let silencePercent: CallReviewMetrics["silencePercent"];
  let warmthPercent: CallReviewMetrics["warmthPercent"];

  if (isCompleted) {
    const ai = Math.round(randRange(rng, 40, 70));
    const stretch = Math.round(randRange(rng, 20, 60));
    const silence = Math.round(randRange(rng, 5, 25));
    const warmth = Math.round(randRange(rng, 40, 80));
    aiSpokePercent = { value: `${ai}%`, phrase: `${Math.round(ai / 100 * parseFloat(rawDuration || "4") * 60)}s of the call` };
    longestStretch = { value: `${stretch}s`, phrase: stretch < 40 ? "Short enough to stay natural" : "Slightly long for a single stretch" };
    silencePercent = { value: `${silence}%`, phrase: silence < 15 ? "Less than average" : "A normal amount of pause" };
    warmthPercent = { value: `${warmth}%`, phrase: warmth >= 60 ? "Friendly and empathetic" : "Fairly professional tone" };
  } else {
    aiSpokePercent = { value: "—", phrase: "No data for this call" };
    longestStretch = { value: "—", phrase: "No data for this call" };
    silencePercent = { value: "—", phrase: "No data for this call" };
    warmthPercent = { value: "—", phrase: "No data for this call" };
  }

  return {
    callOutcome, clientHappiness, howLong, whatNext,
    disconnectReason, bargeInCount, toolFailure, loopDetected,
    sentimentStart, sentimentMid, sentimentEnd,
    aiSpokePercent, longestStretch, silencePercent, warmthPercent,
  };
}

export function getSentimentSummary(m: CallReviewMetrics): string {
  if (m.sentimentStart.value === "—") return "No sentiment data available for this call.";
  const start = m.sentimentStart.value.toLowerCase();
  const mid = m.sentimentMid.value.toLowerCase();
  const end = m.sentimentEnd.value.toLowerCase();
  if (start === end && mid === start) {
    return `Maintained a steady ${start} tone throughout the call.`;
  }
  if (start === end) {
    return `Started ${start}, shifted to ${mid} mid-call, and returned to ${end}.`;
  }
  return `Started ${start}, shifted to ${mid}, and ended ${end}.`;
}

export interface UpdatedField {
  field: string;
  value: string;
}

export function getUpdatedFields(call: CallLog): UpdatedField[] {
  if (call.status !== "Completed") return [];
  const fields: UpdatedField[] = [];
  if (call.lastStage && call.lastStage !== "N/A" && call.lastStage !== call.currentStage) {
    fields.push({ field: "Stage", value: call.currentStage });
  }
  if (call.hasScheduledCall) {
    fields.push({ field: "Next Follow-up", value: "Scheduled" });
  }
  fields.push({ field: "Last Contact", value: call.date.split(" ")[0] });
  return fields;
}

export default function CallLogs() {
  const location = useLocation();
  const { clients } = useClients();

  // ── View toggle (All Calls | Agents), persisted in the URL as ?view=agents ──
  const [searchParams, setSearchParams] = useSearchParams();
  const activeView: "calls" | "agents" = searchParams.get("view") === "agents" ? "agents" : "calls";
  const [callDirectionTab, setCallDirectionTab] = useState<"Inbound" | "Outbound">("Inbound");

  // ── Call agents ──
  const { rules: callAgents, saveRule: saveCallAgent, deleteRule: deleteCallAgent } = useCallAgentStore();
  const [callAgentFilter, setCallAgentFilter] = useState<CallAgentFilter>("all");
  const [showCallAgentFilterDropdown, setShowCallAgentFilterDropdown] = useState(false);
  const [showCallAgentDrawer, setShowCallAgentDrawer] = useState(false);
  const [editingCallAgent, setEditingCallAgent] = useState<CallAgentRule | null>(null);
  const callAgentCounts = getCallAgentCounts(callAgents);
  const callAgentFilterLabel =
    callAgentFilter === "active"
      ? `Active (${callAgentCounts.active})`
      : callAgentFilter === "inbound"
        ? `Inbound (${callAgentCounts.inbound})`
        : callAgentFilter === "outbound"
          ? `Outbound (${callAgentCounts.outbound})`
          : `All Rules (${callAgentCounts.all})`;

  // Helper function to derive process from stage (defined before useState)
  const deriveProcessFromStage = (stage: string): string => {
    const stageToProcessMap: Record<string, string> = {
      'Insurance Verification': 'Patient Intake',
      'Insurance Verify': 'Patient Intake',
      'Schedule Appointment': 'Patient Intake',
      'Initial Contact': 'Patient Intake',
      'Follow-up': 'Follow-up Calls',
      'Post-Visit Check': 'Follow-up Calls',
      'Medication Reminder': 'Follow-up Calls',
      'Billing Inquiry': 'Payment Reminder',
      'Issue Resolution': 'Payment Reminder',
      'Payment Reminder': 'Payment Reminder',
      'Payment Notice': 'Payment Reminder',
      'Payment Collected': 'Payment Reminder',
      'Slot Selection': 'Appointment Scheduling',
      'Confirmation': 'Appointment Scheduling',
      'Document Check': 'Insurance Verification',
      'Verification': 'Insurance Verification',
      'Approval': 'Insurance Verification',
    };
    return stageToProcessMap[stage] || 'Patient Intake';
  };

  // Ensure all call logs have process field from central store
  const [callLogs, setCallLogs] = useState<CallLog[]>(() => {
    try {
      const stored = getStoredCallLogs();
      return stored.map(log => ({
        ...log,
        process: log.process || deriveProcessFromStage(log.currentStage)
      }));
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const handler = () => {
      try {
        const stored = getStoredCallLogs();
        setCallLogs(stored.map(log => ({
          ...log,
          process: log.process || deriveProcessFromStage(log.currentStage)
        })));
      } catch {}
    };

    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        handler();
      }
    };

    window.addEventListener(PROCESS_LOGS_STORE_EVENT, handler);
    window.addEventListener("storage", handler);
    window.addEventListener("focus", handler);
    document.addEventListener("visibilitychange", handleVisibility);

    let channel: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel("process_logs_broadcast_channel");
        channel.onmessage = handler;
      } catch (e) {
        console.warn("Failed to create BroadcastChannel in CallLogs:", e);
      }
    }

    return () => {
      window.removeEventListener(PROCESS_LOGS_STORE_EVENT, handler);
      window.removeEventListener("storage", handler);
      window.removeEventListener("focus", handler);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.close();
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");

  const handleViewChange = (view: string) => {
    if (view === activeView) return;
    setSearchQuery("");
    setShowCallAgentFilterDropdown(false);
    const next = new URLSearchParams(searchParams);
    if (view === "agents") next.set("view", "agents");
    else next.delete("view");
    setSearchParams(next, { replace: true });
  };
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showColumnToggle, setShowColumnToggle] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string | null>(null);
  const [showProcessesDropdown, setShowProcessesDropdown] = useState(false);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const scrollIntervalRef = useRef<number | null>(null);
  const [showScrollIndicator, setShowScrollIndicator] = useState(false);
  const [showScrollLeftIndicator, setShowScrollLeftIndicator] = useState(false);

  // Advanced search filter states
  const [selectedStages, setSelectedStages] = useState<string[]>(["Deal in progress"]);
  const [selectedResponsible, setSelectedResponsible] = useState<string[]>([]);
  const [showStageDropdown, setShowStageDropdown] = useState(false);
  const [showResponsibleDropdown, setShowResponsibleDropdown] = useState(false);
  const [createdOnFilter, setCreatedOnFilter] = useState("Any date");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");


  // Hamburger menu state
  const [openMenuCallId, setOpenMenuCallId] = useState<string | null>(null);

  // Add field modal states
  const [showAddFieldModal, setShowAddFieldModal] = useState(false);
  const [searchFieldQuery, setSearchFieldQuery] = useState("");
  const [visibleFields, setVisibleFields] = useState({
    name: true,
    responsiblePerson: true,
    stageGroup: true,
    comment: true,
    createdOn: true,
    callType: false,
    status: false,
    duration: false,
    client: false,
    phone: false,
    email: false,
    notes: false,
  });

  // Available processes
  const availableProcesses = [
    "Patient Intake",
    "Follow-up Calls",
    "Billing Support",
    "Appointment Scheduling",
    "Insurance Verification"
  ];

  const allAvailableFields = [
    { id: "name", label: "Name", category: "Call" },
    { id: "responsiblePerson", label: "Responsible person", category: "Call" },
    { id: "stageGroup", label: "Stage group", category: "Call" },
    { id: "comment", label: "Comment", category: "Call" },
    { id: "createdOn", label: "Created on", category: "Call" },
    { id: "callType", label: "Call type", category: "Call" },
    { id: "status", label: "Status", category: "Call" },
    { id: "duration", label: "Duration", category: "Call" },
    { id: "client", label: "Client name", category: "Client" },
    { id: "phone", label: "Phone", category: "Client" },
    { id: "email", label: "Email", category: "Client" },
    { id: "notes", label: "Notes", category: "Details" },
  ];

  const handleRestoreDefaultFields = () => {
    setSelectedStages(["Deal in progress"]);
    setSelectedResponsible([]);
    setCreatedOnFilter("Any date");
    setFilterStartDate("");
    setFilterEndDate("");
    setShowStageDropdown(false);
    setShowResponsibleDropdown(false);
    setVisibleFields({
      name: true,
      responsiblePerson: true,
      stageGroup: true,
      comment: true,
      createdOn: true,
      callType: false,
      status: false,
      duration: false,
      client: false,
      phone: false,
      email: false,
      notes: false,
    });
  };

  const handleApplyFields = () => {
    setShowAddFieldModal(false);
  };

  const toggleAllFields = (checked: boolean) => {
    const newVisibleFields = { ...visibleFields };
    Object.keys(newVisibleFields).forEach(key => {
      newVisibleFields[key as keyof typeof visibleFields] = checked;
    });
    setVisibleFields(newVisibleFields);
  };

  // Date range state
  const [activeDateRange, setActiveDateRange] = useState<"1M" | "2M" | "3M" | "Custom">("1M");
  const [showCustomDateModal, setShowCustomDateModal] = useState(false);
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  // Additional filter state
  const [callTypeFilter, setCallTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [visibleColumns, setVisibleColumns] = useState({
    callId: true,
    client: true,
    status: true,
    stage: true,
    duration: true,
    date: true,
  });

  // Client filter state
  const [activeClientFilter, setActiveClientFilter] = useState<string>("");
  const [activeClientId, setActiveClientId] = useState<string>("");
  const [showHelp, setShowHelp] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const totalRecords = 5380; // Mock total for demonstration

  // Team members and stages for filters
  const teamMembers = [
    "John Smith",
    "Sarah Johnson",
    "Michael Chen",
    "Emily Davis",
    "Robert Wilson",
    "Jessica Brown",
    "David Martinez",
    "Amanda Taylor",
  ];

  const stages = [
    "Initial Contact",
    "Insurance Verification",
    "Schedule Appointment",
    "Post-Visit Check",
    "Medication Reminder",
    "Billing Inquiry",
    "Follow-up",
    "Deal in progress",
    "Closed deal",
    "Test deal",
  ];

  // Comprehensive stage pipeline (for progress visualization) - matching /deals exactly
  const stagePipeline = [
    { id: 1, label: "Initial Contact", fullLabel: "Client Intake: Initial Contact", category: "Client Intake" },
    { id: 2, label: "Contacted", fullLabel: "Client Intake: Contacted", category: "Client Intake" },
    { id: 3, label: "Interested", fullLabel: "Client Intake: Interested", category: "Client Intake" },
    { id: 4, label: "Call Back Later", fullLabel: "Client Intake: Call Back Later", category: "Client Intake" },
    { id: 5, label: "Not Interested", fullLabel: "Client Intake: Not Interested", category: "Client Intake" },
    { id: 6, label: "Outreach", fullLabel: "Client Reactivation: Outreach", category: "Client Reactivation" },
    { id: 7, label: "Contacted", fullLabel: "Client Reactivation: Contacted", category: "Client Reactivation" },
    { id: 8, label: "Reactivated", fullLabel: "Client Reactivation: Reactivated", category: "Client Reactivation" },
    { id: 9, label: "Call Back Later", fullLabel: "Client Reactivation: Call Back Later", category: "Client Reactivation" },
    { id: 10, label: "Lost", fullLabel: "Client Reactivation: Lost", category: "Client Reactivation" },
  ];

  // Helper to get stage position from current stage name
  const getStagePosition = (stageName: string): number => {
    // Try to find exact match in pipeline
    const exactIndex = stagePipeline.findIndex(s => s.label === stageName);
    if (exactIndex !== -1) return exactIndex + 1;

    // Try to find partial match for legacy stage names
    const partialIndex = stagePipeline.findIndex(s =>
      s.label.toLowerCase().includes(stageName.toLowerCase())
    );
    if (partialIndex !== -1) return partialIndex + 1;

    // Default to position 1 if no match
    return 1;
  };

  // Helper to get category from stage name
  const getCategoryFromStage = (stageName: string): string => {
    // Direct category mapping for common stage names
    const stageToCategory: { [key: string]: string } = {
      "Initial Contact": "Client Intake",
      "Interested": "Client Intake",
      "Not Interested": "Client Intake",
      "Outreach": "Client Reactivation",
      "Reactivated": "Client Reactivation",
      "Lost": "Client Reactivation",
    };

    // Try direct mapping first
    if (stageToCategory[stageName]) {
      return stageToCategory[stageName];
    }

    // Try to find in pipeline
    const pipelineMatch = stagePipeline.find(s =>
      s.label === stageName || s.label.includes(stageName)
    );
    if (pipelineMatch) {
      return pipelineMatch.category;
    }

    // Default to first category
    return "Client Intake";
  };

  // Selection state
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  // Bulk action modals
  const [showTriggerCallsModal, setShowTriggerCallsModal] = useState(false);
  const [showCancelCallsModal, setShowCancelCallsModal] = useState(false);
  const [scheduleOption, setScheduleOption] = useState<"immediate" | "scheduled">("immediate");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");

  // Call Details Drawer
  const [showCallDetailsDrawer, setShowCallDetailsDrawer] = useState(false);
  const [selectedCallForDetails, setSelectedCallForDetails] = useState<CallLog | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<"summary" | "call-review" | "review">("summary");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [callFeedback, setCallFeedback] = useState("");
  const [isSavingFeedback, setIsSavingFeedback] = useState(false);

  // Schedule Call Drawer
  const [showScheduleCallDrawer, setShowScheduleCallDrawer] = useState(false);
  const [scClientSearch, setScClientSearch] = useState('');
  const [scSelectedClient, setScSelectedClient] = useState<Client | null>(null);
  const [scSelectedClients, setScSelectedClients] = useState<Client[]>([]);
  const [scAgentId, setScAgentId] = useState('');
  const [scSelectedProcess, setScSelectedProcess] = useState('');
  const [scSelectedStage, setScSelectedStage] = useState('');
  const [scCalendarMonth, setScCalendarMonth] = useState(() => new Date());
  const [scSelectedDate, setScSelectedDate] = useState<Date | null>(null);
  const [scHour, setScHour] = useState(() => new Date().getHours());
  const [scMinute, setScMinute] = useState(() => new Date().getMinutes());
  const [scIsScheduling, setScIsScheduling] = useState(false);

  // Process → Stages map for Schedule Call
  const processStagesMap: Record<string, string[]> = {
    'Patient Intake': ['Initial Contact', 'Insurance Verify', 'Schedule Appointment'],
    'Follow-up Calls': ['Post-Visit Check', 'Medication Reminder', 'Follow-up'],
    'Payment Reminder': ['Billing Inquiry', 'Issue Resolution', 'Payment Notice', 'Payment Collected'],
    'Appointment Scheduling': ['Slot Selection', 'Confirmation'],
    'Insurance Verification': ['Document Check', 'Verification', 'Approval'],
  };

  // Filtered clients for Schedule Call search
  const scFilteredClients = clients.filter(c =>
    scClientSearch.length > 0 &&
    (c.name.toLowerCase().includes(scClientSearch.toLowerCase()) ||
      c.email.toLowerCase().includes(scClientSearch.toLowerCase()) ||
      c.phone.includes(scClientSearch))
  );

  // Calendar helpers
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const scYear = scCalendarMonth.getFullYear();
  const scMonth = scCalendarMonth.getMonth();
  const scDaysInMonth = getDaysInMonth(scYear, scMonth);
  const scFirstDay = getFirstDayOfMonth(scYear, scMonth);
  const scMonthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handleScPrevMonth = () => setScCalendarMonth(new Date(scYear, scMonth - 1, 1));
  const handleScNextMonth = () => setScCalendarMonth(new Date(scYear, scMonth + 1, 1));

  const handleScSelectClient = (client: Client) => {
    setScSelectedClient(client);
    setScClientSearch('');
    // Clear process/stage — user must pick from the dropdown
    setScSelectedProcess('');
    setScSelectedStage('');
  };

  const handleScProcessChange = (process: string) => {
    setScSelectedProcess(process);
    const stages = processStagesMap[process] || [];
    setScSelectedStage(stages[0] || '');
  };

  const handleScheduleCall = () => {
    const targets = scSelectedClients.length > 0 ? scSelectedClients : scSelectedClient ? [scSelectedClient] : [];
    const agent = callAgents.find((a) => a.id === scAgentId && a.direction === "outbound");
    if (targets.length === 0 || !scSelectedDate || !agent) {
      toast.error('Please select clients, an agent and a date/time');
      return;
    }
    setScIsScheduling(true);
    setTimeout(() => {
      const dateStr = `${scSelectedDate.getFullYear()}-${String(scSelectedDate.getMonth() + 1).padStart(2, '0')}-${String(scSelectedDate.getDate()).padStart(2, '0')}`;
      const timeStr = `${String(scHour).padStart(2, '0')}:${String(scMinute).padStart(2, '0')}`;
      // One scheduled call per selected client, all with the chosen agent.
      const newCalls: CallLog[] = targets.map((client, idx) => ({
        id: `CALL-${Date.now()}-${idx}`,
        client: client.name,
        clientId: client.id,
        process: scSelectedProcess,
        lastStage: '',
        type: 'Outbound',
        status: 'Pending',
        currentStage: scSelectedStage || client.stage,
        duration: '',
        date: `${dateStr} ${timeStr}`,
        scheduledAt: `${dateStr} ${timeStr}`,
        agentId: agent.id,
        agentName: agent.name,
        hasRecording: false,
        hasTranscript: false,
        hasScheduledCall: true,
      }));
      setCallLogs(prev => [...newCalls, ...prev]);
      toast.success(
        targets.length === 1
          ? `Call scheduled for ${targets[0].name} on ${dateStr} at ${timeStr}`
          : `${targets.length} calls scheduled on ${dateStr} at ${timeStr}`
      );
      setScIsScheduling(false);
      setShowScheduleCallDrawer(false);
      setScSelectedClient(null);
      setScSelectedClients([]);
      setScAgentId('');
      setScSelectedProcess('');
      setScSelectedStage('');
      setScSelectedDate(null);
      setScCalendarMonth(new Date());
      setScHour(new Date().getHours());
      setScMinute(new Date().getMinutes());
    }, 900);
  };

  // Apply client filter from navigation state
  useEffect(() => {
    const state = location.state as { clientId?: string; clientName?: string; clientFilter?: string } | null;
    if (state?.clientId) {
      setActiveClientId(state.clientId);
      setActiveClientFilter(state.clientName || "");
    } else if (state?.clientFilter) {
      // Legacy support
      setActiveClientFilter(state.clientFilter);
    }
  }, [location.state]);

  const handleClearClientFilter = () => {
    setActiveClientFilter("");
    setActiveClientId("");
  };

  // Table scroll handlers (List View)
  const handleScrollRightMouseEnter = () => {
    let velocity = 0;
    const maxVelocity = 3;
    const acceleration = 0.15;

    const scroll = () => {
      if (tableScrollRef.current) {
        velocity = Math.min(velocity + acceleration, maxVelocity);
        tableScrollRef.current.scrollLeft += velocity;

        const { scrollWidth, clientWidth, scrollLeft } = tableScrollRef.current;
        if (scrollLeft >= scrollWidth - clientWidth) {
          if (scrollIntervalRef.current) {
            cancelAnimationFrame(scrollIntervalRef.current);
            scrollIntervalRef.current = null;
          }
          return;
        }

        scrollIntervalRef.current = requestAnimationFrame(scroll);
      }
    };

    scrollIntervalRef.current = requestAnimationFrame(scroll);
  };

  const handleScrollLeftMouseEnter = () => {
    let velocity = 0;
    const maxVelocity = 3;
    const acceleration = 0.15;

    const scroll = () => {
      if (tableScrollRef.current) {
        velocity = Math.min(velocity + acceleration, maxVelocity);
        tableScrollRef.current.scrollLeft -= velocity;

        if (tableScrollRef.current.scrollLeft <= 0) {
          if (scrollIntervalRef.current) {
            cancelAnimationFrame(scrollIntervalRef.current);
            scrollIntervalRef.current = null;
          }
          return;
        }

        scrollIntervalRef.current = requestAnimationFrame(scroll);
      }
    };

    scrollIntervalRef.current = requestAnimationFrame(scroll);
  };

  const handleScrollMouseLeave = () => {
    if (scrollIntervalRef.current) {
      cancelAnimationFrame(scrollIntervalRef.current);
      scrollIntervalRef.current = null;
    }
  };


  const handleDateRangeClick = (range: "1M" | "2M" | "3M" | "Custom") => {
    if (range === "Custom") {
      setShowCustomDateModal(true);
    } else {
      setActiveDateRange(range);
      toast.success(`Showing calls from last ${range.replace("M", " month")}${range !== "1M" ? "s" : ""}`);
    }
  };

  const handleApplyCustomDates = () => {
    if (!customStartDate || !customEndDate) {
      toast.error("Please select both start and end dates");
      return;
    }
    setActiveDateRange("Custom");
    setShowCustomDateModal(false);
    toast.success(`Custom date range applied: ${customStartDate} to ${customEndDate}`);
  };

  // Selection handlers
  const handleSelectAll = () => {
    const currentPageLogs = paginatedLogs.map((l) => l.id);
    if (currentPageLogs.every((id) => selectedRows.has(id))) {
      // Deselect all on current page
      setSelectedRows(new Set([...selectedRows].filter((id) => !currentPageLogs.includes(id))));
    } else {
      // Select all on current page
      setSelectedRows(new Set([...selectedRows, ...currentPageLogs]));
    }
  };

  const handleSelectRow = (id: string) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  const handleRowsPerPageChange = (newRowsPerPage: number) => {
    setRowsPerPage(newRowsPerPage);
    setCurrentPage(1); // Reset to first page
  };

  // Bulk actions
  const handleBulkTriggerCalls = () => {
    const count = selectedRows.size;
    if (scheduleOption === "immediate") {
      toast.success(`${count} call${count > 1 ? 's' : ''} triggered successfully`);
    } else {
      toast.success(`${count} call${count > 1 ? 's' : ''} scheduled for ${scheduledDate} at ${scheduledTime}`);
    }
    setSelectedRows(new Set());
    setShowTriggerCallsModal(false);
    setScheduleOption("immediate");
    setScheduledDate("");
    setScheduledTime("");
  };

  const handleBulkCancelCalls = () => {
    const count = selectedRows.size;
    // Update call logs to remove scheduled calls
    setCallLogs(
      callLogs.map((log) =>
        selectedRows.has(log.id) ? { ...log, hasScheduledCall: false } : log
      )
    );
    toast.success(`${count} scheduled call${count > 1 ? 's' : ''} cancelled successfully`);
    setSelectedRows(new Set());
    setShowCancelCallsModal(false);
  };

  const handleClearSelection = () => {
    setSelectedRows(new Set());
  };

  // Check if any selected rows have scheduled calls
  const hasScheduledCalls = [...selectedRows].some((id) => {
    const log = callLogs.find((l) => l.id === id);
    return log?.hasScheduledCall;
  });

  // ── Derived display values for the calls table ──
  const getCallPhone = (log: CallLog): string => {
    if (log.phone) return log.phone;
    const c = clients.find((cl) => cl.id === log.clientId);
    return c ? `${c.countryCode || ""} ${c.phone || ""}`.trim() : "—";
  };

  /**
   * The single direction resolver for this page (tabs, column set, retries, agent fallback, export).
   * 1. A stored "Inbound" / "Outbound" type wins.
   * 2. Otherwise the direction of the call's stored agent (by ID, then by name).
   * 3. Otherwise Inbound, which is also the agent shown for such records.
   */
  const getCallDirection = (log: CallLog): "Inbound" | "Outbound" => {
    const t = String(log.type || "").trim().toLowerCase();
    if (t === "inbound") return "Inbound";
    if (t === "outbound") return "Outbound";
    const agent =
      (log.agentId && callAgents.find((a) => a.id === log.agentId)) ||
      (log.agentName && callAgents.find((a) => a.name === log.agentName)) ||
      undefined;
    if (agent) return agent.direction === "outbound" ? "Outbound" : "Inbound";
    return "Inbound";
  };

  const getCallAgentName = (log: CallLog): string => {
    if (log.agentName) return log.agentName;
    const byId = log.agentId ? callAgents.find((a) => a.id === log.agentId) : undefined;
    if (byId) return byId.name;
    // Legacy logs have no agent stored: show the first agent of the call's direction.
    const dir = getCallDirection(log) === "Inbound" ? "inbound" : "outbound";
    return callAgents.find((a) => a.direction === dir)?.name || "—";
  };

  const getCallActions = (log: CallLog): CallAction[] => {
    if (log.actions) return log.actions;
    if (log.status !== "Completed") return [];
    // Sample actions for calls without stored actions (deterministic per call ID).
    const h = hashStr(`${log.id}|${log.date}|${log.client}`);
    const stage = log.currentStage || log.lastStage || "Next stage";
    const appointmentId = `APT-${1000 + (h % 9000)}`;
    switch (h % 6) {
      case 0:
        return [{ type: "stage_update", stage }];
      case 1:
        return [{ type: "appointment_booked", appointmentId }];
      case 2:
        return [{ type: "stage_update", stage }, { type: "appointment_booked", appointmentId }];
      case 3:
        return [{ type: "transfer_to_human" }];
      case 4:
        return [{ type: "stage_update", stage }, { type: "transfer_to_human" }];
      default:
        return [];
    }
  };

  const getCallRetry = (log: CallLog): string => {
    if (log.retryAttempt !== undefined) return log.retryAttempt > 0 ? `Attempt ${log.retryAttempt}` : "—";
    if (log.relationshipReason === "Retry") return "Attempt 1";
    // Sample retries for calls without a stored attempt (deterministic per call ID).
    const h = hashStr(`${log.id}|${log.client}|retry`);
    if (log.status === "Failed") return `Attempt ${(h % 3) + 1}`;
    if (getCallDirection(log) === "Outbound") {
      if (log.status === "Pending") return h % 2 === 0 ? `Attempt ${(h % 3) + 1}` : "—";
      return h % 3 === 0 ? `Attempt ${(h % 2) + 1}` : "—"; // completed on a retry
    }
    // Inbound: a missed call that was called back
    return h % 5 === 0 ? "Attempt 1" : "—";
  };

  // Pagination logic
  const filteredLogs = callLogs.filter((log) => {
    // Only calls of the active direction tab
    if (getCallDirection(log) !== callDirectionTab) return false;

    // Apply search filter
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (log.client || "").toLowerCase().includes(q) ||
      log.id.toLowerCase().includes(q) ||
      getCallPhone(log).toLowerCase().includes(q) ||
      getCallAgentName(log).toLowerCase().includes(q);

    // Apply client filter if active (prefer clientId, fallback to name)
    const matchesClientFilter = activeClientId
      ? log.clientId === activeClientId
      : activeClientFilter
        ? log.client === activeClientFilter
        : true;

    return matchesSearch && matchesClientFilter;
  });


  const totalPages = Math.ceil(totalRecords / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalRecords);
  const paginatedLogs = filteredLogs.slice(startIndex, endIndex);

  // Check if all rows on current page are selected
  const currentPageLogIds = paginatedLogs.map((l) => l.id);
  const allSelected = currentPageLogIds.length > 0 && currentPageLogIds.every((id) => selectedRows.has(id));
  const someSelected = currentPageLogIds.some((id) => selectedRows.has(id)) && !allSelected;

  // Check scroll on mount and resize
  useEffect(() => {
    const checkScroll = () => {
      if (tableScrollRef.current) {
        const { scrollWidth, clientWidth, scrollLeft } = tableScrollRef.current;
        setShowScrollIndicator(scrollWidth > clientWidth && scrollLeft < scrollWidth - clientWidth);
        setShowScrollLeftIndicator(scrollLeft > 0);
      }
    };

    checkScroll();
    window.addEventListener('resize', checkScroll);

    return () => {
      window.removeEventListener('resize', checkScroll);
      if (scrollIntervalRef.current) {
        cancelAnimationFrame(scrollIntervalRef.current);
      }
    };
  }, [filteredLogs]);

  // Close hamburger menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (openMenuCallId && !target.closest('.hamburger-menu-container')) {
        setOpenMenuCallId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openMenuCallId]);

  const handleExport = () => {
    setIsExporting(true);
    toast.loading("Exporting data...");

    // Simulate export process
    setTimeout(() => {
      setIsExporting(false);
      toast.dismiss();
      toast.success("Call logs exported successfully");
    }, 2000);
  };


  const handleTriggerCall = (log: CallLog) => {
    // Generate new call ID
    const newCallId = String(Date.now());
    const currentDate = new Date().toISOString().slice(0, 16).replace("T", " ");

    // Create new call log
    const newCall: CallLog = {
      id: newCallId,
      client: log.client,
      clientId: log.clientId,
      process: log.process || "",
      lastStage: "",
      type: "Outbound",
      status: "Pending",
      currentStage: "Initial Contact",
      duration: "0:00",
      date: currentDate,
      hasRecording: false,
      hasTranscript: false,
      hasScheduledCall: false,
      parentCallId: log.id,
      relationshipReason: "Call Trigger",
    };

    // Update parent call to track child
    const updatedLogs = callLogs.map((l) =>
      l.id === log.id
        ? { ...l, childCallIds: [...(l.childCallIds || []), newCallId] }
        : l
    );

    // Add new call to the list
    setCallLogs([newCall, ...updatedLogs]);
    toast.success(`New call triggered for ${log.client} (Call ID: ${newCallId})`);
  };

  const handleStopScheduledCall = (logId: string, clientName: string) => {
    setCallLogs(
      callLogs.map((log) =>
        log.id === logId ? { ...log, hasScheduledCall: false } : log
      )
    );
    toast.success(`Scheduled call stopped for ${clientName}`);
  };

  // Call Details Drawer Handlers
  const handleSaveFeedback = () => {
    setIsSavingFeedback(true);
    setTimeout(() => {
      setIsSavingFeedback(false);
      toast.success("Rating and feedback saved");
    }, 800);
  };

  const handleStarClick = (value: number) => {
    setRating(value);
  };

  const handleStarHover = (value: number) => {
    setHoverRating(value);
  };

  const renderStars = () => {
    const stars = [];
    const displayRating = hoverRating || rating;

    for (let i = 1; i <= 5; i++) {
      const isFull = displayRating >= i;
      const isHalf = displayRating >= i - 0.5 && displayRating < i;

      stars.push(
        <div
          key={i}
          className="relative cursor-pointer"
          onMouseEnter={() => handleStarHover(i)}
          onMouseLeave={() => setHoverRating(0)}
        >
          <button
            onClick={() => handleStarClick(i)}
            className="absolute inset-0 w-full h-full z-10"
            style={{ clipPath: 'polygon(50% 0%, 100% 0%, 100% 100%, 50% 100%)' }}
          />
          <button
            onClick={() => handleStarClick(i - 0.5)}
            className="absolute inset-0 w-full h-full z-10"
            style={{ clipPath: 'polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%)' }}
          />

          <Star
            className={`w-6 h-6 transition-all ${isFull
              ? "fill-warning text-warning"
              : isHalf
                ? "fill-warning text-warning"
                : "fill-none text-muted-foreground"
              }`}
            style={
              isHalf
                ? { clipPath: 'polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%)' }
                : undefined
            }
          />
          {isHalf && (
            <Star className="w-6 h-6 absolute top-0 left-0 fill-none text-muted-foreground" />
          )}
        </div>
      );
    }

    return stars;
  };

  const getReasonIcon = (reason?: string) => {
    switch (reason) {
      case "Call Trigger":
        return <Zap className="w-4 h-4" />;
      case "Stage Change":
        return <GitBranch className="w-4 h-4" />;
      case "Retry":
        return <RefreshCw className="w-4 h-4" />;
      case "Manual Trigger":
        return <Phone className="w-4 h-4" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 w-full space-y-7">
        <PageHeader
          title="Calls"
          subtitle="View and manage calls, recordings and call agents"
          badge={
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-[#1456f0] border border-blue-200/60">
              Telephony
            </span>
          }
        >
          <HowItWorksButton onClick={() => setShowHelp(true)} label="How Calls Works" />
        </PageHeader>

        {/* Active Client Filter Banner */}
        {activeClientFilter && (
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-2.5 px-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 bg-primary/10 rounded-lg flex items-center justify-center">
                <Filter className="w-3.5 h-3.5 text-primary" />
              </div>
              <div>
                <p className="text-xs font-medium text-foreground">
                  Showing calls for <span className="font-semibold">{activeClientFilter}</span>
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Click the button to view all calls
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearClientFilter}
              className="flex items-center gap-1.5 text-xs py-1"
            >
              <X className="w-3.5 h-3.5" />
              Clear Filter
            </Button>
          </div>
        )}

        {/* Action Bar powered by PageTopBar: All Calls | Agents toggle, search, action button */}
        <PageTopBar
          modes={[
            { id: "calls", label: "All Calls" },
            { id: "agents", label: "Agents" },
          ]}
          activeMode={activeView}
          onModeChange={handleViewChange}
          leftElement={
            activeView === "agents" ? (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCallAgentFilterDropdown((prev) => !prev)}
                  className="h-[36px] px-3 bg-white hover:bg-slate-50 border border-border rounded-xl text-xs font-semibold text-[#1E293B] flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                  title="Filter Call Agent Rules"
                >
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <span>{callAgentFilterLabel}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#94a3b8] transition-transform ${showCallAgentFilterDropdown ? "rotate-180" : ""}`}
                  />
                </button>
                {showCallAgentFilterDropdown && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowCallAgentFilterDropdown(false)} />
                    <div
                      className="absolute left-0 mt-1 w-64 bg-white border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {([
                        { id: "all", label: "All Rules", count: callAgentCounts.all },
                        { id: "active", label: "Active", count: callAgentCounts.active },
                        { id: "inbound", label: "Inbound", count: callAgentCounts.inbound },
                        { id: "outbound", label: "Outbound", count: callAgentCounts.outbound },
                      ] as { id: CallAgentFilter; label: string; count: number }[]).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setCallAgentFilter(opt.id);
                            setShowCallAgentFilterDropdown(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${
                            callAgentFilter === opt.id ? "text-[#1456f0] font-bold bg-blue-50/60" : "text-[#1E293B]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="text-slate-400 font-mono text-[11px]">({opt.count})</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-xl gap-0.5">
                {(["Inbound", "Outbound"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setCallDirectionTab(tab);
                      setSelectedRows(new Set());
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      callDirectionTab === tab
                        ? "bg-white text-gray-900 shadow-2xs font-bold"
                        : "text-gray-500 hover:text-gray-900 hover:bg-white/50"
                    }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {tab === "Inbound" ? (
                      <PiPhoneIncoming className="w-3.5 h-3.5 text-[#22C55E]" />
                    ) : (
                      <PiPhoneOutgoing className="w-3.5 h-3.5 text-[#1A73E8]" />
                    )}
                    <span>{tab}</span>
                  </button>
                ))}
              </div>
            )
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={activeView === "agents" ? "Search agents..." : "Search calls..."}
          showSearchModal={activeView === "calls" ? showSearchModal : false}
          onSearchModalToggle={activeView === "calls" ? setShowSearchModal : undefined}
          onExport={activeView === "calls" ? () => setShowExportModal(true) : undefined}
          primaryAction={
            activeView === "agents"
              ? {
                  label: "New Rule",
                  icon: <Plus className="w-3.5 h-3.5" />,
                  onClick: () => {
                    setEditingCallAgent(null);
                    setShowCallAgentDrawer(true);
                  },
                }
              : {
                  label: "Schedule Call",
                  icon: <CalendarClock className="w-3.5 h-3.5" />,
                  onClick: () => setShowScheduleCallDrawer(true),
                }
          }
          customFilterModalContent={activeView === "agents" ? undefined : 
            <div className="flex" style={{ maxHeight: '700px' }}>
                      {/* Left Sidebar - Saved Searches */}
                      <div className="w-56 border-r border-border p-4 overflow-y-auto bg-muted/30">
                        <div className="space-y-1">
                          <button className="w-full text-left px-3 py-2 text-sm rounded-lg bg-primary/10 text-primary font-medium">
                            Deals in progress
                          </button>
                          <button className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors text-foreground">
                            Test deals
                          </button>
                          <button className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors text-foreground">
                            Closed deals
                          </button>
                          <button className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors text-foreground">
                            MC EAP
                          </button>
                        </div>
                        <div className="mt-4 pt-4 border-t border-border">
                          <button className="w-full text-left px-3 py-2 text-xs text-muted-foreground hover:text-foreground flex items-center gap-2">
                            <span className="text-base">+</span> Save filter
                          </button>
                        </div>
                      </div>

                      {/* Right Side - Filter Fields */}
                      <div className="flex-1 p-6 overflow-y-auto">
                        <div className="space-y-4">
                          {/* Client Name */}
                          {visibleFields.name && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Name
                              </label>
                              <input
                                type="text"
                                placeholder="Enter client name"
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                            </div>
                          )}

                          {/* Responsible Person - Multi-select */}
                          {visibleFields.responsiblePerson && (
                            <div className="relative">
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Responsible person
                              </label>
                              <div
                                onClick={() => setShowResponsibleDropdown(!showResponsibleDropdown)}
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer bg-white min-h-[38px] flex items-center flex-wrap gap-1"
                              >
                                {selectedResponsible.length === 0 ? (
                                  <span className="text-muted-foreground">Select person(s)</span>
                                ) : (
                                  selectedResponsible.map((person) => (
                                    <span
                                      key={person}
                                      className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary rounded text-xs"
                                    >
                                      {person}
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedResponsible(selectedResponsible.filter(p => p !== person));
                                        }}
                                        className="hover:text-primary-foreground"
                                      >
                                        &times;
                                      </button>
                                    </span>
                                  ))
                                )}
                              </div>
                              {showResponsibleDropdown && (
                                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
                                  {teamMembers.map((member) => (
                                    <label
                                      key={member}
                                      className="flex items-center gap-2 px-3 py-2 hover:bg-muted cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selectedResponsible.includes(member)}
                                        onChange={(e) => {
                                          if (e.target.checked) {
                                            setSelectedResponsible([...selectedResponsible, member]);
                                          } else {
                                            setSelectedResponsible(selectedResponsible.filter(p => p !== member));
                                          }
                                        }}
                                        className="w-4 h-4"
                                      />
                                      <span className="text-sm">{member}</span>
                                    </label>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Stage Group - Multi-select */}
                          {visibleFields.stageGroup && (
                            <div className="relative">
                              <div className="flex items-center gap-1 mb-2">
                                <label className="block text-xs font-medium text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                  Stage group
                                </label>
                                <InfoTooltip text="Filter to calls currently sitting in this pipeline stage." />
                              </div>
                              <div
                                onClick={() => setShowStageDropdown(!showStageDropdown)}
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer bg-white min-h-[38px] flex items-center flex-wrap gap-1"
                              >
                                {selectedStages.length === 0 ? (
                                  <span className="text-muted-foreground">Select stage(s)</span>
                                ) : (
                                  selectedStages.map((stage) => (
                                    <span
                                      key={stage}
                                      className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary rounded text-xs"
                                    >
                                      {stage}
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedStages(selectedStages.filter(s => s !== stage));
                                        }}
                                        className="hover:text-primary-foreground"
                                      >
                                        &times;
                                      </button>
                                    </span>
                                  ))
                                )}
                              </div>
                              {showStageDropdown && (
                                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
                                  {stages.map((stage) => (
                                    <label
                                      key={stage}
                                      className="flex items-center gap-2 px-3 py-2 hover:bg-muted cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selectedStages.includes(stage)}
                                        onChange={(e) => {
                                          if (e.target.checked) {
                                            setSelectedStages([...selectedStages, stage]);
                                          } else {
                                            setSelectedStages(selectedStages.filter(s => s !== stage));
                                          }
                                        }}
                                        className="w-4 h-4"
                                      />
                                      <span className="text-sm">{stage}</span>
                                    </label>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Comment */}
                          {visibleFields.comment && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Comment
                              </label>
                              <input
                                type="text"
                                placeholder="Enter comment"
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                            </div>
                          )}

                          {/* Created On */}
                          {visibleFields.createdOn && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Created on
                              </label>
                              <select
                                value={createdOnFilter}
                                onChange={(e) => setCreatedOnFilter(e.target.value)}
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                              >
                                <option>Any date</option>
                                <option>Today</option>
                                <option>Yesterday</option>
                                <option>Last 7 days</option>
                                <option>Last 30 days</option>
                                <option>Custom range</option>
                              </select>

                              {/* Custom Date Range Inputs */}
                              {createdOnFilter === "Custom range" && (
                                <div className="mt-3 grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-xs font-medium mb-1 text-muted-foreground">
                                      From
                                    </label>
                                    <input
                                      type="date"
                                      value={filterStartDate}
                                      onChange={(e) => setFilterStartDate(e.target.value)}
                                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium mb-1 text-muted-foreground">
                                      To
                                    </label>
                                    <input
                                      type="date"
                                      value={filterEndDate}
                                      onChange={(e) => setFilterEndDate(e.target.value)}
                                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Call Type */}
                          {visibleFields.callType && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Call type
                              </label>
                              <select className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                                <option>All types</option>
                                <option>Outbound</option>
                                <option>Inbound</option>
                              </select>
                            </div>
                          )}

                          {/* Status */}
                          {visibleFields.status && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Status
                              </label>
                              <select className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                                <option>All statuses</option>
                                <option>Completed</option>
                                <option>Failed</option>
                                <option>Pending</option>
                              </select>
                            </div>
                          )}

                          {/* Duration */}
                          {visibleFields.duration && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Duration
                              </label>
                              <div className="grid grid-cols-2 gap-3">
                                <input
                                  type="number"
                                  placeholder="Min (seconds)"
                                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                                <input
                                  type="number"
                                  placeholder="Max (seconds)"
                                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                              </div>
                            </div>
                          )}

                          {/* Client */}
                          {visibleFields.client && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Client name
                              </label>
                              <input
                                type="text"
                                placeholder="Enter client name"
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                            </div>
                          )}

                          {/* Phone */}
                          {visibleFields.phone && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Phone
                              </label>
                              <input
                                type="text"
                                placeholder="Enter phone number"
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                            </div>
                          )}

                          {/* Email */}
                          {visibleFields.email && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Email
                              </label>
                              <input
                                type="email"
                                placeholder="Enter email"
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                            </div>
                          )}

                          {/* Notes */}
                          {visibleFields.notes && (
                            <div>
                              <label className="block text-xs font-medium mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                Notes
                              </label>
                              <textarea
                                placeholder="Enter notes"
                                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                rows={3}
                              />
                            </div>
                          )}

                          {/* Add Field Link */}
                          <div className="flex items-center gap-4 pt-2">
                            <button
                              onClick={() => setShowAddFieldModal(true)}
                              className="text-xs text-primary hover:underline"
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              Add field
                            </button>
                            <button
                              onClick={handleRestoreDefaultFields}
                              className="text-xs text-muted-foreground hover:underline"
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              Restore default fields
                            </button>
                          </div>
                        </div>

                        {/* Search and Reset Buttons */}
                        <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-border">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRestoreDefaultFields}
                          >
                            Reset
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              setShowSearchModal(false);
                              // Apply filters here
                            }}
                          >
                            <Search className="w-4 h-4" />
                            Search
                          </Button>
                        </div>
                      </div>
            </div>
          }
        />

        {activeView === "agents" ? (
          <CallAgentRulesView
            searchQuery={searchQuery}
            filterType={callAgentFilter}
            onEditRule={(rule) => {
              setEditingCallAgent(rule);
              setShowCallAgentDrawer(true);
            }}
          />
        ) : (
        <>
        {/* Unified DataExportModal */}
        <DataExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          title="Export Calls"
          subtitle="Export inbound & outbound calls, recordings, stages, and metrics"
          data={callLogs}
          filenamePrefix="call_logs"
          dateFieldKey="date"
          dateLabel="Call Date"
          statusFieldKey="status"
          statusLabel="Call Status"
          statusOptions={[
            { label: "Completed", value: "Completed" },
            { label: "Failed", value: "Failed" },
            { label: "Pending", value: "Pending" },
          ]}
          allFields={[
            { key: "id", label: "Call ID", getValue: (c) => c.id },
            { key: "client", label: "Client Name", getValue: (c) => c.client },
            { key: "type", label: "Call Type", getValue: (c) => getCallDirection(c) },
            { key: "status", label: "Status", getValue: (c) => c.status },
            { key: "process", label: "Process", getValue: (c) => c.process },
            { key: "currentStage", label: "Stage", getValue: (c) => c.currentStage },
            { key: "duration", label: "Duration", getValue: (c) => c.duration },
            { key: "date", label: "Date & Time", getValue: (c) => c.date },
          ]}
        />

        {/* Add Field Modal */}
        {showAddFieldModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <h2 className="text-lg font-semibold" style={{ color: '#020817', fontFamily: 'DM Sans, sans-serif' }}>
                  Filter field settings
                </h2>
                <button
                  onClick={() => setShowAddFieldModal(false)}
                  className="p-1 hover:bg-muted rounded-lg transition-colors"
                >
                  <span className="text-2xl text-muted-foreground">&times;</span>
                </button>
              </div>

              {/* Search */}
              <div className="px-6 py-4 border-b border-border">
                <div className="relative max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Find field"
                    value={searchFieldQuery}
                    onChange={(e) => setSearchFieldQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Fields List - All Categories */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6">
                  {/* Group fields by category */}
                  {["Call", "Client", "Details"].map((category) => {
                    const categoryFields = allAvailableFields
                      .filter(field => field.category === category)
                      .filter(field =>
                        field.label.toLowerCase().includes(searchFieldQuery.toLowerCase())
                      );

                    if (categoryFields.length === 0) return null;

                    return (
                      <div key={category}>
                        <h3 className="text-sm font-medium mb-3 text-muted-foreground">{category}</h3>
                        <div className="grid grid-cols-4 gap-4">
                          {categoryFields.map((field) => (
                            <label
                              key={field.id}
                              className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 p-2 rounded transition-colors"
                            >
                              <input
                                type="checkbox"
                                checked={visibleFields[field.id as keyof typeof visibleFields]}
                                onChange={(e) => {
                                  setVisibleFields({
                                    ...visibleFields,
                                    [field.id]: e.target.checked,
                                  });
                                }}
                                className="w-4 h-4"
                              />
                              <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                {field.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 border-t border-border flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Object.values(visibleFields).every(v => v)}
                    onChange={(e) => toggleAllFields(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-primary" style={{ fontFamily: 'Outfit, sans-serif' }}>
                    select all
                  </span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setVisibleFields({
                        name: true,
                        responsiblePerson: true,
                        stageGroup: true,
                        comment: true,
                        createdOn: true,
                        callType: false,
                        status: false,
                        duration: false,
                        client: false,
                        phone: false,
                        email: false,
                        notes: false,
                      });
                    }}
                    className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-2"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  >
                    <span className="text-lg">↻</span> default
                  </button>
                  <Button
                    variant="outline"
                    onClick={() => setShowAddFieldModal(false)}
                  >
                    CANCEL
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleApplyFields}
                  >
                    APPLY
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bulk Action Bar */}
        {selectedRows.size > 0 && (
          <div className="bg-card rounded-xl border border-border shadow-sm">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-foreground">
                  {selectedRows.size} selected
                </span>
                <button
                  onClick={handleClearSelection}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  Clear selection
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setShowTriggerCallsModal(true)}
                >
                  <Phone className="w-3.5 h-3.5" />
                  Trigger Calls
                </Button>
                <Tooltip text={hasScheduledCalls ? "Cancel scheduled calls" : "No scheduled calls selected"}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCancelCallsModal(true)}
                    disabled={!hasScheduledCalls}
                    className="text-destructive hover:bg-destructive/10 disabled:text-muted-foreground disabled:hover:bg-transparent"
                  >
                    <StopCircle className="w-3.5 h-3.5" />
                    Cancel Scheduled
                  </Button>
                </Tooltip>
              </div>
            </div>
          </div>
        )}

        {/* ─── Calls Table with TableComponent ─────────────────────── */}
        {(() => {
          const callColumns: TableColumn<CallLog>[] = [
            {
              id: "callId",
              header: "Call ID",
              render: (log) => (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCallForDetails(log);
                    setShowCallDetailsDrawer(true);
                  }}
                  className="hover:underline font-medium cursor-pointer text-[#1A73E8]"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                >
                  {log.id ? `#${log.id}` : "—"}
                </button>
              ),
            },
            {
              id: "client",
              header: "Name",
              render: (log) => (
                <span
                  className="block max-w-[140px] truncate font-medium text-[#111827]"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                  title={log.client || undefined}
                >
                  {log.client || "—"}
                </span>
              ),
            },
            {
              id: "phone",
              header: "Phone Number",
              render: (log) => <span className="text-[#64748B] text-xs whitespace-nowrap">{getCallPhone(log)}</span>,
            },
            ...(callDirectionTab === "Outbound"
              ? [
                  {
                    id: "scheduledAt",
                    header: "Scheduled At",
                    render: (log: CallLog) => (
                      <span className="text-[#64748B] text-xs whitespace-nowrap">
                        {log.scheduledAt || (log.hasScheduledCall ? log.date : "—")}
                      </span>
                    ),
                  } as TableColumn<CallLog>,
                ]
              : []),
            {
              id: "agent",
              header: "Agent",
              render: (log) => (
                <span
                  className="block max-w-[140px] truncate text-xs text-[#111827]"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                  title={getCallAgentName(log)}
                >
                  {getCallAgentName(log)}
                </span>
              ),
            },
            {
              id: "action",
              header: "Action",
              render: (log) => {
                const actions = getCallActions(log);
                if (actions.length === 0) return <span className="text-xs text-[#94A3B8]">—</span>;
                return (
                  <div className="flex flex-wrap gap-1 max-w-[170px] py-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {actions.map((a, i) => (
                      <span
                        key={i}
                        className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap bg-slate-100 text-slate-700"
                        title={a.type === "stage_update" && a.stage ? `Moved to ${a.stage}` : undefined}
                      >
                        {a.type === "stage_update"
                          ? "Stage update"
                          : a.type === "appointment_booked"
                            ? `Appointment booked · ${a.appointmentId}`
                            : "Transfer to human"}
                      </span>
                    ))}
                  </div>
                );
              },
            },
            {
              id: "status",
              header: "Call Status",
              render: (log) => (
                <span
                  className={`inline-block px-2 py-0.5 rounded-none text-[10px] font-semibold whitespace-nowrap ${
                    log.status === "Completed"
                      ? "bg-success-bg text-success"
                      : log.status === "Pending"
                      ? "bg-warning/10 text-warning"
                      : "bg-error-bg text-error"
                  }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {log.status || "—"}
                </span>
              ),
            },
            {
              id: "duration",
              header: "Duration",
              render: (log) => <span className="text-[#64748B] text-xs tabular-nums">{log.duration || "—"}</span>,
            },
            {
              id: "date",
              header: "Timestamp",
              render: (log) => <span className="text-[#64748B] text-xs whitespace-nowrap">{log.date || "—"}</span>,
            },
            {
              id: "retry",
              header: "Retry",
              render: (log) => <span className="text-[#64748B] text-xs whitespace-nowrap">{getCallRetry(log)}</span>,
            },
          ];

          const callRowActions: TableRowAction<CallLog>[] = [
            {
              label: "View",
              icon: <Eye className="w-3.5 h-3.5" />,
              onClick: (log) => {
                setSelectedCallForDetails(log);
                setShowCallDetailsDrawer(true);
              },
            },
            {
              label: "Call",
              icon: <Phone className="w-3.5 h-3.5" />,
              onClick: () => {
                toast.info("Call feature coming soon");
              },
            },
            {
              label: "Delete",
              icon: <Trash2 className="w-3.5 h-3.5 text-red-500" />,
              isDanger: true,
              onClick: (log) => {
                toast.success(`Call log ${log.id} deleted`);
              },
            },
          ];

          return (
            <TableComponent
              key={`calls-table-${callDirectionTab}`}
              data={filteredLogs}
              columns={callColumns}
              getRowId={(log) => log.id}
              rowActions={callRowActions}
              selectedIds={selectedRows}
              onSelectionChange={setSelectedRows}
              bulkActions={[
                {
                  label: "Delete Selected",
                  icon: <Trash2 className="w-3.5 h-3.5" />,
                  variant: "danger",
                  onClick: (ids) => {
                    toast.success(`${ids.size} calls deleted`);
                    setSelectedRows(new Set());
                  },
                },
              ]}
              defaultRowsPerPage={20}
              tableId={`calls_table_${callDirectionTab.toLowerCase()}`}
              emptyMessage="No calls found matching your filters."
            />
          );
        })()}

        {/* Trigger Calls Modal */}
        <Modal
          isOpen={showTriggerCallsModal}
          onClose={() => {
            setShowTriggerCallsModal(false);
            setScheduleOption("immediate");
            setScheduledDate("");
            setScheduledTime("");
          }}
          title="Trigger Calls"
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setShowTriggerCallsModal(false);
                  setScheduleOption("immediate");
                  setScheduledDate("");
                  setScheduledTime("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleBulkTriggerCalls}
                disabled={scheduleOption === "scheduled" && (!scheduledDate || !scheduledTime)}
              >
                Confirm
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You are about to trigger calls for <span className="font-semibold text-foreground">{selectedRows.size}</span> item{selectedRows.size > 1 ? 's' : ''}
            </p>

            <div className="space-y-3">
              <label className="flex items-center gap-3 p-4 border border-border rounded-xl cursor-pointer hover:bg-muted transition-colors">
                <input
                  type="radio"
                  name="schedule"
                  checked={scheduleOption === "immediate"}
                  onChange={() => setScheduleOption("immediate")}
                  className="w-4 h-4"
                />
                <div>
                  <p className="font-medium">Start Immediately</p>
                  <p className="text-xs text-muted-foreground">Calls will be triggered right away</p>
                </div>
              </label>

              <label className="flex items-center gap-3 p-4 border border-border rounded-xl cursor-pointer hover:bg-muted transition-colors">
                <input
                  type="radio"
                  name="schedule"
                  checked={scheduleOption === "scheduled"}
                  onChange={() => setScheduleOption("scheduled")}
                  className="w-4 h-4"
                />
                <div className="flex-1">
                  <p className="font-medium">Schedule for Later</p>
                  <p className="text-xs text-muted-foreground mb-3">Choose a specific date and time</p>

                  {scheduleOption === "scheduled" && (
                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <div>
                        <label className="block text-sm font-medium mb-2">Date</label>
                        <div className="relative">
                          <input
                            type="date"
                            value={scheduledDate}
                            onChange={(e) => setScheduledDate(e.target.value)}
                            className="w-full pl-10 pr-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                          />
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Time</label>
                        <input
                          type="time"
                          value={scheduledTime}
                          onChange={(e) => setScheduledTime(e.target.value)}
                          className="w-full px-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>
        </Modal>

        {/* Cancel Scheduled Calls Modal */}
        <Modal
          isOpen={showCancelCallsModal}
          onClose={() => setShowCancelCallsModal(false)}
          title="Cancel Scheduled Calls"
          footer={
            <>
              <Button variant="outline" onClick={() => setShowCancelCallsModal(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleBulkCancelCalls}
                className="bg-destructive hover:bg-destructive/90 text-white"
              >
                Confirm
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You are about to cancel <span className="font-semibold text-foreground">{selectedRows.size}</span> scheduled call{selectedRows.size > 1 ? 's' : ''}
            </p>
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-destructive">Warning</p>
                <p className="text-sm text-destructive/80 mt-1">This action cannot be undone</p>
              </div>
            </div>
          </div>
        </Modal>

        {/* Custom Date Range Modal */}
        <Modal
          isOpen={showCustomDateModal}
          onClose={() => setShowCustomDateModal(false)}
          title="Custom Date Range"
          footer={
            <>
              <Button variant="outline" onClick={() => setShowCustomDateModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleApplyCustomDates}>
                Apply
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Select a custom date range to filter calls
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Start Date</label>
                <div className="relative">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                  />
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">End Date</label>
                <div className="relative">
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                  />
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
        </Modal>
        </>
        )}
      </div>

      {/* Call Agent Rule Drawer */}
      <CallAgentDrawer
        isOpen={showCallAgentDrawer}
        onClose={() => {
          setShowCallAgentDrawer(false);
          setEditingCallAgent(null);
        }}
        rule={editingCallAgent}
        onSave={saveCallAgent}
        onDelete={deleteCallAgent}
      />

      {/* Call Details Drawer */}
      <CallDetailDrawer
        isOpen={showCallDetailsDrawer}
        onClose={() => {
          setShowCallDetailsDrawer(false);
          setSelectedCallForDetails(null);
        }}
        call={selectedCallForDetails}
        callLogs={callLogs}
        onSelectCallId={(targetId) => {
          const foundCall = callLogs.find((l) => l.id === targetId);
          if (foundCall) {
            setSelectedCallForDetails(foundCall);
          }
        }}
      />

      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Calls Works"
        summary="The Calls page logs every inbound and outbound call. Listen to recordings, read AI-generated transcripts, and track performance at a glance."
        bullets={[
          "Filter by date range, status, or client name",
          "Play recordings and read full transcripts inline",
          "Download transcripts for your records",
          "See call scores and AI sentiment analysis",
        ]}
        guideUrl="/guide/call-logs"
      />

      {/* ───── Schedule Call Drawer ───── */}
      <ScheduleCallDrawer
        isOpen={showScheduleCallDrawer}
        onClose={() => setShowScheduleCallDrawer(false)}
        mode="schedule"
        values={{
          client: scSelectedClient
            ? {
              id: scSelectedClient.id,
              name: scSelectedClient.name,
              email: scSelectedClient.email,
              phone: scSelectedClient.phone,
              countryCode: scSelectedClient.countryCode,
              countryFlag: scSelectedClient.countryFlag,
              country: scSelectedClient.country,
              status: scSelectedClient.status,
              processes: scSelectedClient.processes,
            }
            : null,
          clientSearch: scClientSearch,
          process: scSelectedProcess,
          stage: scSelectedStage,
          calendarMonth: scCalendarMonth,
          selectedDate: scSelectedDate,
          hour: scHour,
          minute: scMinute,
          clients: scSelectedClients.map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            phone: c.phone,
            countryCode: c.countryCode,
            countryFlag: c.countryFlag,
            country: c.country,
            status: c.status,
            processes: c.processes,
          })),
          agentId: scAgentId,
        }}
        onChange={(patch) => {
          if (patch.client !== undefined) {
            if (patch.client) {
              const origClient = clients.find(c => c.id === patch.client!.id) || {
                id: patch.client.id,
                name: patch.client.name,
                email: patch.client.email,
                phone: patch.client.phone,
                country: patch.client.country || "US",
                countryCode: patch.client.countryCode || "+1",
                countryFlag: patch.client.countryFlag || "🇺🇸",
                processes: patch.client.processes || [],
                stage: patch.client.status || "",
                lastContact: "",
                status: patch.client.status || "Active",
              };
              setScSelectedClient(origClient);
            } else {
              setScSelectedClient(null);
            }
          }
          if (patch.clients !== undefined) {
            setScSelectedClients(
              patch.clients
                .map((pc) => clients.find((c) => c.id === pc.id))
                .filter(Boolean) as Client[]
            );
          }
          if (patch.agentId !== undefined) setScAgentId(patch.agentId);
          if (patch.clientSearch !== undefined) setScClientSearch(patch.clientSearch);
          if (patch.process !== undefined) setScSelectedProcess(patch.process);
          if (patch.stage !== undefined) setScSelectedStage(patch.stage);
          if (patch.calendarMonth !== undefined) setScCalendarMonth(patch.calendarMonth);
          if (patch.selectedDate !== undefined) setScSelectedDate(patch.selectedDate);
          if (patch.hour !== undefined) setScHour(patch.hour);
          if (patch.minute !== undefined) setScMinute(patch.minute);
        }}
        onSave={handleScheduleCall}
        isSaving={scIsScheduling}
        clients={clients.map((c) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          countryCode: c.countryCode,
          countryFlag: c.countryFlag,
          country: c.country,
          status: c.status,
          processes: c.processes,
        }))}
        processStagesMap={processStagesMap}
        allowMultipleClients
        agents={callAgents
          .filter((a) => a.direction === "outbound")
          .map((a) => ({ id: a.id, name: a.name, direction: a.direction }))}
      />
    </div>
  );
}
