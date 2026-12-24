import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Search, X, ChevronDown, Plus, Asterisk, Check, ChevronRight } from "lucide-react";
import {
  useFieldRegistry,
  FieldDefinition,
  FieldModule,
  isFieldMatchingOrg,
  isFieldMatchingContactCategory,
  isProcessMatchingAssignment,
} from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredProcesses, Process, PROCESS_STORE_EVENT, getWorkflowsForModule } from "../../../lib/useProcessStore";
import { useContactCategories, addContactCategory } from "../../../lib/contactCategoriesStore";
import { toast } from "sonner";
import { AdminFieldDrawer } from "../../pages/admin/components/AdminFieldDrawer";

const MODULE_LABELS: Record<Exclude<FieldModule, "deal">, string> = {
  client: "Contact Fields",
  process: "Process Fields",
  appointment: "Appointment Fields",
  invoice: "Invoice Fields",
  claim: "Claim Fields",
  payment: "Payment Fields",
  call: "Call Fields",
  service: "Service Fields",
  organization: "Organization Fields",
  teamMember: "Team Member Fields",
  scribe: "AI Scribe Fields",
  payer: "Payer Fields",
  encounter: "Encounter Fields",
  orgPayer: "Payer Fields",
  eligibility: "Eligibility",
};

const ALL_MODULES: Exclude<FieldModule, "deal">[] = ["client", "process", "appointment", "invoice", "claim", "payment", "call", "service", "organization", "teamMember", "payer", "encounter", "orgPayer", "eligibility"];

// Module → singular noun for prose labels
const MODULE_NOUN: Record<Exclude<FieldModule, "deal">, { singular: string; plural: string }> = {
  client: { singular: "contact", plural: "contacts" },
  process: { singular: "process", plural: "processes" },
  appointment: { singular: "appointment", plural: "appointments" },
  invoice: { singular: "invoice", plural: "invoices" },
  claim: { singular: "claim", plural: "claims" },
  payment: { singular: "payment", plural: "payments" },
  call: { singular: "call", plural: "calls" },
  service: { singular: "service", plural: "services" },
  organization: { singular: "organization", plural: "organizations" },
  teamMember: { singular: "team member", plural: "team members" },
  payer: { singular: "payer", plural: "payers" },
  encounter: { singular: "encounter", plural: "encounters" },
  orgPayer: { singular: "payer", plural: "payers" },
  eligibility: { singular: "eligibility", plural: "eligibility" },
  scribe: { singular: "AI Scribe field", plural: "AI Scribe fields" },
};

export interface CreateFieldModalProps {
  lockModule?: FieldModule;
  sourceFormId?: number;
  activeProcessId?: string;
  activeProcessName?: string;
  processStages?: Array<{ id: string; name: string; color?: string }>;
  isAdmin?: boolean;
  initialContactCategory?: string;
  onClose: () => void;
  onCreated?: (field: FieldDefinition) => void;
}

export function CreateFieldModal({
  lockModule,
  sourceFormId,
  activeProcessId,
  activeProcessName,
  processStages,
  isAdmin = true,
  initialContactCategory,
  onClose,
  onCreated,
}: CreateFieldModalProps) {
  const normModule = (
    lockModule === "deal" ? "process" : (lockModule || "client")
  ) as Exclude<FieldModule, "deal">;

  return (
    <AdminFieldDrawer
      field={null}
      initialModule={normModule}
      lockModule={Boolean(lockModule)}
      initialContactCategory={initialContactCategory}
      activeProcessId={activeProcessId}
      activeProcessName={activeProcessName}
      processStages={processStages}
      isAdmin={isAdmin}
      onClose={onClose}
      onSaved={(newField) => {
        if (onCreated) onCreated(newField);
      }}
    />
  );
}

