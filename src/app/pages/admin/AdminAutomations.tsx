import React, { useState, useMemo, useEffect } from "react";
import {
  Zap,
  Plus,
  Trash2,
  Pencil,
  Globe,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import AddAutomationDrawer, { STEP_ALLOWED_TRIGGERS } from "../../components/process/AddAutomationDrawer";
import { HowItWorksModal, HowItWorksButton } from "../../components/help/HowItWorksModal";
import type { WorkflowStep } from "../../types/workflow";
import type { EventTriggerType } from "../../types/automation";
import { GLOBAL_TRIGGER_CATALOG } from "../../types/automation";
import {
  useAutomationRules,
  AutomationRule,
  isAutomationRuleMatchingScope,
  isAdminAutomationRule,
} from "../../../lib/useAutomationStore";
import { useProcessStore } from "../../../lib/useProcessStore";
import { AdminScopingRulesEditor } from "./components/AdminScopingRulesEditor";
import { AdminControlAccordion } from "./components/AdminControlAccordion";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import {
  INITIAL_CATEGORIES,
  INITIAL_INDUSTRIES,
  STANDARD_LOCATIONS,
  getIndustriesForCategory,
} from "../../../data/industryReferenceData";
import { toast } from "sonner";

export default function AdminAutomations() {
  const { processes } = useProcessStore();
  const { rules, createRule, updateRule, deleteRule, toggleRule } = useAutomationRules();

  // Filter state
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paused">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeRuleId, setActiveRuleId] = useState<string | null>(null);
  const [isCreatingNewRule, setIsCreatingNewRule] = useState(false);
  const [isAddAutomationDrawerOpen, setIsAddAutomationDrawerOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // Admin Scope filters
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("All");
  const [selectedIndustryFilter, setSelectedIndustryFilter] = useState<string>("All");
  const [selectedLocationFilter, setSelectedLocationFilter] = useState<string>("All");

  // Rule Scoping Modal state
  const [showScopeConfigModal, setShowScopeConfigModal] = useState(false);
  const [pendingScopingRules, setPendingScopingRules] = useState<ScopingRule[]>([]);
  const [scopingTargetRuleId, setScopingTargetRuleId] = useState<string | null>(null);

  // New Rule Popup Modal state
  const [showNewRuleModal, setShowNewRuleModal] = useState(false);
  const [newRuleName, setNewRuleName] = useState("");
  const [newRuleDescription, setNewRuleDescription] = useState("");
  const [newRuleScopingRules, setNewRuleScopingRules] = useState<ScopingRule[]>([]);
  const [newRuleNameError, setNewRuleNameError] = useState("");

  const availableIndustriesForFilter = useMemo(() => {
    if (selectedCategoryFilter === "All") {
      return Array.from(new Set(INITIAL_INDUSTRIES.map((i) => i.name)));
    }
    return getIndustriesForCategory(selectedCategoryFilter);
  }, [selectedCategoryFilter]);

  // Product-level rules (excluding client personal customizations)
  const adminRules = useMemo(() => {
    return rules.filter(isAdminAutomationRule);
  }, [rules]);

  // Filtered rules list with admin scoping
  const filteredRules = useMemo(() => {
    return adminRules.filter((r) => {
      if (statusFilter === "active" && !r.enabled) return false;
      if (statusFilter === "paused" && r.enabled) return false;

      const matchesScope = isAutomationRuleMatchingScope(r, {
        category: selectedCategoryFilter,
        industry: selectedIndustryFilter,
        location: selectedLocationFilter,
      });
      if (!matchesScope) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = r.name.toLowerCase().includes(q);
        const triggerMatch = (r.trigger.label || r.trigger.event).toLowerCase().includes(q);
        const descMatch = (r.description || "").toLowerCase().includes(q);
        if (!nameMatch && !triggerMatch && !descMatch) return false;
      }
      return true;
    });
  }, [rules, statusFilter, searchQuery, selectedCategoryFilter, selectedIndustryFilter, selectedLocationFilter]);

  // Set default active rule
  useEffect(() => {
    if (isCreatingNewRule) return;
    if (!activeRuleId && filteredRules.length > 0) {
      setActiveRuleId(filteredRules[0].id);
    } else if (activeRuleId && !rules.some((r) => r.id === activeRuleId) && filteredRules.length > 0) {
      setActiveRuleId(filteredRules[0].id);
    }
  }, [filteredRules, activeRuleId, rules, isCreatingNewRule]);

  const activeRule = useMemo(() => {
    if (isCreatingNewRule) return null;
    return rules.find((r) => r.id === activeRuleId) || null;
  }, [rules, activeRuleId, isCreatingNewRule]);

  // Workflow steps bound directly to the active rule
  const activeWorkflowSteps: WorkflowStep[] = useMemo(() => {
    if (isCreatingNewRule || !activeRule) return [];
    return activeRule.actions || [];
  }, [activeRule, isCreatingNewRule]);

  const drawerInitialScopingRules = useMemo(() => {
    if (activeRule?.scopingRules && activeRule.scopingRules.length > 0) {
      return activeRule.scopingRules;
    }
    if (activeRule?.industryCategory && activeRule.industryCategory !== "All") {
      return [
        {
          industryCategory: activeRule.industryCategory,
          industries: activeRule.industry && activeRule.industry !== "All" ? [activeRule.industry] : [],
          locations: activeRule.locations && !activeRule.locations.includes("All") ? activeRule.locations : [],
        },
      ];
    }
    if (pendingScopingRules && pendingScopingRules.length > 0) {
      return pendingScopingRules;
    }
    if (selectedCategoryFilter && selectedCategoryFilter !== "All") {
      return [
        {
          industryCategory: selectedCategoryFilter,
          industries: selectedIndustryFilter !== "All" ? [selectedIndustryFilter] : [],
          locations: selectedLocationFilter !== "All" ? [selectedLocationFilter] : [],
        },
      ];
    }
    return [];
  }, [activeRule, pendingScopingRules, selectedCategoryFilter, selectedIndustryFilter, selectedLocationFilter]);

  const drawerInitialAutomation = useMemo(() => {
    if (isCreatingNewRule) {
      return {
        id: `rule-${Date.now()}`,
        orgId: "default",
        name: newRuleName.trim() || "New Global Automation",
        description: newRuleDescription.trim(),
        scope: "global" as const,
        status: "active" as const,
        scopingRules: newRuleScopingRules.length > 0 ? newRuleScopingRules : drawerInitialScopingRules,
        trigger: {
          type: "client" as EventTriggerType,
          event: "client.created",
        },
        steps: [],
        updatedAt: new Date().toISOString(),
      } as any;
    }
    if (!activeRule) return null;
    return {
      id: activeRule.id,
      orgId: activeRule.orgId || "default",
      name: activeRule.name,
      description: activeRule.description,
      scope: "global" as const,
      status: activeRule.enabled ? ("active" as const) : ("draft" as const),
      scopingRules: activeRule.scopingRules || [],
      trigger: {
        type: (GLOBAL_TRIGGER_CATALOG.find((c) =>
          c.events.some((e) => e.event === activeRule.trigger.event)
        )?.type || "call") as EventTriggerType,
        event: activeRule.trigger.event,
      },
      steps: (activeRule.actions || []).map((s, idx) => ({
        ...s,
        id: s.id,
        name: s.name,
        stepKey: s.stepKey,
        iconKey: s.iconKey,
        kind: (s.kind || (s.executionType === "parallel" ? "parallel" : "wait")) as any,
        executionType: s.executionType || "wait",
        branches: s.branches,
        delay:
          (s.delayValue ?? 0) > 0
            ? { value: s.delayValue!, unit: (s.delayUnit as any) || "minutes" }
            : undefined,
        params: s.params || {},
        order: idx + 1,
      })) as any,
      updatedAt: activeRule.updatedAt || "",
    } as any;
  }, [isCreatingNewRule, activeRule, newRuleName, newRuleDescription, newRuleScopingRules, drawerInitialScopingRules]);

  const handleCreateNewRule = () => {
    setNewRuleName("");
    setNewRuleDescription("");
    setNewRuleNameError("");
    const initialScope: ScopingRule[] =
      selectedCategoryFilter && selectedCategoryFilter !== "All"
        ? [
            {
              industryCategory: selectedCategoryFilter,
              industries: selectedIndustryFilter !== "All" ? [selectedIndustryFilter] : [],
              locations: selectedLocationFilter !== "All" ? [selectedLocationFilter] : [],
            },
          ]
        : [];
    setNewRuleScopingRules(initialScope);
    setShowNewRuleModal(true);
  };

  const handleConfirmNewRuleModal = () => {
    if (!newRuleName.trim()) {
      setNewRuleNameError("Please enter a rule name to continue.");
      return;
    }
    setNewRuleNameError("");
    setShowNewRuleModal(false);
    setIsCreatingNewRule(true);
    setActiveRuleId(null);
    setPendingScopingRules(newRuleScopingRules);
    setIsAddAutomationDrawerOpen(true);
  };

  // Table Columns: Name, Trigger, Admin Scope, Activity, Last Updated, Status (consistent grey/black)
  const ruleColumns: TableColumn<AutomationRule>[] = [
    {
      id: "name",
      header: "Name",
      align: "left",
      width: "28%",
      render: (rule) => (
        <div className="flex flex-col py-0.5 min-w-0">
          <span
            className="font-semibold text-fg-alt hover:text-black transition-colors cursor-pointer text-xs sm:text-sm truncate"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {rule.name}
          </span>
          {rule.description && (
            <span className="text-[11px] text-fg-muted-alt truncate max-w-md">
              {rule.description}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "trigger",
      header: "Trigger",
      align: "left",
      width: "20%",
      render: (rule) => {
        const catalogEvt = GLOBAL_TRIGGER_CATALOG.flatMap((c) => c.events).find(
          (e) => e.event === rule.trigger.event
        );
        const trigParams = rule.trigger.params || {};
        const stageName = trigParams.stageName || trigParams.triggerStageName;
        const primaryLabel = stageName
          ? `Stage: ${stageName}`
          : catalogEvt?.label || rule.trigger.label || rule.trigger.event || "Custom Trigger";
        return (
          <div className="flex flex-col py-0.5 min-w-0">
            <span className="text-xs font-medium text-fg-alt truncate">
              {primaryLabel}
            </span>
            {stageName && (catalogEvt?.label || rule.trigger.label) && (
              <span className="text-[11px] text-fg-muted-alt truncate">
                {catalogEvt?.label || rule.trigger.label}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "scope",
      header: "Admin Scope",
      align: "left",
      width: "16%",
      render: (rule) => {
        const hasCustomRules = rule.scopingRules && rule.scopingRules.length > 0;
        const categories = hasCustomRules
          ? Array.from(new Set(rule.scopingRules!.map((s) => s.industryCategory)))
          : rule.industryCategory
          ? [rule.industryCategory]
          : [];

        if (categories.length === 0 || categories.includes("All")) {
          return (
            <span className="text-xs font-medium text-fg-secondary-alt">
              All Orgs (Global)
            </span>
          );
        }

        return (
          <span className="text-xs font-medium text-fg-soft-alt2 truncate">
            {categories.join(", ")}
          </span>
        );
      },
    },
    {
      id: "activity",
      header: "Activity",
      align: "left",
      width: "15%",
      render: (rule) => {
        const runCount = (rule as any).runCount ?? (rule.lastRunAt ? 1 : 0);
        return (
          <div className="flex flex-col py-0.5">
            <span className="text-xs font-semibold text-fg-alt tabular-nums">
              {runCount} {runCount === 1 ? "run" : "runs"}
            </span>
            <span className="text-[11px] text-fg-muted-alt">
              {rule.lastRunAt
                ? `Last: ${new Date(rule.lastRunAt).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}`
                : "Never executed"}
            </span>
          </div>
        );
      },
    },
    {
      id: "updatedAt",
      header: "Last Updated",
      align: "left",
      width: "12%",
      render: (rule) => {
        const ts = rule.updatedAt || rule.createdAt;
        return (
          <span className="text-xs text-fg-secondary-alt font-medium tabular-nums">
            {ts
              ? new Date(ts).toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "—"}
          </span>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      align: "center",
      width: "9%",
      render: (rule) => (
        <button
          type="button"
          role="switch"
          aria-checked={rule.enabled}
          aria-label={rule.enabled ? "Disable automation" : "Enable automation"}
          onClick={(e) => {
            e.stopPropagation();
            toggleRule(rule.id);
          }}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none ${
            rule.enabled ? "bg-emphasis-alt" : "bg-surface-strong-alt hover:bg-surface-stronger-alt"
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-surface shadow-xs transition-transform ${
              rule.enabled ? "translate-x-[18px]" : "translate-x-[3px]"
            }`}
          />
        </button>
      ),
    },
  ];

  const ruleRowActions: TableRowAction<AutomationRule>[] = [
    {
      label: "Configure Scope Rules",
      icon: <SlidersHorizontal className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (rule) => {
        setScopingTargetRuleId(rule.id);
        setPendingScopingRules(rule.scopingRules ? [...rule.scopingRules] : []);
        setShowScopeConfigModal(true);
      },
    },
    {
      label: "View / Edit Rule",
      icon: <Pencil className="w-3.5 h-3.5" />,
      onClick: (rule) => {
        setIsCreatingNewRule(false);
        setActiveRuleId(rule.id);
        setPendingScopingRules(rule.scopingRules ? [...rule.scopingRules] : []);
        setIsAddAutomationDrawerOpen(true);
      },
    },
    {
      label: "Delete Rule",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-600" />,
      isDanger: true,
      onClick: (rule) => {
        if (confirm(`Delete rule "${rule.name}"?`)) {
          deleteRule(rule.id);
          toast.success("Rule deleted");
        }
      },
    },
  ];

  const handleSaveScopeModal = () => {
    if (!scopingTargetRuleId) return;
    updateRule(scopingTargetRuleId, {
      scopingRules: pendingScopingRules,
      industryCategory: pendingScopingRules[0]?.industryCategory || "All",
      industry: pendingScopingRules[0]?.industries?.[0] || "All",
      locations: pendingScopingRules[0]?.locations || ["All"],
      updatedAt: new Date().toISOString(),
    });
    toast.success("Admin scope rules updated");
    setShowScopeConfigModal(false);
    setScopingTargetRuleId(null);
  };

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        {/* Top Header */}
        <PageHeader
          title="Automations"
          subtitle="Visual rule engine connecting lifecycle events directly to pipeline actions across tenant organizations."
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-50 text-brand-fg border border-primary-200/60">
              Admin Global Rules
            </span>
          }
        />

        {/* Action Bar powered by PageTopBar with Admin Scope Filters */}
        <PageTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search rules, events, triggers..."
          leftElement={
            <div className="flex items-center gap-2 flex-wrap">
              {/* 1. Category */}
              <select
                value={selectedCategoryFilter}
                onChange={(e) => {
                  setSelectedCategoryFilter(e.target.value);
                  setSelectedIndustryFilter("All");
                }}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="All">All Categories</option>
                {INITIAL_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {/* 2. Industry */}
              <select
                value={selectedIndustryFilter}
                onChange={(e) => setSelectedIndustryFilter(e.target.value)}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="All">All Industries</option>
                {availableIndustriesForFilter.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>

              {/* 3. Location */}
              <select
                value={selectedLocationFilter}
                onChange={(e) => setSelectedLocationFilter(e.target.value)}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="All">All Locations</option>
                {STANDARD_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          }
          filterPresets={[
            {
              id: "all",
              label: "All Rules",
              count: adminRules.length,
              isActive: statusFilter === "all" && selectedCategoryFilter === "All" && selectedIndustryFilter === "All" && selectedLocationFilter === "All",
              onClick: () => {
                setStatusFilter("all");
                setSelectedCategoryFilter("All");
                setSelectedIndustryFilter("All");
                setSelectedLocationFilter("All");
              },
            },
            {
              id: "active",
              label: "Active",
              count: adminRules.filter((r) => r.enabled).length,
              isActive: statusFilter === "active",
              onClick: () => setStatusFilter("active"),
            },
            {
              id: "paused",
              label: "Paused",
              count: adminRules.filter((r) => !r.enabled).length,
              isActive: statusFilter === "paused",
              onClick: () => setStatusFilter("paused"),
            },
          ]}
          onClearAllFilters={() => {
            setSelectedCategoryFilter("All");
            setSelectedIndustryFilter("All");
            setSelectedLocationFilter("All");
            setStatusFilter("all");
            setSearchQuery("");
          }}
          primaryAction={{
            label: "New Rule",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: handleCreateNewRule,
          }}
        />

        {/* Rules Table View */}
        <TableComponent
          data={filteredRules}
          columns={ruleColumns}
          getRowId={(rule) => rule.id}
          rowActions={ruleRowActions}
          onRowClick={(rule) => {
            setIsCreatingNewRule(false);
            setActiveRuleId(rule.id);
            setPendingScopingRules(rule.scopingRules ? [...rule.scopingRules] : []);
            setIsAddAutomationDrawerOpen(true);
          }}
          defaultRowsPerPage={15}
          emptyMessage="No automation rules found matching active filters. Click 'New Rule' to create one."
          tableId="admin-automation-rules-table"
        />
      </div>

      {/* Add Automation Drawer (Admin Global Scope) */}
      {isAddAutomationDrawerOpen && (
        <AddAutomationDrawer
          isOpen={isAddAutomationDrawerOpen}
          onClose={() => {
            setIsAddAutomationDrawerOpen(false);
            setIsCreatingNewRule(false);
          }}
          isAdmin={true}
          initialScopingRules={drawerInitialScopingRules}
          onScopingRulesChange={(newRules) => setPendingScopingRules(newRules)}
          scope="global"
          defaultView="flowbuilder"
          processes={processes}
          initialAutomation={drawerInitialAutomation}
          processName={isCreatingNewRule ? (newRuleName.trim() || "New Global Automation") : (activeRule ? activeRule.name : "New Global Automation")}
          workflowSteps={!isCreatingNewRule && activeRule ? activeWorkflowSteps : []}
        onSaveAutomation={(saved) => {
          const catalogEvt = GLOBAL_TRIGGER_CATALOG.flatMap((c) => c.events).find(
            (e) => e.event === (saved.trigger as any).event
          );
          const triggerEvtStr = String((saved.trigger as any)?.event || "").toLowerCase();
          const triggerCategory = GLOBAL_TRIGGER_CATALOG.find((cat) =>
            cat.events.some((e) => e.event.toLowerCase() === triggerEvtStr)
          );
          const detectedEntityType =
            triggerCategory?.type === "appointment" || triggerEvtStr.startsWith("appointment")
              ? "appointment"
              : triggerCategory?.type === "invoice" || triggerEvtStr.startsWith("invoice")
              ? "invoice"
              : triggerCategory?.type === "task" || triggerEvtStr.startsWith("task")
              ? "task"
              : "client";

          const mappedActions: WorkflowStep[] = (saved.steps || []).map((s: any) => ({
            ...s,
            id: s.id,
            name: s.name,
            description: s.description || "",
            iconKey: s.iconKey || "zap",
            stepKey: s.stepKey,
            trigger: s.trigger || "stage",
            executionType: s.executionType || "wait",
            delayValue: s.delay?.value ?? s.delayValue ?? 0,
            delayUnit: s.delay?.unit ?? s.delayUnit ?? "minutes",
            params: s.params || {},
            branches: s.branches,
          }));

          const ruleScopingRules =
            (saved as any).scopingRules && (saved as any).scopingRules.length > 0
              ? (saved as any).scopingRules
              : pendingScopingRules.length > 0
              ? pendingScopingRules
              : activeRule?.scopingRules || [];

          // Find any update_to_stage / stage movement action in the steps tree
          let stageMovementStep: WorkflowStep | undefined;
          const findStageMovement = (stepsList: WorkflowStep[]): WorkflowStep | undefined => {
            for (const s of stepsList) {
              if (
                s.stepKey === "update_to_stage" ||
                s.stepKey === "update-stage" ||
                s.stepKey === "movetostage" ||
                s.stepKey === "stagemovement" ||
                s.stepKey === "processmovement" ||
                s.stepKey === "move-process" ||
                s.stepKey === "move-stage" ||
                s.stepKey === "move-new-process"
              ) {
                return s;
              }
              if (s.branches && s.branches.length > 0) {
                for (const b of s.branches) {
                  const found = findStageMovement(b.steps || []);
                  if (found) return found;
                }
              }
            }
            return undefined;
          };
          stageMovementStep = findStageMovement(mappedActions);

          const trigParams = (saved.trigger as any)?.params || {};
          const isStageTrigger =
            triggerEvtStr.startsWith("stage.") ||
            triggerEvtStr.includes("stage") ||
            (saved.trigger as any)?.type === "stage" ||
            trigParams?.category === "stage";

          // If trigger is a stage trigger, resolve process/stage from trigger params
          const trigStageId = trigParams.stageId || trigParams.triggerStageId || (saved.trigger as any)?.stage?.stageId || "";
          const trigStageName = trigParams.stageName || trigParams.triggerStageName || "";
          const trigProcessId = trigParams.processId || trigParams.triggerProcessId || (saved.trigger as any)?.stage?.processId || "";
          const trigProcessName = trigParams.processName || trigParams.triggerProcessName || "";

          // Resolve destination stage/process from movement step if present
          const actionStageId = stageMovementStep?.params?.stageId || stageMovementStep?.params?.stepDetailStage || trigStageId;
          const actionStageName = stageMovementStep?.params?.stageName || stageMovementStep?.params?.stepDetailStageName || trigStageName;
          const actionProcessId = stageMovementStep?.params?.processId || stageMovementStep?.params?.stepDetailProcess || trigProcessId;
          const actionProcessName = stageMovementStep?.params?.processName || stageMovementStep?.params?.stepDetailProcessName || trigProcessName;

          // Normalized trigger params ensuring stageId and processId are populated
          const normalizedTriggerParams = {
            ...trigParams,
            ...(isStageTrigger || trigStageId ? {
              stageId: trigStageId || actionStageId,
              stageName: trigStageName || actionStageName,
              processId: trigProcessId || actionProcessId,
              processName: trigProcessName || actionProcessName,
              triggerStageId: trigStageId || actionStageId,
              triggerStageName: trigStageName || actionStageName,
              triggerProcessId: trigProcessId || actionProcessId,
              triggerProcessName: trigProcessName || actionProcessName,
            } : {}),
          };

          const actionPayload = {
            type: "moveToStage" as const,
            processId: actionProcessId || "",
            stageId: actionStageId || "",
            processName: actionProcessName || "",
            stageName: actionStageName || "",
          };

          if (isCreatingNewRule || !activeRule) {
            try {
              const created = createRule({
                orgId: "default",
                name: saved.name || newRuleName.trim() || "New Automation",
                description: saved.description !== undefined ? saved.description : newRuleDescription.trim(),
                entityType: detectedEntityType,
                isAdmin: true,
                createdIn: "admin",
                isClientCustomization: false,
                source: "product",
                trigger: {
                  event: (saved.trigger as any).event || "call.inbound",
                  label: catalogEvt?.label || (saved.trigger as any).event || "Inbound call",
                  source: "any",
                  params: normalizedTriggerParams,
                },
                action: actionPayload,
                actions: mappedActions,
                enabled: saved.status === "active",
                health: "ok",
                scopingRules: ruleScopingRules,
                industryCategory: ruleScopingRules[0]?.industryCategory || (selectedCategoryFilter !== "All" ? selectedCategoryFilter : "All"),
                industry: ruleScopingRules[0]?.industries?.[0] || (selectedIndustryFilter !== "All" ? selectedIndustryFilter : "All"),
                locations: ruleScopingRules[0]?.locations || (selectedLocationFilter !== "All" ? [selectedLocationFilter] : ["All"]),
              });
              setActiveRuleId(created.id);
              setIsCreatingNewRule(false);
              toast.success("Automation rule created");
            } catch (err: any) {
              toast.error(err.message || "Failed to create rule");
            }
          } else {
            try {
              updateRule(activeRule.id, {
                name: saved.name,
                description: saved.description,
                enabled: saved.status === "active",
                entityType: detectedEntityType,
                isAdmin: true,
                createdIn: "admin",
                isClientCustomization: false,
                source: "product",
                trigger: {
                  event: (saved.trigger as any).event,
                  label: catalogEvt?.label || (saved.trigger as any).event,
                  source: "any",
                  params: normalizedTriggerParams,
                },
                action: actionPayload,
                actions: mappedActions,
                scopingRules: ruleScopingRules,
                updatedAt: new Date().toISOString(),
              });
              setIsCreatingNewRule(false);
              toast.success("Automation rule updated");
            } catch (err: any) {
              toast.error(err.message || "Failed to update rule");
            }
          }
        }}
        stepAllowedTriggers={STEP_ALLOWED_TRIGGERS}
      />
      )}

      {/* New Automation Rule Modal (Name, Description, Admin Scope) */}
      {showNewRuleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/40 backdrop-blur-2xs p-4">
          <div className="bg-surface rounded-2xl shadow-2xl max-w-lg w-full border border-line-alt overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[88vh]">
            <div className="p-5 border-b border-line-subtle-alt flex items-center justify-between bg-gradient-to-r from-primary-50/50 to-surface">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary-100 text-primary-fg-600 flex items-center justify-center">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Create New Automation Rule
                  </h3>
                  <p className="text-xs text-fg-muted-alt">
                    Define rule details and admin scope before building the workflow.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowNewRuleModal(false);
                  setNewRuleNameError("");
                }}
                className="text-fg-subtle-alt hover:text-fg-tertiary-alt p-1.5 rounded-lg hover:bg-surface-muted-alt transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Rule Name */}
              <div>
                <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">
                  Rule Name <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="text"
                  value={newRuleName}
                  onChange={(e) => {
                    setNewRuleName(e.target.value);
                    if (newRuleNameError) setNewRuleNameError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleConfirmNewRuleModal();
                    }
                  }}
                  placeholder="e.g. Client Intake & Follow-up Workflow"
                  autoFocus
                  className={`w-full px-3.5 py-2 text-xs text-fg-alt bg-surface border ${
                    newRuleNameError ? "border-danger-500 focus:ring-danger-200" : "border-line-strong-alt focus:border-primary-500 focus:ring-primary-100"
                  } rounded-xl shadow-2xs outline-none focus:ring-2 transition-all`}
                />
                {newRuleNameError && (
                  <p className="text-[11px] text-danger-fg-500 mt-1 font-medium">{newRuleNameError}</p>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">
                  Description <span className="text-fg-subtle-alt font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={newRuleDescription}
                  onChange={(e) => setNewRuleDescription(e.target.value)}
                  placeholder="Explain what this automation accomplishes..."
                  className="w-full px-3.5 py-2 text-xs text-fg-alt bg-surface border border-line-strong-alt rounded-xl shadow-2xs outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all resize-none"
                />
              </div>

              {/* Admin Scope */}
              <div>
                <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">
                  Admin Scope
                </label>
                <AdminControlAccordion
                  scopingRules={newRuleScopingRules}
                  onScopingRulesChange={(rules) => setNewRuleScopingRules(rules)}
                  defaultAdminControlOpen={true}
                  defaultScopeOpen={true}
                  defaultPermissionsOpen={false}
                  scopeTooltip="Define which tenant industry categories, industries, and locations have visibility and execution rights for this automation rule."
                  permissionsTooltip="Configure what tenant users are permitted to do with this automation rule."
                />
              </div>
            </div>

            <div className="p-4 bg-surface-subtle/70 border-t border-line-subtle-alt flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowNewRuleModal(false);
                  setNewRuleNameError("");
                }}
                className="px-4 py-2 text-xs font-semibold text-fg-secondary-alt hover:bg-surface-strong-alt/60 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmNewRuleModal}
                className="px-4 py-2 text-xs font-semibold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 rounded-xl transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <span>Continue to Builder</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Scope Rules Configuration Modal */}
      {showScopeConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/40 backdrop-blur-2xs p-4">
          <div className="bg-surface rounded-2xl shadow-2xl max-w-lg w-full border border-line-alt overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-5 border-b border-line-subtle-alt flex items-center justify-between bg-gradient-to-r from-primary-50/50 to-surface">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-primary-fg-600" />
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  Configure Admin Scope Rules
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowScopeConfigModal(false)}
                className="text-fg-subtle-alt hover:text-fg-tertiary-alt p-1 rounded-lg hover:bg-surface-muted-alt transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <AdminControlAccordion
                scopingRules={pendingScopingRules}
                onScopingRulesChange={(rules) => setPendingScopingRules(rules)}
                defaultAdminControlOpen={true}
                defaultScopeOpen={true}
                defaultPermissionsOpen={false}
                scopeTooltip="Define which tenant industry categories, industries, and locations have visibility and execution rights for this automation rule."
                permissionsTooltip="Configure what tenant users are permitted to do with this automation rule."
              />
            </div>

            <div className="p-4 bg-surface-subtle/70 border-t border-line-subtle-alt flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowScopeConfigModal(false)}
                className="px-4 py-2 text-xs font-semibold text-fg-secondary-alt hover:bg-surface-strong-alt/60 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveScopeModal}
                className="px-4 py-2 text-xs font-semibold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                Save Scope Rules
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Page-level How It Works Modal */}
      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Automations Work"
        summary="Automations connect lifecycle events — like stage changes, form submissions, and incoming calls — directly to automated actions and human workflows across tenant organizations."
        bullets={[
          "Define global rules with industry and category scoping across multiple clinics",
          "Route records to specific departments, roles, or individual team members with configurable priority",
          "Configure sequential round robin, strict priority waterfall, or balanced distribution algorithms",
          "Enforce uniform business logic and automation standards across all sub-accounts",
        ]}
        guideUrl="/guide/automations"
      />
    </div>
  );
}
