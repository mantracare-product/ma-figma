// ShareRecipientPicker.tsx
import React, { useState, useRef, useMemo } from "react";
import { Search, X, Plus, Check, Upload } from "lucide-react";
import { toast } from "sonner";
import { ShareClient, ShareLiteralRecipient, ShareChannel } from "./shareTypes";
import { getStoredClients } from "../../../lib/clientsStore";
import { useContactCategories } from "../../../lib/contactCategoriesStore";
import { PhoneInputRenderer } from "../fields/FieldInputRenderer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

interface MockClient extends ShareClient {
  status: "Active" | "Lead" | "Inactive";
  category: string;
}

const MOCK_CLIENTS: MockClient[] = [
  { id: "c1", name: "Sarah Johnson", email: "sarah.j@email.com", phone: "+1 (555) 123-4567", status: "Active", category: "Patient" },
  { id: "c2", name: "Michael Chen", email: "mchen@email.com", phone: "+1 (555) 987-6543", status: "Lead", category: "Lead" },
  { id: "c3", name: "Emily Davis", email: "emily.d@email.com", phone: "+1 (555) 432-1098", status: "Active", category: "Patient" },
  { id: "c4", name: "Robert Wilson", email: "rwilson@email.com", phone: "+1 (555) 456-7890", status: "Inactive", category: "Patient" },
  { id: "c5", name: "Jessica Brown", email: "jbrown@email.com", phone: "+1 (555) 765-4321", status: "Lead", category: "Lead" },
  { id: "c6", name: "David Martinez", email: "d.martinez@email.com", phone: "+1 (555) 345-6789", status: "Active", category: "Patient" },
  { id: "c7", name: "Lisa Anderson", email: "l.anderson@email.com", phone: "+1 (555) 789-0123", status: "Active", category: "Patient" },
  { id: "c8", name: "James Taylor", email: "jtaylor@email.com", phone: "+1 (555) 678-9012", status: "Lead", category: "Lead" },
];

type RecipientSourceMode = "contacts" | "direct";

interface ShareRecipientPickerProps {
  channel: ShareChannel;
  selectedClients: ShareClient[];
  onClientsChange: (clients: ShareClient[]) => void;
  selectedLiterals: ShareLiteralRecipient[];
  onLiteralsChange: (literals: ShareLiteralRecipient[]) => void;
}