export interface SelectFieldsModalProps {
  initiallySelected?: string[];
  currentFieldKeys?: string[];
  onClose: () => void;
  onApply: (keys: string[]) => void;
  onOpenCreateModal?: () => void;
  onlyModules?: FieldModule[];
  activeProcessId?: string;
  activeProcessName?: string;
  processStages?: Array<{ id: string; name: string; color?: string }>;
  isAdmin?: boolean;
  contactCategory?: string;
}

export function SelectFieldsModal({
  initiallySelected,
  currentFieldKeys,
  onClose,
  onApply,
  onOpenCreateModal,
  onlyModules,
  activeProcessId,
  activeProcessName,
  processStages,
  isAdmin = true,
  contactCategory,
}: SelectFieldsModalProps) {
  const { getAllFields, updateCustomField } = useFieldRegistry();
  const { activeOrganization } = useOrganization();
  const contactCategories = useContactCategories();
  const [selectedContactCategory, setSelectedContactCategory] = useState<string>(
    () => contactCategory || "all"
  );
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const [selectedWorkflowByModule, setSelectedWorkflowByModule] = useState<Record<string, string>>(() => ({
    process: activeProcessId || "all",
    appointment: "all",
    invoice: "all",
    claim: "all",
  }));
  const [openWorkflowDropdownModule, setOpenWorkflowDropdownModule] = useState<string | null>(null);

  useEffect(() => {
    if (contactCategory) {
      setSelectedContactCategory(contactCategory);
    }
  }, [contactCategory]);

  const [fieldSearchQuery, setFieldSearchQuery] = useState("");
  const [selectedFieldsForModal, setSelectedFieldsForModal] = useState<string[]>(
    () => initiallySelected || currentFieldKeys || []
  );
  const [createFieldModalOpenFor, setCreateFieldModalOpenFor] = useState<FieldModule | null>(null);

  useEffect(() => {
    if (initiallySelected) {
      setSelectedFieldsForModal(initiallySelected);
    } else if (currentFieldKeys) {
      setSelectedFieldsForModal(currentFieldKeys);
    }
  }, [initiallySelected, currentFieldKeys]);

  const [allProcesses, setAllProcesses] = useState<Process[]>(getStoredProcesses);

  useEffect(() => {
    const handleUpdate = () => setAllProcesses(getStoredProcesses());
    window.addEventListener(PROCESS_STORE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  // Compute strictly the stages belonging to the active process
  const resolvedProcessStages = useMemo(() => {
    if (processStages && processStages.length > 0) {
      return processStages.map((s) => ({ id: s.name, name: s.name, color: s.color }));
    }
    if (activeProcessId || activeProcessName) {
      const targetProc = allProcesses.find(
        (p) =>
          (activeProcessId && (p.id === activeProcessId || p.name === activeProcessId)) ||
          (activeProcessName &&
            (p.name.toLowerCase() === activeProcessName.toLowerCase() || p.id === activeProcessName))
      );
      if (targetProc && targetProc.stages && targetProc.stages.length > 0) {
        return targetProc.stages.map((st) => ({ id: st.name, name: st.name, color: st.color }));
      }
    }
    return [];
  }, [processStages, activeProcessId, activeProcessName, allProcesses]);

  // Determine which modules to render
  const targetModules: Exclude<FieldModule, "deal">[] = (onlyModules
    ? onlyModules.map(m => (m === "deal" ? "process" : m))
    : ALL_MODULES) as Exclude<FieldModule, "deal">[];

  // Define collapsible sections state
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
    const state: Record<string, boolean> = {};
    targetModules.forEach(m => {
      state[m] = false; // default expanded
    });
    return state;
  });

  const toggleSection = (module: string) => {
    setCollapsedSections(prev => ({
      ...prev,
      [module]: !prev[module],
    }));
  };

  // Compile all fields grouped by module, obeying organization scope, contact category, or workflow
  const groupedFieldsList = targetModules.map(module => {
    const isWorkflowModule = ["process", "appointment", "invoice", "claim"].includes(module);
    const targetWfId = isWorkflowModule
      ? (selectedWorkflowByModule[module] && selectedWorkflowByModule[module] !== "all"
          ? selectedWorkflowByModule[module]
          : undefined)
      : (activeProcessId || activeProcessName);

    const fields = getAllFields(module).filter(f => {
      if (!isFieldMatchingOrg(f, activeOrganization, targetWfId)) return false;

      if (module === "client" && selectedContactCategory && selectedContactCategory !== "all") {
        if (!isFieldMatchingContactCategory(f, selectedContactCategory)) return false;
      }

      if (isWorkflowModule && targetWfId) {
        if (f.processIds && f.processIds.length > 0) {
          const isAll = f.processIds.includes("all") || f.processIds.includes("*");
          if (!isAll && !isProcessMatchingAssignment(f.processIds, targetWfId)) {
            return false;
          }
        }
      }

      return f.label.toLowerCase().includes(fieldSearchQuery.toLowerCase());
    });

    return {
      module,
      label: module === "client" ? "CONTACT" : (MODULE_NOUN[module]?.plural.toUpperCase() || module.toUpperCase()),
      fields,
    };
  }).filter(g => g.fields.length > 0);

  const totalFilteredCount = groupedFieldsList.reduce((acc, curr) => acc + curr.fields.length, 0);

  const handleSelectApply = () => {
    onApply(selectedFieldsForModal);
    toast.success("Fields updated ✓");
    onClose();
  };

  const modalNode = (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-scrim/40 backdrop-blur-[1px]"
        style={{ zIndex: 9999 }}
        onClick={onClose}
      />

      {/* Modal Container */}
      <div
        className="fixed bg-surface border border-line rounded-xl shadow-2xl flex flex-col"
        style={{
          zIndex: 10000,
          width: "520px",
          maxWidth: "92vw",
          maxHeight: "82vh",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          fontFamily: "Outfit, sans-serif",
        }}
      >
        {/* Header */}
        <div className="p-5 border-b border-line flex items-center justify-between">
          <h3 className="font-bold text-lg text-fg">
            Select Fields
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-surface-muted transition-colors cursor-pointer">
            <X className="w-5 h-5 text-fg-muted" />
          </button>
        </div>

        {/* Search */}
        <div className="p-3.5 border-b border-line flex-shrink-0 bg-surface-subtle/40">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-muted" />
            <input
              type="text"
              value={fieldSearchQuery}
              onChange={(e) => setFieldSearchQuery(e.target.value)}
              placeholder={
                targetModules.length === 1
                  ? `Search ${MODULE_NOUN[targetModules[0]]?.singular || targetModules[0]} fields...`
                  : "Search fields across categories..."
              }
              className="w-full pl-9 pr-3 py-2 bg-surface border border-line rounded-lg text-xs text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors shadow-2xs"
            />
          </div>
        </div>

        {/* Collapsible List Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {groupedFieldsList.map(group => {
            const isCollapsed = collapsedSections[group.module];

            return (
              <div key={group.module} className="border border-line-subtle-alt rounded-xl overflow-hidden shadow-sm bg-surface">
                {group.module === "client" ? (
                  /* 1. CONTACT: Shows Contact Category Dropdown */
                  <div className="w-full flex items-center justify-between px-4 py-2.5 bg-surface-subtle/60 hover:bg-surface-subtle transition-colors border-b border-line-subtle-alt text-left">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSection(group.module)}
                        className="flex items-center gap-1.5 hover:text-primary-fg-600 transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-bold text-fg-soft-alt2 uppercase tracking-wider">
                          CONTACT
                        </span>
                        <span className="text-xs font-bold text-fg-subtle-alt">
                          ({group.fields.length})
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle-alt transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                      </button>

                      <span className="text-fg-faint-alt font-light text-xs">|</span>

                      {/* Contact Category Filter Dropdown */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowCategoryDropdown(!showCategoryDropdown);
                          }}
                          className="h-7 px-2.5 bg-surface border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt flex items-center gap-1.5 hover:bg-surface-subtle hover:border-line-strong-alt transition-colors cursor-pointer shadow-2xs"
                        >
                          <span className="text-fg-subtle-alt font-normal text-[11px]">Category:</span>
                          <span className="max-w-[120px] truncate text-primary-fg-600 font-bold text-[11px]">
                            {selectedContactCategory === "all" ? "All Categories" : selectedContactCategory}
                          </span>
                          <ChevronDown className={`w-3 h-3 text-fg-subtle-alt transition-transform ${showCategoryDropdown ? "rotate-180" : ""}`} />
                        </button>

                        {showCategoryDropdown && (
                          <>
                            <div
                              className="fixed inset-0 z-[10001]"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowCategoryDropdown(false);
                              }}
                            />
                            <div
                              className="absolute left-0 top-full mt-1 w-48 bg-surface border border-line-alt rounded-xl shadow-xl z-[10002] py-1 max-h-56 overflow-y-auto"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedContactCategory("all");
                                  setShowCategoryDropdown(false);
                                }}
                                className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                                  selectedContactCategory === "all"
                                    ? "bg-primary-50 text-primary-fg-600 font-bold"
                                    : "text-fg-secondary-alt hover:bg-surface-subtle"
                                }`}
                              >
                                <span>All Categories</span>
                                {selectedContactCategory === "all" && <Check className="w-3.5 h-3.5 text-primary-fg-600" />}
                              </button>
                              {contactCategories.map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => {
                                    setSelectedContactCategory(cat);
                                    setShowCategoryDropdown(false);
                                  }}
                                  className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                                    selectedContactCategory === cat
                                      ? "bg-primary-50 text-primary-fg-600 font-bold"
                                      : "text-fg-secondary-alt hover:bg-surface-subtle"
                                  }`}
                                >
                                  <span className="truncate">{cat}</span>
                                  {selectedContactCategory === cat && <Check className="w-3.5 h-3.5 text-primary-fg-600" />}
                                </button>
                              ))}
                              <div className="my-1 border-t border-line-subtle-alt" />
                              <button
                                type="button"
                                onClick={() => {
                                  setShowCategoryDropdown(false);
                                  setIsAddCategoryOpen(true);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-primary-fg-600 hover:bg-primary-50 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Add Category...
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSection(group.module)}
                      className="p-1 hover:bg-surface-muted-alt rounded text-fg-subtle-alt hover:text-fg-tertiary-alt transition-colors cursor-pointer"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                    </button>
                  </div>
                ) : ["process", "appointment", "invoice", "claim"].includes(group.module) ? (
                  /* 2. WORKFLOW ENTITIES: Process, Appointment, Invoice, Claim show Workflow Dropdown */
                  (() => {
                    const workflows = getWorkflowsForModule(group.module, allProcesses);
                    const currentWfId = selectedWorkflowByModule[group.module] || "all";
                    const currentWf = workflows.find((w) => w.id === currentWfId);
                    const labelNoun = group.module === "process" ? "Process" : "Workflow";
                    const displayWfName = currentWfId === "all"
                      ? (group.module === "process" ? "All Processes" : "All Workflows")
                      : (currentWf?.name || currentWfId);

                    return (
                      <div className="w-full flex items-center justify-between px-4 py-2.5 bg-surface-subtle/60 hover:bg-surface-subtle transition-colors border-b border-line-subtle-alt text-left">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => toggleSection(group.module)}
                            className="flex items-center gap-1.5 hover:text-primary-fg-600 transition-colors cursor-pointer"
                          >
                            <span className="text-xs font-bold text-fg-soft-alt2 uppercase tracking-wider">
                              {group.label}
                            </span>
                            <span className="text-xs font-bold text-fg-subtle-alt">
                              ({group.fields.length})
                            </span>
                            <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle-alt transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                          </button>

                          <span className="text-fg-faint-alt font-light text-xs">|</span>

                          {/* Workflow Filter Dropdown */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenWorkflowDropdownModule(openWorkflowDropdownModule === group.module ? null : group.module);
                              }}
                              className="h-7 px-2.5 bg-surface border border-line-alt rounded-lg text-xs font-semibold text-fg-secondary-alt flex items-center gap-1.5 hover:bg-surface-subtle hover:border-line-strong-alt transition-colors cursor-pointer shadow-2xs"
                            >
                              <span className="text-fg-subtle-alt font-normal text-[11px]">{labelNoun}:</span>
                              <span className="max-w-[140px] truncate text-primary-fg-600 font-bold text-[11px]">
                                {displayWfName}
                              </span>
                              <ChevronDown className={`w-3 h-3 text-fg-subtle-alt transition-transform ${openWorkflowDropdownModule === group.module ? "rotate-180" : ""}`} />
                            </button>

                            {openWorkflowDropdownModule === group.module && (
                              <>
                                <div
                                  className="fixed inset-0 z-[10001]"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenWorkflowDropdownModule(null);
                                  }}
                                />
                                <div
                                  className="absolute left-0 top-full mt-1 w-56 bg-surface border border-line-alt rounded-xl shadow-xl z-[10002] py-1 max-h-56 overflow-y-auto"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedWorkflowByModule((prev) => ({ ...prev, [group.module]: "all" }));
                                      setOpenWorkflowDropdownModule(null);
                                    }}
                                    className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                                      currentWfId === "all" ? "bg-primary-50 text-primary-fg-600 font-bold" : "text-fg-secondary-alt hover:bg-surface-subtle"
                                    }`}
                                  >
                                    <span>{group.module === "process" ? "All Processes" : "All Workflows"}</span>
                                    {currentWfId === "all" && <Check className="w-3.5 h-3.5 text-primary-fg-600" />}
                                  </button>

                                  {workflows.map((wf) => {
                                    const isSel = currentWfId === wf.id;
                                    return (
                                      <button
                                        key={wf.id}
                                        type="button"
                                        onClick={() => {
                                          setSelectedWorkflowByModule((prev) => ({ ...prev, [group.module]: wf.id }));
                                          setOpenWorkflowDropdownModule(null);
                                        }}
                                        className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                                          isSel ? "bg-primary-50 text-primary-fg-600 font-bold" : "text-fg-secondary-alt hover:bg-surface-subtle"
                                        }`}
                                      >
                                        <span className="truncate">{wf.name}</span>
                                        {isSel && <Check className="w-3.5 h-3.5 text-primary-fg-600" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSection(group.module)}
                          className="p-1 hover:bg-surface-muted-alt rounded text-fg-subtle-alt hover:text-fg-tertiary-alt transition-colors cursor-pointer"
                        >
                          <ChevronDown className={`w-4 h-4 transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                        </button>
                      </div>
                    );
                  })()
                ) : (
                  /* 3. OTHER MODULES: Plain clean header with NO dropdown (organization, teamMember, call, service, scribe) */
                  <button
                    type="button"
                    onClick={() => toggleSection(group.module)}
                    className="w-full flex items-center justify-between px-4 py-2.5 bg-surface-subtle/50 hover:bg-surface-subtle transition-colors border-b border-line-subtle-alt text-left cursor-pointer"
                  >
                    <span className="text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider">
                      {group.label} ({group.fields.length})
                    </span>
                    <ChevronDown className={`w-4 h-4 text-fg-subtle-alt transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                  </button>
                )}

                {!isCollapsed && (
                  <div className="p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      {group.fields.map(f => {
                        const isChecked = selectedFieldsForModal.includes(f.key);
                        return (
                          <label
                            key={`${group.module}-${f.key}`}
                            className="flex items-center gap-2.5 p-2 hover:bg-primary-50/30 rounded-lg cursor-pointer transition-colors border border-transparent hover:border-line-subtle-alt/50"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedFieldsForModal([...selectedFieldsForModal, f.key]);
                                } else {
                                  setSelectedFieldsForModal(selectedFieldsForModal.filter(k => k !== f.key));
                                }
                              }}
                              className="w-4 h-4 rounded text-primary focus:ring-primary accent-[var(--primary)]"
                            />
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="text-xs font-semibold text-fg-secondary-alt truncate">{f.label}</span>
                                {f.required && (
                                  <span className="text-[10px] text-danger-fg-500 font-bold leading-none" title="Required field">
                                    *
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[9px] text-fg-subtle-alt truncate capitalize">
                                  {f.source === "system" ? "system" : f.inputType}
                                </span>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-line-subtle-alt flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenCreateModal) {
                            onOpenCreateModal();
                          } else {
                            setCreateFieldModalOpenFor(group.module as FieldModule);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:bg-primary-50/80 rounded-md border border-dashed border-primary-200 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Create Field
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {totalFilteredCount === 0 && (
            <div className="text-center py-8 text-sm text-fg-subtle-alt">
              No fields found matching your search.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-line flex items-center justify-between bg-surface-subtle/50 rounded-b-xl flex-shrink-0">
          <span className="text-xs text-fg-muted font-semibold">
            {selectedFieldsForModal.length} selected
          </span>

          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-line bg-surface hover:bg-surface-muted rounded-xl text-xs font-semibold text-fg-secondary transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSelectApply}
              className="px-5 py-2 rounded-xl text-xs font-bold text-fg-on-emphasis bg-primary hover:bg-primary/90 shadow-xs transition-colors cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {createFieldModalOpenFor && (
        <CreateFieldModal
          lockModule={createFieldModalOpenFor}
          initialContactCategory={
            createFieldModalOpenFor === "client" && selectedContactCategory !== "all"
              ? selectedContactCategory
              : undefined
          }
          activeProcessId={
            ["process", "appointment", "invoice", "claim"].includes(createFieldModalOpenFor) &&
            selectedWorkflowByModule[createFieldModalOpenFor] &&
            selectedWorkflowByModule[createFieldModalOpenFor] !== "all"
              ? selectedWorkflowByModule[createFieldModalOpenFor]
              : activeProcessId
          }
          activeProcessName={activeProcessName}
          processStages={resolvedProcessStages}
          isAdmin={isAdmin}
          onClose={() => setCreateFieldModalOpenFor(null)}
          onCreated={(newField) => {
            setSelectedFieldsForModal((prev) => [...prev, newField.key]);
            setCreateFieldModalOpenFor(null);
          }}
        />
      )}

      {/* Add Contact Category Modal Popup (only for Contact module) */}
      {isAddCategoryOpen && (
        <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-scrim/40">
          <div className="bg-surface rounded-xl shadow-2xl p-5 w-80 max-w-[90vw] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-fg-soft-alt2">
                Add Contact Category
              </h3>
              <button
                type="button"
                onClick={() => setIsAddCategoryOpen(false)}
                className="text-fg-subtle-alt hover:text-fg-tertiary-alt cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-fg-muted-alt">
              Create a custom category to organize and filter your contact fields.
            </p>
            <input
              type="text"
              placeholder="e.g. VIP, Partner, Contractor"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newCategoryName.trim()) {
                  const added = newCategoryName.trim();
                  addContactCategory(added);
                  setSelectedContactCategory(added);
                  setNewCategoryName("");
                  setIsAddCategoryOpen(false);
                  toast.success(`Contact category "${added}" added`);
                }
              }}
              className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs focus:outline-none focus:border-primary-500"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddCategoryOpen(false);
                  setNewCategoryName("");
                }}
                className="px-3 py-1.5 text-xs text-fg-tertiary-alt hover:bg-surface-muted-alt rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (newCategoryName.trim()) {
                    const added = newCategoryName.trim();
                    addContactCategory(added);
                    setSelectedContactCategory(added);
                    setNewCategoryName("");
                    setIsAddCategoryOpen(false);
                    toast.success(`Contact category "${added}" added`);
                  }
                }}
                disabled={!newCategoryName.trim()}
                className="px-3 py-1.5 text-xs font-bold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                Add Category
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalNode, document.body) : modalNode;
}

