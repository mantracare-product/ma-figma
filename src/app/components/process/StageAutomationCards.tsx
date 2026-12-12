import React, { useRef, useState, useEffect } from "react";
import { useDrag, useDrop } from "react-dnd";
import {
  GripVertical,
  Plus,
  GitBranch,
  Layers,
  PhoneCall,
  MessageSquare,
  MessageCircle,
  Mail,
  FileText,
  Clock,
  Zap,
  UserCheck,
  ClipboardList,
  Globe,
  Calendar,
  Volume2,
  Trash2,
  Copy,
  Info,
  Pencil,
  MoreVertical,
  Lock,
} from "lucide-react";
import type { WorkflowStep } from "../../types/workflow";
import { isParallelStep } from "../../../lib/automationTree";
import { Tooltip } from "../ui/Tooltip";

export interface StageAutomationCardsProps {
  stageId: string;
  stageName: string;
  steps: WorkflowStep[];
  onStepsChange: (steps: WorkflowStep[]) => void;
  onAddAutomation: () => void;
  onEditStep: (step: WorkflowStep) => void;
  onDuplicateStep?: (step: WorkflowStep) => void;
  onDeleteStep?: (stepId: string) => void;
}

const STEP_ICON_MAP: Record<string, React.ReactNode> = {
  phonecall: <PhoneCall className="w-4 h-4" />,
  callaction: <PhoneCall className="w-4 h-4" />,
  callhangup: <PhoneCall className="w-4 h-4" />,
  messagecircle: <MessageCircle className="w-4 h-4" />,
  whatsapp: <MessageCircle className="w-4 h-4" />,
  messagesquare: <MessageSquare className="w-4 h-4" />,
  sms: <MessageSquare className="w-4 h-4" />,
  mail: <Mail className="w-4 h-4" />,
  email: <Mail className="w-4 h-4" />,
  filetext: <FileText className="w-4 h-4" />,
  autoinvoice: <FileText className="w-4 h-4" />,
  clipboardlist: <ClipboardList className="w-4 h-4" />,
  calendar: <Calendar className="w-4 h-4" />,
  scheduleappointment: <Calendar className="w-4 h-4" />,
  clock: <Clock className="w-4 h-4" />,
  zap: <Zap className="w-4 h-4" />,
  usercheck: <UserCheck className="w-4 h-4" />,
  assignhuman: <UserCheck className="w-4 h-4" />,
  globe: <Globe className="w-4 h-4" />,
  volume2: <Volume2 className="w-4 h-4" />,
  parallel: <Layers className="w-4 h-4" />,
  layers: <Layers className="w-4 h-4" />,
};

function getStepIcon(step: WorkflowStep) {
  if (isParallelStep(step)) {
    return <Layers className="w-4 h-4" />;
  }
  const key = (step.stepKey || step.iconKey || "").toLowerCase();
  return STEP_ICON_MAP[key] || <Zap className="w-4 h-4" />;
}

function getTriggerBadge(trigger?: string) {
  if (trigger === "exit" || trigger === "exit_stage" || trigger === "stage.exit") {
    return {
      label: "On exit",
      className: "bg-accent-indigo-50 text-accent-indigo-fg-700 border-accent-indigo-200",
      dot: "bg-accent-indigo-500",
      tooltip: "Runs automatically when a record exits this stage.",
    };
  }
  return {
    label: "On entry",
    className: "bg-success-50 text-success-fg-700 border-success-200",
    dot: "bg-success-500",
    tooltip: "Runs automatically when a record enters this stage.",
  };
}

function getStepSummaryTooltip(step: WorkflowStep): string {
  if (isParallelStep(step)) {
    const branchCount = step.branches?.length || 2;
    const totalSteps = step.branches?.reduce((acc, b) => acc + (b.steps?.length || 0), 0) || 0;
    return `Parallel branches: runs ${branchCount} branches concurrently (${totalSteps} total step${totalSteps === 1 ? "" : "s"}).`;
  }
  const parts: string[] = [];
  if (step.delayValue && step.delayValue > 0) {
    parts.push(`delay of ${step.delayValue} ${step.delayUnit || "min"}`);
  }
  if (step.executionType === "parallel") {
    parts.push("runs in parallel");
  }
  if (step.params?.conditionsEnabled) {
    parts.push("active conditions");
  }
  if (step.params?.actionReason) {
    parts.push(`reason: "${step.params.actionReason}"`);
  }
  if (parts.length === 0) {
    return "Runs automatically on stage transition without delay.";
  }
  return `Configured with ${parts.join(", ")}.`;
}

