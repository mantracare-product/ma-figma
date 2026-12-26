import React, { useMemo, useState } from "react";
import { Building2, Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { type TableColumn, type TableRowAction } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import BookingSelect from "../../components/appointments/booking/BookingSelect";
import {
  deleteAdminPayer,
  saveAdminPayer,
  toggleAdminPayerActive,
  useAdminPayers,
  type AdminPayer,
} from "../../../lib/adminPayersStore";

export default function AdminPayers() {
  const payers = useAdminPayers();
  const [searchQuery, setSearchQuery] = useState("");
  const [regionFilter, setRegionFilter] = useState<"all" | "US" | "IN">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPayer, setEditingPayer] = useState<AdminPayer | null>(null);

  const [name, setName] = useState("");
  const [payerId, setPayerId] = useState("");
  const [type, setType] = useState<AdminPayer["type"]>("Commercial");
  const [region, setRegion] = useState<"US" | "IN">("US");
  const [policiesText, setPoliciesText] = useState("Gold PPO, Silver HMO, HDHP Saver");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [preauthEmail, setPreauthEmail] = useState("");
  const [address, setAddress] = useState("");

  const openCreate = () => {
    setEditingPayer(null);
    setName("");
    setPayerId("");
    setType("Commercial");
    setRegion("US");
    setPoliciesText("Gold PPO, Silver HMO, HDHP Saver");
    setContactPhone("");
    setContactEmail("");
    setPreauthEmail("");
    setAddress("");
    setDrawerOpen(true);
  };

  const openEdit = (p: AdminPayer) => {
    setEditingPayer(p);
    setName(p.name);
    setPayerId(p.payerId || "");
    setType(p.type);
    setRegion(p.region);
    setPoliciesText((p.policies || []).join(", "));
    setContactPhone(p.contactPhone || "");
    setContactEmail(p.contactEmail || "");
    setPreauthEmail(p.preauthEmail || "");
    setAddress(p.address || "");
    setDrawerOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Payer name is required");
      return;
    }
    const policies = policiesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    saveAdminPayer({
      id: editingPayer?.id || `adm-payer-${Date.now().toString(36)}`,
      name: name.trim(),
      payerId: payerId.trim(),
      type,
      region,
      policies,
      contactPhone: contactPhone.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
      preauthEmail: preauthEmail.trim() || undefined,
      address: address.trim() || undefined,
      active: editingPayer ? editingPayer.active : true,
    });
    toast.success(editingPayer ? "Payer updated" : "Payer added to RCM directory");
    setDrawerOpen(false);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payers.filter((p) => {
      if (regionFilter !== "all" && p.region !== regionFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.payerId} ${p.type} ${p.region} ${(p.policies || []).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [payers, regionFilter, searchQuery]);

  const columns: TableColumn<AdminPayer>[] = [
    {
      key: "name",
      header: "Payer Name",
      minWidth: "220px",
      render: (p) => (
        <span className="text-xs font-semibold text-fg">{p.name}</span>
      ),
    },
    {
      key: "payerId",
      header: "Payer ID (EDI)",
      minWidth: "130px",
      render: (p) => (
        <span className="font-mono text-xs text-fg-secondary">{p.payerId || "—"}</span>
      ),
    },
    {
      key: "type",
      header: "Type",
      minWidth: "120px",
      render: (p) => (
        <span className="text-xs text-fg-secondary">{p.type}</span>
      ),
    },
    {
      key: "region",
      header: "Region",
      minWidth: "110px",
      render: (p) => (
        <span className="text-xs text-fg-secondary">{p.region === "IN" ? "India" : "United States"}</span>
      ),
    },
    {
      key: "policies",
      header: "Policies",
      minWidth: "200px",
      render: (p) => (
        <span className="text-xs text-fg-muted truncate block max-w-[260px]">
          {(p.policies || []).join(", ") || "—"}
        </span>
      ),
    },
    {
      key: "active",
      header: "Status",
      minWidth: "90px",
      render: (p) => (
        <button
          type="button"
          role="switch"
          aria-checked={p.active !== false}
          onClick={(e) => {
            e.stopPropagation();
            toggleAdminPayerActive(p.id, p.active === false);
            toast.success(p.active === false ? `${p.name} enabled` : `${p.name} disabled`);
          }}
          className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
            p.active !== false ? "bg-brand" : "bg-surface-stronger"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
              p.active !== false ? "translate-x-4" : ""
            }`}
          />
        </button>
      ),
    },
  ];

  const rowActions: TableRowAction<AdminPayer>[] = [
    { label: "Edit Payer", onClick: openEdit },
    {
      label: "Delete",
      isDanger: true,
      onClick: (p) => {
        deleteAdminPayer(p.id);
        toast.success(`Removed ${p.name}`);
      },
    },
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-6">
        <PageHeader
          title="RCM Payers"
          subtitle="Master directory of insurance payers available to organizations when adding payers"
        />

        <PageTopBar
          modes={[
            { id: "all", label: "All", badge: payers.length },
            { id: "US", label: "United States", badge: payers.filter((p) => p.region === "US").length },
            { id: "IN", label: "India", badge: payers.filter((p) => p.region === "IN").length },
          ]}
          activeMode={regionFilter}
          onModeChange={(m) => setRegionFilter(m as "all" | "US" | "IN")}
          showSearch={true}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search payers, EDI ID, policies..."
          primaryAction={{
            label: "Add Payer",
            icon: <Plus className="w-4 h-4" />,
            onClick: openCreate,
          }}
        />

        <TableComponent<AdminPayer>
          data={filtered}
          columns={columns}
          getRowId={(p) => p.id}
          rowActions={rowActions}
          onRowClick={openEdit}
          emptyMessage="No payers configured in Admin RCM."
        />
      </div>

      <DrawerShell
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingPayer ? `Edit ${editingPayer.name}` : "Add Payer"}
        subtitle="Master payer details synced to organization payer pickers"
        icon={<Building2 className="w-5 h-5 text-fg-secondary" />}
        width="max-w-[580px]"
        zIndex={650}
        bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-surface-subtle/50"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-muted rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-primary hover:bg-primary/90 rounded-xl shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{editingPayer ? "Save Changes" : "Add Payer"}</span>
            </button>
          </div>
        }
      >
        <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-fg">
              Payer Name <span className="text-danger-fg-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Blue Cross Blue Shield"
              className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-fg">Payer ID (EDI)</label>
              <input
                type="text"
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                placeholder="e.g. 00060"
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-fg">Type</label>
              <BookingSelect
                label="Type"
                roundedClassName="rounded-lg"
                value={type}
                options={["Commercial", "Medicare", "Medicaid", "Private"].map((v) => ({
                  value: v,
                  label: v,
                }))}
                onChange={(v) => setType(v as AdminPayer["type"])}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-fg">Region</label>
            <BookingSelect
              label="Region"
              roundedClassName="rounded-lg"
              value={region}
              options={[
                { value: "US", label: "United States" },
                { value: "IN", label: "India" },
              ]}
              onChange={(v) => setRegion(v as "US" | "IN")}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-fg">Supported Policies (comma-separated)</label>
            <input
              type="text"
              value={policiesText}
              onChange={(e) => setPoliciesText(e.target.value)}
              placeholder="Gold PPO, Silver HMO, HDHP Saver"
              className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-fg">Claims Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="claims@payer.com"
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-fg">Contact Phone</label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-fg">Preauth Email</label>
            <input
              type="email"
              value={preauthEmail}
              onChange={(e) => setPreauthEmail(e.target.value)}
              placeholder="preauth@payer.com"
              className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-fg">Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, city, state, postal code"
              className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg outline-none focus:border-primary"
            />
          </div>
        </div>
      </DrawerShell>
    </div>
  );
}
