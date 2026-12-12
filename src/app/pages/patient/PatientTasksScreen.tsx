import React, { useState, useMemo } from "react";
import { useOutletContext, useNavigate } from "react-router";
import {
  CheckSquare,
  CheckCircle2,
  Clock,
  Search,
  Star,
  Calendar,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useTasks, getPersonTaskProgress } from "../../../lib/tasksStore";
import { useTaskNurture, isNurtureVisibleTo } from "../../../lib/taskNurtureStore";
import type { Client } from "../../../lib/clientsStore";
import { TaskEntity } from "../../../types/task";
import { CircularProgressRing } from "../../components/ui/CircularProgressRing";

interface OutletContextType {
  activeClient?: Client;
}

export default function PatientTasksScreen() {
  const context = useOutletContext<OutletContextType>();
  const activeClient = context?.activeClient;
  const navigate = useNavigate();

  const { tasks } = useTasks();
  const { getState: getNurtureState } = useTaskNurture();

  const [activeTab, setActiveTab] = useState<"all" | "pending" | "completed">("pending");
  const [searchQuery, setSearchQuery] = useState("");

  const patientId = activeClient?.id || "CL-001";
  const patientName = activeClient?.name || "Patient";

  // Filter tasks that belong to this client or are scoped to the patient portal
  const clientTasks = useMemo(() => {
    if (!activeClient) return [];
    const clientNameLower = (activeClient.name || "").toLowerCase().trim();
    const clientId = (activeClient.id || "").toLowerCase().trim();

    return tasks.filter((t) => {
      // Feature nurture tasks use visibility override (must be live & include "portal" audience)
      if (t.taskType === "feature_nurture") {
        return isNurtureVisibleTo(t, "portal");
      }

      // 0. Standard admin tasks must NEVER appear in the Patient Portal
      if (t.scopeLevel === "admin") return false;

      // 1. Must be a task targeted to a patient/client or portal
      const isClientTargeted =
        t.scopeLevel === "portal" ||
        t.assignee?.scopeLevel === "contact" ||
        Boolean(t.assignee?.clientId) ||
        Boolean(t.assignee?.clientName);

      if (!isClientTargeted) return false;

      // 2. Direct assignee matches active patient
      const assigneeName = (t.assignee?.assigneeName || "").toLowerCase().trim();
      const assigneeClientName = (t.assignee?.clientName || "").toLowerCase().trim();
      const assigneeClientId = (t.assignee?.clientId || "").toLowerCase().trim();

      const matchesAssignee =
        (assigneeClientId && assigneeClientId === clientId) ||
        (assigneeClientName && assigneeClientName.includes(clientNameLower)) ||
        (assigneeName && (assigneeName === clientNameLower || assigneeName.includes(clientNameLower)));

      // 3. Matches anywhere in assignees list
      const matchesInList =
        t.assignees &&
        t.assignees.some((a) => {
          const aId = (a.clientId || "").toLowerCase().trim();
          const aName = (a.clientName || a.assigneeName || "").toLowerCase().trim();
          return (aId && aId === clientId) || (aName && aName.includes(clientNameLower));
        });

      // 4. Matches responsible people
      const matchesResponsible =
        t.responsiblePeople &&
        t.responsiblePeople.some((p) => {
          const pId = (p.id || "").toLowerCase().trim();
          const pName = (p.name || "").toLowerCase().trim();
          return (pId && pId === clientId) || (pName && pName.includes(clientNameLower));
        });

      // 5. Portal-scoped task without specific patient assignee
      const isGenericPortal = t.scopeLevel === "portal" && !assigneeClientId && !assigneeClientName;

      return matchesAssignee || matchesInList || matchesResponsible || isGenericPortal;
    });
  }, [tasks, activeClient]);

  // Tab & search filtering
  const filteredTasks = useMemo(() => {
    return clientTasks.filter((t) => {
      const prog = getPersonTaskProgress(t, patientId) || getPersonTaskProgress(t, patientName);
      const nurtureDone = t.taskType === "feature_nurture" && getNurtureState(t.id, patientId)?.status === "completed";
      const isFinished = prog.isFinished || nurtureDone || (t.taskType !== "feature_nurture" && t.status === "completed");

      // Status filter
      if (activeTab === "pending" && isFinished) return false;
      if (activeTab === "completed" && !isFinished) return false;

      // Search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const cleanTitle = t.title.replace(/^\[[^\]]+\]\s*/, "").replace(/^TSK-\d+:\s*/i, "").toLowerCase();
      const matchTitle = cleanTitle.includes(q);
      const matchDesc = (t.description || "").toLowerCase().includes(q);
      const matchItems = t.studioItems?.some((si) => si.title.toLowerCase().includes(q));

      return matchTitle || matchDesc || matchItems;
    });
  }, [clientTasks, activeTab, searchQuery, patientId, patientName]);

  // Stats calculation
  const stats = useMemo(() => {
    const total = clientTasks.length;
    let completed = 0;
    clientTasks.forEach((t) => {
      const prog = getPersonTaskProgress(t, patientId) || getPersonTaskProgress(t, patientName);
      const nurtureDone = t.taskType === "feature_nurture" && getNurtureState(t.id, patientId)?.status === "completed";
      if (prog.isFinished || nurtureDone || (t.taskType !== "feature_nurture" && t.status === "completed")) completed++;
    });
    const pending = total - completed;
    return { total, completed, pending };
  }, [clientTasks, patientId, patientName]);

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-16 animate-in fade-in duration-200">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold tracking-tight text-fg"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            My Tasks
          </h1>
          <p className="text-xs text-fg-muted mt-0.5">
            Clinical protocols, questionnaires, and deliverables assigned to your care journey
          </p>
        </div>

        {/* Quick summary badges */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-50 border border-primary-200/60 rounded-2xl text-primary-fg-800 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-primary-fg-600" />
            <span className="font-mono tabular-nums">{stats.pending}</span>
            <span>Action Needed</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-success-50 border border-success-200/60 rounded-2xl text-success-fg-800 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-success-fg-600" />
            <span className="font-mono tabular-nums">{stats.completed}</span>
            <span>Done</span>
          </div>
        </div>
      </div>

      {/* ── Tab Switcher & Search Bar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-3 rounded-3xl border border-line/80 shadow-xs">
        <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab("pending")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "pending"
                ? "bg-surface text-fg shadow-2xs"
                : "text-fg-tertiary hover:text-fg"
            }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Action Needed ({stats.pending})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("completed")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "completed"
                ? "bg-surface text-fg shadow-2xs"
                : "text-fg-tertiary hover:text-fg"
            }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Completed ({stats.completed})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "all"
                ? "bg-surface text-fg shadow-2xs"
                : "text-fg-tertiary hover:text-fg"
            }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            All Tasks ({stats.total})
          </button>
        </div>

        {/* Search */}
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search deliverables..."
            className="w-full text-xs pl-8 pr-3 py-2 bg-surface-subtle border border-line rounded-2xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg placeholder:text-fg-subtle"
          />
        </div>
      </div>

      {/* ── Tasks Rows List (Same style as 6a) ── */}
      {filteredTasks.length === 0 ? (
        <div className="bg-surface border border-line/90 rounded-3xl p-12 text-center shadow-xs space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-surface-subtle border border-line text-fg-subtle mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-fg-subtle" />
          </div>
          <h3 className="text-base font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
            {searchQuery ? "No matching tasks found" : "All Caught Up!"}
          </h3>
          <p className="text-xs text-fg-muted max-w-sm mx-auto">
            {searchQuery
              ? `No tasks matched "${searchQuery}". Clear your search query to view all tasks.`
              : "You have no outstanding tasks in this category. Your care team will assign protocols and intake items here when needed."}
          </p>
        </div>
      ) : (
        <div className="bg-surface rounded-3xl border border-line/90 shadow-xs divide-y divide-line-subtle overflow-hidden">
          {filteredTasks.map((task) => {
            const cleanTitle = task.title.replace(/^\[[^\]]+\]\s*/, "").replace(/^TSK-\d+:\s*/i, "");
            const prog = getPersonTaskProgress(task, patientId) || getPersonTaskProgress(task, patientName);
            const isDone = prog.isFinished || task.status === "completed";

            return (
              <div
                key={task.id}
                onClick={() => navigate(`/patient/tasks/${task.id}`)}
                className="py-4 px-4 sm:px-5 hover:bg-surface-subtle/80 transition-all cursor-pointer flex items-center justify-between gap-3 group"
              >
                {/* Left: Progress Ring + Star + Title & Due Date */}
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="shrink-0 flex items-center">
                    <CircularProgressRing
                      value={prog.completed}
                      max={prog.total}
                      size={26}
                      strokeWidth={3}
                      indicatorColor={isDone ? "#10b981" : "#1456f0"}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {task.isImportant && (
                        <Star className="w-3.5 h-3.5 text-warning-fg-500 fill-warning-fg-500 shrink-0" />
                      )}
                      <span
                        className={`text-sm font-bold truncate transition-colors ${
                          isDone
                            ? "line-through text-fg-subtle"
                            : "text-fg group-hover:text-primary-fg-600"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {cleanTitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-fg-muted mt-0.5 font-medium">
                      {task.deadline && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-fg-subtle" />
                          <span>{task.deadline}</span>
                        </span>
                      )}
                      {prog.total > 0 && (
                        <span>
                          · {prog.completed}/{prog.total} done
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Status chip & Arrow */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      isDone
                        ? "bg-success-50 text-success-fg-700 border border-success-200/80"
                        : "bg-primary-50 text-primary-fg-700 border border-primary-200/80"
                    }`}
                  >
                    {isDone ? "Completed" : "Action Needed"}
                  </span>
                  <ChevronRight className="w-4 h-4 text-fg-subtle group-hover:text-primary-fg-600 group-hover:translate-x-0.5 transition-all" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