interface DraggableCardProps {
  step: WorkflowStep;
  index: number;
  stageId: string;
  moveCard: (dragIndex: number, hoverIndex: number) => void;
  onEdit: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onToggleEnabled: (e: React.MouseEvent) => void;
}

const DraggableAutomationCard: React.FC<DraggableCardProps> = ({
  step,
  index,
  stageId,
  moveCard,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleEnabled,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const badge = getTriggerBadge(step.trigger);
  const isEnabled = step.enabled !== false;
  const tooltipText = getStepSummaryTooltip(step);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  const [{ isDragging }, drag] = useDrag({
    type: `AUTOMATION_CARD_${stageId}`,
    item: { index },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const [{ isOver }, drop] = useDrop({
    accept: `AUTOMATION_CARD_${stageId}`,
    hover(item: { index: number }, monitor) {
      if (!ref.current) return;
      const dragIndex = item.index;
      const hoverIndex = index;
      if (dragIndex === hoverIndex) return;

      const hoverBoundingRect = ref.current.getBoundingClientRect();
      const hoverMiddleY = (hoverBoundingRect.bottom - hoverBoundingRect.top) / 2;
      const clientOffset = monitor.getClientOffset();
      if (!clientOffset) return;
      const hoverClientY = clientOffset.y - hoverBoundingRect.top;

      if (dragIndex < hoverIndex && hoverClientY < hoverMiddleY) return;
      if (dragIndex > hoverIndex && hoverClientY > hoverMiddleY) return;

      moveCard(dragIndex, hoverIndex);
      item.index = hoverIndex;
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
    }),
  });

  drag(drop(ref));

  return (
    <div
      ref={ref}
      onClick={onEdit}
      className={`group relative flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border bg-surface shadow-2xs hover:shadow-xs transition-all cursor-pointer ${
        isOver
          ? "border-primary-400 bg-primary-50/30 scale-[1.005]"
          : isEnabled
          ? "border-line-alt/90 hover:border-line-strong-alt"
          : "border-line-alt/60 bg-surface-subtle/50 opacity-60"
      } ${isDragging ? "opacity-30 scale-95" : ""}`}
      style={{ fontFamily: "DM Sans, sans-serif" }}
    >
      {/* Left: Drag Handle + Icon + Name + Lane Badge + Tooltip */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div
          className="text-fg-faint-alt group-hover:text-fg-muted-alt cursor-grab active:cursor-grabbing p-0.5 -ml-1 transition-colors"
          onClick={(e) => e.stopPropagation()}
          title="Drag to reorder"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
            isParallelStep(step)
              ? "bg-accent-purple-50 border-accent-purple-200 text-accent-purple-fg-600"
              : "bg-primary-50 border-primary-100 text-primary-fg-600"
          }`}
        >
          {getStepIcon(step)}
        </div>

        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span
            className={`text-sm font-semibold truncate ${
              isEnabled ? "text-fg-alt" : "text-fg-muted-alt line-through"
            }`}
          >
            {step.name}
          </span>

          {/* Lane Badge */}
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${badge.className}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
            <span>{badge.label}</span>
          </span>

          {/* Fixed Action Badge */}
          {(step.isFixed || (step as any).isFixedAction) && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-warning-50 text-warning-fg-700 border border-warning-200 shrink-0">
              <Lock className="w-2.5 h-2.5" />
              <span>Fixed Action</span>
            </span>
          )}

          {/* Parallel Branch Badge */}
          {isParallelStep(step) && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-accent-purple-50 text-accent-purple-fg-700 border border-accent-purple-200 shrink-0">
              <Layers className="w-3 h-3" />
              <span>{step.branches?.length || 2} branches</span>
            </span>
          )}

          {/* Parameters & Delay Info Tooltip */}
          <Tooltip text={tooltipText} placement="top">
            <span
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center text-fg-subtle-alt hover:text-fg-tertiary-alt cursor-help p-0.5"
            >
              <Info className="w-3.5 h-3.5" />
            </span>
          </Tooltip>
        </div>
      </div>

      {/* Right: On/Off Toggle + Overflow Menu */}
      <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
        {/* Micro Toggle Switch */}
        <button
          type="button"
          onClick={onToggleEnabled}
          className={`w-7 h-4 rounded-full transition-colors relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-500/40 ${
            isEnabled ? "bg-primary-600" : "bg-surface-stronger-alt"
          }`}
          title={isEnabled ? "Active (click to pause)" : "Paused (click to activate)"}
          aria-label={isEnabled ? "Disable automation" : "Enable automation"}
        >
          <span
            className={`absolute top-0.5 w-3 h-3 rounded-full bg-surface transition-transform ${
              isEnabled ? "right-0.5" : "left-0.5"
            }`}
          />
        </button>

        {/* Overflow Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-1 rounded-lg hover:bg-surface-muted-alt text-fg-subtle-alt hover:text-fg-secondary-alt transition-colors cursor-pointer"
            title="More actions"
            aria-label="More actions"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-32 bg-surface rounded-xl border border-line-alt shadow-lg py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-fg-secondary-alt hover:bg-surface-subtle transition-colors text-left cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-fg-muted-alt" />
                <span>Edit</span>
              </button>

              {onDuplicate && !(step.isFixed || (step as any).isFixedAction) && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicate();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-fg-secondary-alt hover:bg-surface-subtle transition-colors text-left cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-fg-muted-alt" />
                  <span>Duplicate</span>
                </button>
              )}

              {onDelete && (
                step.isFixed || (step as any).isFixedAction ? (
                  <div
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-fg-subtle-alt bg-surface-subtle/50 text-left border-t border-line-subtle-alt cursor-not-allowed select-none"
                    title="System action is fixed for this stage and cannot be removed"
                  >
                    <Lock className="w-3.5 h-3.5 text-fg-subtle-alt" />
                    <span>Fixed Action</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-danger-fg-600 hover:bg-danger-50 transition-colors text-left border-t border-line-subtle-alt cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />
                    <span>Delete</span>
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function StageAutomationCards({
  stageId,
  stageName,
  steps,
  onStepsChange,
  onAddAutomation,
  onEditStep,
  onDuplicateStep,
  onDeleteStep,
}: StageAutomationCardsProps) {
  const moveCard = (dragIndex: number, hoverIndex: number) => {
    const updated = [...steps];
    const [removed] = updated.splice(dragIndex, 1);
    updated.splice(hoverIndex, 0, removed);
    onStepsChange(updated);
  };

  const toggleStepEnabled = (stepId: string) => {
    const updated = steps.map((s) =>
      s.id === stepId ? { ...s, enabled: s.enabled === false ? true : false } : s
    );
    onStepsChange(updated);
  };

  if (steps.length === 0) {
    return (
      <div className="flex items-center justify-between px-4 py-3.5 rounded-xl border border-dashed border-line-strong-alt bg-surface-subtle/50">
        <span className="text-xs font-medium text-fg-muted-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
          No automations yet
        </span>
        <button
          type="button"
          onClick={onAddAutomation}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emphasis-soft-alt3 hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          style={{ fontFamily: "DM Sans, sans-serif" }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add automation</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2 animate-in fade-in duration-150">
      {steps.map((step, idx) => (
        <DraggableAutomationCard
          key={step.id || idx}
          step={step}
          index={idx}
          stageId={stageId}
          moveCard={moveCard}
          onEdit={() => onEditStep(step)}
          onDuplicate={
            onDuplicateStep
              ? () => onDuplicateStep(step)
              : undefined
          }
          onToggleEnabled={(e) => {
            e.stopPropagation();
            toggleStepEnabled(step.id);
          }}
          onDelete={
            onDeleteStep
              ? () => onDeleteStep(step.id)
              : undefined
          }
        />
      ))}
    </div>
  );
}
