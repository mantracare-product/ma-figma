import React, { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
import { Modal } from "../ui/Modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent, TableColumn, TableRowAction } from "../ui/TableComponent";
import {
  PaymentOptionItem,
  PAYMENT_SETTINGS_EVENT,
  getPaymentMethods,
  addPaymentMethod,
  togglePaymentMethodActive,
  deletePaymentMethod,
  getPaymentTypes,
  addPaymentType,
  togglePaymentTypeActive,
  deletePaymentType,
  getInsuranceProviders,
  addInsuranceProvider,
  toggleInsuranceProviderActive,
  deleteInsuranceProvider,
} from "../../../lib/paymentSettingsStore";

export interface PaymentSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "methods" | "types" | "providers";
}

export default function PaymentSettingsDrawer({
  isOpen,
  onClose,
  initialTab = "methods",
}: PaymentSettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<"methods" | "types" | "providers">(initialTab);
  const [methods, setMethods] = useState<PaymentOptionItem[]>(getPaymentMethods);
  const [types, setTypes] = useState<PaymentOptionItem[]>(getPaymentTypes);
  const [providers, setProviders] = useState<PaymentOptionItem[]>(getInsuranceProviders);
  const [inputValue, setInputValue] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addKind, setAddKind] = useState<"methods" | "types" | "providers">(initialTab);
  const [addName, setAddName] = useState("");

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    const sync = () => {
      setMethods(getPaymentMethods());
      setTypes(getPaymentTypes());
      setProviders(getInsuranceProviders());
    };
    window.addEventListener(PAYMENT_SETTINGS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PAYMENT_SETTINGS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const items =
    activeTab === "methods" ? methods : activeTab === "types" ? types : providers;

  const filteredItems = useMemo(() => {
    const q = inputValue.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.name.toLowerCase().includes(q));
  }, [items, inputValue]);

  const openAddModal = () => {
    setAddKind(activeTab);
    setAddName("");
    setIsAddModalOpen(true);
  };

  const handleConfirmAdd = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = addName.trim();
    if (!val) {
      toast.error(
        addKind === "methods"
          ? "Please enter a method name"
          : addKind === "types"
          ? "Please enter a type name"
          : "Please enter an insurance provider name"
      );
      return;
    }
    if (addKind === "methods") {
      setMethods(addPaymentMethod(val));
      toast.success(`Added method "${val}"`);
    } else if (addKind === "types") {
      setTypes(addPaymentType(val));
      toast.success(`Added type "${val}"`);
    } else {
      setProviders(addInsuranceProvider(val));
      toast.success(`Added insurance provider "${val}"`);
    }
    setActiveTab(addKind);
    setIsAddModalOpen(false);
    setAddName("");
  };

  const columns: TableColumn<PaymentOptionItem>[] = [
    {
      id: "name",
      header: "Option Name",
      render: (row) => <span className="text-xs font-semibold text-fg">{row.name}</span>,
    },
    {
      id: "createdAt",
      header: "Created At",
      render: (row) => (
        <span className="text-xs text-fg-secondary tabular-nums">
          {row.createdAt ? String(row.createdAt).slice(0, 10) : "2026-01-01"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
            row.active ? "bg-emerald-50 text-emerald-700" : "bg-surface-muted text-fg-muted"
          }`}
        >
          {row.active ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  const rowActions: TableRowAction<PaymentOptionItem>[] = [
    {
      label: "Toggle Active",
      onClick: (row) => {
        if (activeTab === "methods") {
          setMethods(togglePaymentMethodActive(row.id));
        } else if (activeTab === "types") {
          setTypes(togglePaymentTypeActive(row.id));
        } else {
          setProviders(toggleInsuranceProviderActive(row.id));
        }
      },
    },
    {
      label: "Delete",
      onClick: (row) => {
        if (row.source === "System") {
          toast.info("System options cannot be deleted");
          return;
        }
        if (activeTab === "methods") {
          setMethods(deletePaymentMethod(row.id));
        } else if (activeTab === "types") {
          setTypes(deletePaymentType(row.id));
        } else {
          setProviders(deleteInsuranceProvider(row.id));
        }
        toast.success(`Removed "${row.name}"`);
      },
    },
  ];

  return (
    <CustomSideDrawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm:max-w-3xl w-full"
      title={
        <div>
          <h3 className="text-[17px] font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
            Methods &amp; Types
          </h3>
          <p className="text-xs text-fg-muted mt-0.5">
            Manage methods and types available across your organization
          </p>
        </div>
      }
    >
      <div className="py-1 space-y-4">
        <PageTopBar
          isBottomPanelAttached={false}
          modes={[
            { id: "methods", label: "Methods" },
            { id: "types", label: "Types" },
            { id: "providers", label: "Insurance Providers" },
          ]}
          activeMode={activeTab}
          onModeChange={(m) => {
            setActiveTab(m as "methods" | "types" | "providers");
            setInputValue("");
          }}
          searchQuery={inputValue}
          onSearchChange={setInputValue}
          searchPlaceholder={
            activeTab === "methods"
              ? "Search methods..."
              : activeTab === "types"
              ? "Search types..."
              : "Search insurance providers..."
          }
          primaryAction={{
            label: "Add Option",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: openAddModal,
          }}
        />
        <TableComponent<PaymentOptionItem>
          data={filteredItems}
          columns={columns}
          rowActions={rowActions}
          defaultRowsPerPage={20}
          emptyMessage={`No ${activeTab} found.`}
        />
      </div>

      {/* Add Method / Type / Insurance Provider Popup */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Payment Option"
        maxWidth="sm"
        backdropClassName="bg-white/10 backdrop-blur-[3px]"
      >
        <form onSubmit={handleConfirmAdd} className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
              Category
            </label>
            <Select
              value={addKind}
              onValueChange={(v) => setAddKind(v as "methods" | "types" | "providers")}
            >
              <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg">
                <SelectItem value="methods" className="text-xs rounded-lg cursor-pointer">
                  Payment Method
                </SelectItem>
                <SelectItem value="types" className="text-xs rounded-lg cursor-pointer">
                  Payment Type
                </SelectItem>
                <SelectItem value="providers" className="text-xs rounded-lg cursor-pointer">
                  Insurance Provider
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
              {addKind === "methods"
                ? "Method Name *"
                : addKind === "types"
                ? "Type Name *"
                : "Insurance Provider Name *"}
            </label>
            <input
              type="text"
              autoFocus
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder={
                addKind === "methods"
                  ? "e.g. UPI, Zelle, Cheque..."
                  : addKind === "types"
                  ? "e.g. Corporate, EMI..."
                  : "e.g. UnitedHealthcare, Cigna..."
              }
              className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="h-9 px-4 rounded-xl border border-line text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>
        </form>
      </Modal>
    </CustomSideDrawer>
  );
}
