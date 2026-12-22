import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import {
  Settings,
  SlidersHorizontal,
  FolderPlus,
  FolderMinus,
  Check,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "../ui/dropdown-menu";
import { useSidebarMenu } from "../../context/SidebarMenuContext";
import { toast } from "sonner";
import AddToSidebarModal from "../layout/AddToSidebarModal";

export const AVAILABLE_SIDEBAR_ICONS = [
  { name: "CheckSquare", label: "Checklist / Tasks" },
  { name: "RefreshCw", label: "Process / Flow" },
  { name: "Calendar", label: "Calendar" },
  { name: "Receipt", label: "Receipt / Invoice" },
  { name: "ShieldCheck", label: "Shield / Claims" },
  { name: "Package", label: "Package / Services" },
  { name: "FileText", label: "Document / Form" },
  { name: "BarChart3", label: "Reports / Metrics" },
  { name: "Users", label: "Contacts / Patients" },
  { name: "Phone", label: "Calls / Logs" },
  { name: "MessageCircle", label: "Chats / Messages" },
  { name: "Stethoscope", label: "Clinical / Scribe" },
  { name: "Zap", label: "Automation" },
  { name: "Folder", label: "Folder" },
  { name: "Bookmark", label: "Bookmark" },
  { name: "Star", label: "Starred" },
  { name: "SlidersHorizontal", label: "Workflows" },
  { name: "Database", label: "Knowledge Base" },
];

export interface WorkflowGearDropdownProps {
  entityType: "process" | "appointment" | "invoice" | "insurance" | "task" | "payment";
  processId?: string;
  processName?: string;
  className?: string;
  buttonClassName?: string;
  align?: "start" | "end" | "center";
  /** System workflows (managed by Mantra) cannot be edited by a clinic. */
  readOnly?: boolean;
  /** Extra entries shown above the standard ones (e.g. a page's own settings). */
  extraItems?: Array<{ label: string; icon?: React.ReactNode; onClick: () => void; testId?: string }>;
}

export const WorkflowGearDropdown: React.FC<WorkflowGearDropdownProps> = ({
  entityType,
  processId,
  processName,
  className = "",
  buttonClassName,
  align = "end",
  readOnly = false,
  extraItems,
}) => {
  const navigate = useNavigate();
  const {
    config,
    isInSidebar,
    addToSidebar,
    removeFromSidebar,
    isInWorkspace,
    removeFromWorkspace,
  } = useSidebarMenu();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [customItemName, setCustomItemName] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedIconName, setSelectedIconName] = useState("");

  // Resolve target details based on entityType
  const getEntityConfig = () => {
    switch (entityType) {
      case "process": {
        const pName = (processName || "").trim();
        const pId = processId || "";
        const isSpecific = Boolean(
          pName &&
          pName.toLowerCase() !== "process" &&
          pName.toLowerCase() !== "all processes"
        );
        const slug = pName
          ? pName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
          : "";

        if (isSpecific) {
          return {
            id: `process-${slug || pId}`,
            label: pName,
            iconName: "RefreshCw",
            path: `/deals?process=${encodeURIComponent(pName)}`,
            workflowPath: pId
              ? `/process?processId=${encodeURIComponent(pId)}&processName=${encodeURIComponent(pName)}`
              : `/process?processName=${encodeURIComponent(pName)}`,
            workflowState: { processId: pId, processName: pName },
          };
        }

        return {
          id: "processes",
          label: "Process",
          iconName: "RefreshCw",
          path: "/deals",
          workflowPath: "/process",
          workflowState: {},
        };
      }
      case "appointment": {
        const pName = (processName || "").trim();
        const pId = processId || "";
        const isSpecific = Boolean(
          pName &&
          pName.toLowerCase() !== "appointments" &&
          pName.toLowerCase() !== "all appointments"
        );
        const slug = pName
          ? pName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
          : "";

        if (isSpecific) {
          const itemPath = pId
            ? `/appointments?processId=${encodeURIComponent(pId)}&process=${encodeURIComponent(pName)}`
            : `/appointments?process=${encodeURIComponent(pName)}`;

          return {
            id: `appointment-${slug || pId}`,
            label: pName,
            iconName: "Calendar",
            path: itemPath,
            workflowPath: `/process?entity=appointment&processId=${encodeURIComponent(pId || "process-appointment-default")}&processName=${encodeURIComponent(pName)}`,
            workflowState: { processId: pId, processName: pName },
          };
        }

        return {
          id: "appointments",
          label: "Appointments",
          iconName: "Calendar",
          path: "/appointments",
          workflowPath: `/process?entity=appointment&processId=${encodeURIComponent(pId || "process-appointment-default")}`,
          workflowState: { processId: pId, processName: pName },
        };
      }
      case "invoice": {
        const pName = (processName || "").trim();
        const pId = processId || "process-invoice-default";
        const isSpecific = Boolean(
          pName &&
          pName.toLowerCase() !== "invoice" &&
          pName.toLowerCase() !== "invoices"
        );
        const slug = pName
          ? pName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
          : "";

        if (isSpecific) {
          return {
            id: `invoice-${slug || pId}`,
            label: pName,
            iconName: "Receipt",
            path: `/invoices?process=${encodeURIComponent(pName)}&processId=${encodeURIComponent(pId)}`,
            workflowPath: `/process?entity=invoice&processId=${encodeURIComponent(pId)}&processName=${encodeURIComponent(pName)}`,
            workflowState: { processId: pId, processName: pName },
          };
        }

        return {
          id: "invoices",
          label: "Invoice",
          iconName: "Receipt",
          path: "/invoices",
          workflowPath: `/process?entity=invoice&processId=${encodeURIComponent(pId)}`,
          workflowState: { processId: pId, processName: pName },
        };
      }
      case "insurance": {
        const pName = (processName || "").trim();
        const pId = processId || "process-insurance-default";
        const isSpecific = Boolean(
          pName &&
          pName.toLowerCase() !== "insurance & claims" &&
          pName.toLowerCase() !== "insurance and claims" &&
          pName.toLowerCase() !== "claims" &&
          pName.toLowerCase() !== "insurance"
        );
        const slug = pName
          ? pName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
          : "";

        if (isSpecific) {
          return {
            id: `insurance-${slug || pId}`,
            label: pName,
            iconName: "ShieldCheck",
            path: `/claims?process=${encodeURIComponent(pName)}&processId=${encodeURIComponent(pId)}`,
            workflowPath: `/process?entity=insurance&processId=${encodeURIComponent(pId)}&processName=${encodeURIComponent(pName)}`,
            workflowState: { processId: pId, processName: pName },
          };
        }

        return {
          id: "insurance-claims",
          label: "Insurance & Claims",
          iconName: "ShieldCheck",
          path: "/claims",
          workflowPath: `/process?entity=insurance&processId=${encodeURIComponent(pId)}`,
          workflowState: { processId: pId, processName: pName },
        };
      }
      case "payment": {
        const pName = (processName || "").trim();
        const pId = processId || "process-payment-default";
        const isSpecific = Boolean(
          pName &&
          pName.toLowerCase() !== "payment" &&
          pName.toLowerCase() !== "payments"
        );
        const slug = pName
          ? pName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
          : "";

        if (isSpecific) {
          return {
            id: `payment-${slug || pId}`,
            label: pName,
            iconName: "Receipt",
            path: `/invoices?tab=payments&process=${encodeURIComponent(pName)}&processId=${encodeURIComponent(pId)}`,
            workflowPath: `/process?entity=payment&processId=${encodeURIComponent(pId)}&processName=${encodeURIComponent(pName)}`,
            workflowState: { processId: pId, processName: pName, entityType: "payment" },
          };
        }

        return {
          id: "payments",
          label: "Payments",
          iconName: "Receipt",
          path: "/invoices?tab=payments",
          workflowPath: `/process?entity=payment&processId=${encodeURIComponent(pId)}`,
          workflowState: { processId: pId, processName: pName, entityType: "payment" },
        };
      }
      case "task": {
        const pName = (processName || "").trim();
        const pId = processId || "";
        const isSpecific = Boolean(
          pName &&
          pName.toLowerCase() !== "task" &&
          pName.toLowerCase() !== "all tasks" &&
          pName.toLowerCase() !== "general tasks"
        );
        const slug = pName
          ? pName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
          : "";

        return {
          id: isSpecific ? `task-wf-${slug || pId}` : "tasks",
          label: isSpecific ? pName : "Tasks",
          iconName: "CheckSquare",
          path: isSpecific ? `/tasks?workflow=${encodeURIComponent(pId || pName)}` : "/tasks",
          workflowPath: pId
            ? `/process?entity=task&processId=${encodeURIComponent(pId)}&processName=${encodeURIComponent(pName)}`
            : "/process?entity=task",
          workflowState: { processId: pId, processName: pName, entityType: "task" },
        };
      }
    }
  };

  const target = getEntityConfig();
  const inSidebar = (isInSidebar && (isInSidebar(target.id) || isInSidebar(target.path))) ||
    isInWorkspace(target.id) || isInWorkspace(target.path);

  // 1. Edit Workflow
  const handleEditWorkflow = () => {
    navigate(target.workflowPath, {
      state: target.workflowState,
    });
  };

  // 2. Add / Remove from Sidebar
  const handleRemoveFromSidebar = () => {
    if (removeFromSidebar) {
      removeFromSidebar(target.id);
    } else {
      removeFromWorkspace(target.id);
    }
    toast.success(`"${target.label}" removed from sidebar`);
  };

  const handleOpenAddModal = () => {
    setCustomItemName(target.label);
    const defaultSec = config.sections.find((s) => s.id === "workspace") || config.sections[0];
    setSelectedSectionId(defaultSec?.id || "");
    setSelectedIconName(target.iconName || "LayoutDashboard");
    setIsAddModalOpen(true);
  };

  const handleConfirmAddToSidebar = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const finalLabel = customItemName.trim() || target.label;
    const secId = selectedSectionId || config.sections[0]?.id || "workspace";
    const targetSec = config.sections.find((s) => s.id === secId) || config.sections[0];

    addToSidebar(secId, {
      id: target.id,
      label: finalLabel,
      iconName: selectedIconName || target.iconName || "LayoutDashboard",
      path: target.path,
    });
    toast.success(`"${finalLabel}" added to ${targetSec?.title || "sidebar"}`);
    setIsAddModalOpen(false);
  };

  // Default button styling if not provided
  const defaultBtnClass =
    "p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs";

  return (
    <>
      <div className={`relative inline-block ${className}`}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={buttonClassName || defaultBtnClass}
              aria-label={`Configure ${target.label} workflow`}
              title={`Configure ${target.label} workflow`}
            >
              <Settings className="w-4 h-4 text-fg-tertiary hover:text-fg transition-colors" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align={align}
            sideOffset={6}
            className="w-52 p-1 rounded-xl shadow-lg border border-line/90 bg-surface z-[99999] space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
          >
            {(extraItems || []).map((it) => (
              <DropdownMenuItem
                key={it.label}
                onClick={it.onClick}
                data-testid={it.testId}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-fg-secondary focus:bg-surface-muted hover:bg-surface-muted data-[highlighted]:bg-surface-muted rounded-lg cursor-pointer transition-colors outline-none"
              >
                {it.icon}
                <span className="whitespace-nowrap">{it.label}</span>
              </DropdownMenuItem>
            ))}
            {/* 1. Edit workflow */}
            {readOnly ? (
              <DropdownMenuItem
                disabled
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-fg-subtle rounded-lg outline-none"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">Managed by Mantra</span>
              </DropdownMenuItem>
            ) : (
            <DropdownMenuItem
              onClick={handleEditWorkflow}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-fg-secondary focus:bg-surface-muted focus:text-fg hover:bg-surface-muted hover:text-fg data-[highlighted]:bg-surface-muted data-[highlighted]:text-fg rounded-lg cursor-pointer transition-colors outline-none"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-fg-muted shrink-0" />
              <span className="whitespace-nowrap">Edit workflow</span>
            </DropdownMenuItem>
            )}

            {/* 2. Add to sidebar / Remove from sidebar */}
            {inSidebar ? (
              <DropdownMenuItem
                onClick={handleRemoveFromSidebar}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors outline-none text-accent-rose-fg-600 focus:bg-surface-muted focus:text-accent-rose-fg-600 hover:bg-surface-muted hover:text-accent-rose-fg-600 data-[highlighted]:bg-surface-muted data-[highlighted]:text-accent-rose-fg-600"
              >
                <FolderMinus className="w-3.5 h-3.5 text-accent-rose-fg-500 shrink-0" />
                <span className="whitespace-nowrap">Remove from sidebar</span>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onClick={handleOpenAddModal}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors outline-none text-fg-secondary focus:bg-surface-muted focus:text-fg hover:bg-surface-muted hover:text-fg data-[highlighted]:bg-surface-muted data-[highlighted]:text-fg"
              >
                <FolderPlus className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                <span className="whitespace-nowrap">Add to sidebar</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Common Add to Sidebar Modal Dialog */}
      <AddToSidebarModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        sections={config.sections}
        initialPath={target.path}
        initialLabel={target.label}
        initialIconName={target.iconName}
        onAdd={(sectionId, item) => {
          addToSidebar(sectionId, item);
          toast.success(`Added "${item.label}" to sidebar`);
        }}
      />
    </>
  );
};

export default WorkflowGearDropdown;
