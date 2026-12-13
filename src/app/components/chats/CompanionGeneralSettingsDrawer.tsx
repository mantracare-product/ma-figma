import React, { useEffect, useState } from "react";
import DrawerShell from "../ui/DrawerShell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Check, Settings } from "lucide-react";
import { toast } from "sonner";
import {
  CompanionGeneralSettings,
  CompanionResponsibleEntity,
} from "../../../lib/companionWidgetStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";

interface CompanionGeneralSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CompanionGeneralSettings;
  onSave: (next: CompanionGeneralSettings) => void;
}

export default function CompanionGeneralSettingsDrawer({
  isOpen,
  onClose,
  settings,
  onSave,
}: CompanionGeneralSettingsDrawerProps) {
  const processes = getStoredProcesses();
  const [autoCreateOneOnOneRoom, setAutoCreateOneOnOneRoom] = useState(
    settings.autoCreateOneOnOneRoom
  );
  const [autoAddToGroup, setAutoAddToGroup] = useState(
    Boolean(settings.autoAddToGroup)
  );
  const [responsibleSourceEntity, setResponsibleSourceEntity] =
    useState<CompanionResponsibleEntity>(settings.responsibleSourceEntity);
  const [responsiblePipelineId, setResponsiblePipelineId] = useState(
    settings.responsiblePipelineId || processes[0]?.id || "1"
  );

  useEffect(() => {
    if (!isOpen) return;
    setAutoCreateOneOnOneRoom(settings.autoCreateOneOnOneRoom);
    setAutoAddToGroup(Boolean(settings.autoAddToGroup));
    setResponsibleSourceEntity(settings.responsibleSourceEntity);
    setResponsiblePipelineId(settings.responsiblePipelineId || processes[0]?.id || "1");
  }, [isOpen, settings]);

  const handleSave = () => {
    onSave({
      autoCreateOneOnOneRoom,
      autoAddToGroup,
      responsibleSourceEntity,
      responsiblePipelineId,
    });
    toast.success("Companion general settings saved");
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Companion General Settings"
      subtitle="Configure automatic 1-on-1 client chat rooms and responsible routing"
      icon={<Settings className="w-4 h-4" />}
      width="max-w-lg"
      bodyClassName="p-6 space-y-5"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg text-fg-secondary hover:bg-surface-muted border border-line cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-xs font-bold rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save Settings
          </button>
        </div>
      }
    >
      <div className="border border-line rounded-xl bg-surface p-4 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="block text-xs font-bold text-fg">
              Automatic 1-on-1 Client Chat Room
            </span>
            <span className="block text-[11px] text-fg-muted mt-0.5">
              Automatically create a one-on-one chat room between each client and their assigned team member in My Chat.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoCreateOneOnOneRoom}
            onClick={() => setAutoCreateOneOnOneRoom((v) => !v)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              autoCreateOneOnOneRoom ? "bg-primary-600" : "bg-surface-strong"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                autoCreateOneOnOneRoom ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="pt-3 border-t border-line-subtle flex items-center justify-between gap-4">
          <div>
            <span className="block text-xs font-bold text-fg">
              Add Automatic Room to Group
            </span>
            <span className="block text-[11px] text-fg-muted mt-0.5">
              When a new automatic chat room is created for a client, also add it inside the group.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoAddToGroup}
            onClick={() => setAutoAddToGroup((v) => !v)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              autoAddToGroup ? "bg-primary-600" : "bg-surface-strong"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                autoAddToGroup ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="pt-3 border-t border-line-subtle space-y-4">
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
              Pick Responsible Team Member From Entity
            </label>
            <Select
              value={responsibleSourceEntity}
              onValueChange={(val) =>
                setResponsibleSourceEntity(val as CompanionResponsibleEntity)
              }
            >
              <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                <SelectValue placeholder="Select entity..." />
              </SelectTrigger>
              <SelectContent className="z-[700]">
                <SelectItem value="process">Process / Pipeline</SelectItem>
                <SelectItem value="client">Client (Contact Owner)</SelectItem>
                <SelectItem value="appointment">Appointment (Assigned Provider)</SelectItem>
                <SelectItem value="task">Task (Task Responsible)</SelectItem>
                <SelectItem value="invoice">Invoice (Billing Owner)</SelectItem>
                <SelectItem value="insurance">Insurance (Insurance Coordinator)</SelectItem>
                <SelectItem value="claim">Claim (Claims Specialist)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {responsibleSourceEntity === "process" && (
            <div>
              <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
                Pipeline
              </label>
              <Select
                value={responsiblePipelineId}
                onValueChange={(val) => setResponsiblePipelineId(val)}
              >
                <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                  <SelectValue placeholder="Select pipeline..." />
                </SelectTrigger>
                <SelectContent className="z-[700]">
                  {processes.map((proc) => (
                    <SelectItem key={proc.id} value={proc.id}>
                      {proc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-fg-muted mt-1">
                The 1-on-1 chat room will automatically pair the client with the responsible team member from this pipeline.
              </p>
            </div>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