export default function ShareRecipientPicker({
  channel,
  selectedClients,
  onClientsChange,
  selectedLiterals,
  onLiteralsChange,
}: ShareRecipientPickerProps) {
  const categories = useContactCategories();

  const [sourceMode, setSourceMode] = useState<RecipientSourceMode>("contacts");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [literalInput, setLiteralInput] = useState("");
  const csvInputRef = useRef<HTMLInputElement>(null);

  const availableClients: MockClient[] = useMemo(() => {
    try {
      const stored = getStoredClients();
      if (stored && stored.length > 0) {
        const mapped: MockClient[] = stored.map((c: any) => ({
          id: c.id,
          name: c.name,
          email: c.email || "",
          phone: c.phone || "",
          status: (c.status as any) || "Active",
          category: c.category || c.type || "Patient",
        }));
        const seenIds = new Set(mapped.map((m) => m.id));
        const extraMocks = MOCK_CLIENTS.filter((m) => !seenIds.has(m.id));
        return [...mapped, ...extraMocks];
      }
    } catch {}
    return MOCK_CLIENTS;
  }, []);

  const filteredClients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return availableClients.filter((c) => {
      if (categoryFilter !== "all" && c.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [availableClients, searchQuery, categoryFilter]);

  const handleToggleClient = (client: ShareClient) => {
    const exists = selectedClients.some((c) => c.id === client.id);
    if (exists) {
      onClientsChange(selectedClients.filter((c) => c.id !== client.id));
    } else {
      onClientsChange([...selectedClients, client]);
    }
  };

  const validateLiteral = (val: string): boolean => {
    if (channel === "email") {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    }
    if (channel === "patient_app") {
      return val.trim().length >= 2;
    }
    const digits = val.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15;
  };

  const handleAddLiteral = () => {
    const val = literalInput.trim();
    if (!val) return;
    if (!validateLiteral(val)) {
      const expected =
        channel === "email"
          ? "valid email address"
          : channel === "patient_app"
          ? "patient identifier"
          : "valid phone number";
      toast.error(`Please enter a ${expected}`);
      return;
    }
    if (selectedLiterals.some((r) => r.value.toLowerCase() === val.toLowerCase())) {
      toast.error("Recipient already added");
      return;
    }
    onLiteralsChange([
      ...selectedLiterals,
      { id: `lit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, value: val },
    ]);
    setLiteralInput("");
  };

  const handleCsvDirectImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const existing = new Set(selectedLiterals.map((l) => l.value.toLowerCase()));
      const added: ShareLiteralRecipient[] = [];
      lines.forEach((line, idx) => {
        if (idx === 0 && /^(name|phone|email|mobile|contact)/i.test(line)) return;
        const parts = line.split(",").map((p) => p.replace(/^["']|["']$/g, "").trim()).filter(Boolean);
        parts.forEach((part) => {
          if (validateLiteral(part) && !existing.has(part.toLowerCase())) {
            existing.add(part.toLowerCase());
            added.push({
              id: `csv-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              value: part,
            });
          }
        });
      });
      if (added.length === 0) {
        toast.error(`No valid ${channel === "email" ? "email addresses" : "phone numbers"} found in CSV`);
      } else {
        onLiteralsChange([...selectedLiterals, ...added]);
        toast.success(`Added ${added.length} recipient${added.length === 1 ? "" : "s"} from CSV`);
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  };

  const totalCount = selectedClients.length + selectedLiterals.length;
  const directLabel =
    channel === "email"
      ? "Email Address"
      : channel === "patient_app"
      ? "Patient Identifier"
      : "Phone Number";

  const directPlaceholder =
    channel === "email"
      ? "Enter email address..."
      : channel === "patient_app"
      ? "Enter patient name / email / ID..."
      : "Enter phone number...";

  return (
    <div className="space-y-3 text-left">
      {/* 1. Recipient Type Dropdown */}
      <div className="space-y-1.5">
        <label
          className="block text-xs font-semibold text-fg-secondary-alt"
          style={{ fontFamily: "DM Sans, sans-serif" }}
        >
          Select Recipient Type
        </label>
        <Select
          value={sourceMode}
          onValueChange={(v) => setSourceMode(v as RecipientSourceMode)}
        >
          <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
            <SelectValue placeholder="Choose recipient source" />
          </SelectTrigger>
          <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg">
            <SelectItem value="contacts" className="text-xs rounded-lg cursor-pointer">
              Contacts
            </SelectItem>
            <SelectItem value="direct" className="text-xs rounded-lg cursor-pointer">
              {directLabel}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 2A. Contacts Mode: Search + Category Filter + Multi-select List */}
      {sourceMode === "contacts" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-fg-subtle-alt absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contacts..."
                className="w-full h-9 pl-8 pr-3 border border-border rounded-xl text-xs focus:outline-none focus:border-primary-500 bg-surface text-fg"
                style={{ fontFamily: "Outfit, sans-serif" }}
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-36 h-9 px-3 rounded-xl border-line bg-surface text-xs text-fg shadow-none shrink-0">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                <SelectItem value="all" className="text-xs rounded-lg cursor-pointer">
                  All Categories
                </SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-xs rounded-lg cursor-pointer">
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-xl border border-border bg-surface max-h-52 overflow-y-auto divide-y divide-line-subtle">
            {filteredClients.length === 0 ? (
              <div
                className="px-4 py-4 text-xs text-center text-fg-muted-alt"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                No matching contacts found
              </div>
            ) : (
              filteredClients.map((client) => {
                const isChecked = selectedClients.some((c) => c.id === client.id);
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => handleToggleClient(client)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left cursor-pointer transition-colors ${
                      isChecked ? "bg-primary-500/10" : "hover:bg-surface-subtle"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-xs font-semibold truncate text-fg"
                        style={{ fontFamily: "DM Sans, sans-serif" }}
                      >
                        {client.name}
                      </p>
                      <p
                        className="text-[11px] text-fg-muted truncate"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {channel === "email" ? client.email || "-" : client.phone || "-"}
                      </p>
                    </div>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked ? "bg-brand border-brand text-white" : "border-line bg-surface"
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 2B. Direct Phone Number / Email Mode + CSV Upload (single row, icon buttons) */}
      {sourceMode === "direct" && (
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            {channel !== "email" && channel !== "patient_app" ? (
              <PhoneInputRenderer
                value={literalInput}
                onChange={setLiteralInput}
                borderClass="border-line bg-surface focus-within:border-primary-500"
              />
            ) : (
              <input
                type="text"
                value={literalInput}
                onChange={(e) => setLiteralInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddLiteral();
                  }
                }}
                placeholder={directPlaceholder}
                className="w-full h-9 px-3 border border-border rounded-xl text-xs focus:outline-none focus:border-primary-500 bg-surface text-fg"
                style={{ fontFamily: "Outfit, sans-serif" }}
              />
            )}
          </div>
          <button
            type="button"
            onClick={handleAddLiteral}
            title="Add"
            className="w-9 h-9 bg-emphasis text-fg-on-emphasis rounded-xl hover:bg-emphasis/90 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,.txt"
            onChange={handleCsvDirectImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            title="Import CSV"
            className="w-9 h-9 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-fg-secondary transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. Selected Recipient Chips */}
      {totalCount === 0 ? (
        <p className="text-xs text-fg-subtle-alt italic py-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
          No recipients selected yet
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
          {selectedClients.map((client) => (
            <span
              key={client.id}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-primary-500/10 border border-primary-500/30 text-xs text-fg"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <span className="font-medium truncate max-w-[160px]">{client.name}</span>
              <span className="text-fg-muted text-[10px]">
                ({channel === "email" ? client.email || "-" : client.phone || "-"})
              </span>
              <button
                type="button"
                onClick={() => onClientsChange(selectedClients.filter((c) => c.id !== client.id))}
                className="p-0.5 hover:bg-surface-muted rounded-full transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}

          {selectedLiterals.map((lit) => (
            <span
              key={lit.id}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-surface-subtle border border-border text-xs text-fg-secondary"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <span className="font-medium">{lit.value}</span>
              <button
                type="button"
                onClick={() => onLiteralsChange(selectedLiterals.filter((r) => r.id !== lit.id))}
                className="p-0.5 hover:bg-surface-muted rounded-full transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

    </div>
  );
}
