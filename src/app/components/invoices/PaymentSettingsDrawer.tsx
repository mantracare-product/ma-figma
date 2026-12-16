import React, { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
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

  const handleAdd = () => {
    const val = inputValue.trim();
    if (!val) {
      toast.error(
        activeTab === "methods"
          ? "Type a method name first"
          : activeTab === "types"
          ? "Type a type name first"
          : "Type an insurance provider name first"
      );
      return;
    }
    if (activeTab === "methods") {
      setMethods(addPaymentMethod(val));
      toast.success(`Added method "${val}"`);
    } else if (activeTab === "types") {
      setTypes(addPaymentType(val));
      toast.success(`Added type "${val}"`);
    } else {
      setProviders(addInsuranceProvider(val));
      toast.success(`Added insurance provider "${val}"`);
    }
    setInputValue("");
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
              ? "Search or enter method (e.g. UPI, Zelle)..."
              : activeTab === "types"
              ? "Search or enter type (e.g. Corporate, EMI)..."
              : "Search or enter insurance provider..."
          }
          primaryAction={{
            label: "Add Option",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: handleAdd,
          }}
        />
        <TableComponent<PaymentOptionItem>
          data={filteredItems}
          columns={columns}
          rowActions={rowActions}
          defaultRowsPerPage={20}
          emptyMessage={`No ${activeTab} found. Click "Add Option" to add "${inputValue.trim()}".`}
        />
      </div>
    </CustomSideDrawer>
  );
}
