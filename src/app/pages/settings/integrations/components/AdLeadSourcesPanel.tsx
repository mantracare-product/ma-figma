import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageTopBar } from "../../../../components/layout/PageTopBar";
import BookingSelect, { type BookingSelectOption } from "../../../../components/appointments/booking/BookingSelect";
import { TableComponent, type TableColumn } from "../../../../components/ui/TableComponent";
import {
  removeLeadSource,
  toggleLeadSourceActive,
  useAdLeadSources,
  type AdLeadSource,
  type AdPlatform,
} from "../../../../../lib/adLeadSourcesStore";

interface AdLeadSourcesPanelProps {
  onAddLeadSource: (initialPlatform?: AdPlatform) => void;
  onSelectSource: (source: AdLeadSource) => void;
}

function platformLabel(platform: AdPlatform): string {
  if (platform === "facebook") return "Facebook Lead Ads";
  if (platform === "instagram") return "Instagram Lead Ads";
  return "Google Ads";
}

export default function AdLeadSourcesPanel({
  onAddLeadSource,
  onSelectSource,
}: AdLeadSourcesPanelProps) {
  const { accounts: metaAccounts, googleAccounts, sources, events } = useAdLeadSources();
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | AdPlatform>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");

  const leadCountBySource = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of events) {
      if (ev.status === "processed") {
        map[ev.sourceId] = (map[ev.sourceId] || 0) + 1;
      }
    }
    return map;
  }, [events]);

  const sourceOptions = useMemo<BookingSelectOption[]>(() => {
    const opts: BookingSelectOption[] = [{ value: "all", label: "Source: All" }];
    const hasMeta = metaAccounts.length > 0;
    const hasFb = hasMeta || sources.some((s) => s.platform === "facebook");
    const hasIg = hasMeta || sources.some((s) => s.platform === "instagram");
    const hasGoogle = googleAccounts.length > 0 || sources.some((s) => s.platform === "google");

    if (hasFb) opts.push({ value: "facebook", label: "Facebook Lead Ads" });
    if (hasIg) opts.push({ value: "instagram", label: "Instagram Lead Ads" });
    if (hasGoogle) opts.push({ value: "google", label: "Google Ads" });
    return opts;
  }, [metaAccounts.length, googleAccounts.length, sources]);

  const accountOptions = useMemo<BookingSelectOption[]>(() => {
    const opts: BookingSelectOption[] = [{ value: "all", label: "Account: All" }];
    if (sourceFilter === "all" || sourceFilter === "facebook" || sourceFilter === "instagram") {
      for (const acc of metaAccounts) {
        opts.push({ value: acc.id, label: acc.accountName });
      }
    }
    if (sourceFilter === "all" || sourceFilter === "google") {
      for (const acc of googleAccounts) {
        opts.push({ value: acc.id, label: acc.accountName });
      }
    }
    return opts;
  }, [sourceFilter, metaAccounts, googleAccounts]);

  const filteredSources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sources.filter((s) => {
      if (sourceFilter !== "all" && s.platform !== sourceFilter) return false;
      if (accountFilter !== "all" && s.accountId !== accountFilter) return false;
      if (!q) return true;
      return `${s.formName} ${s.pageName || ""} ${s.accountName || ""} ${s.platform} ${s.destinationCategory}`
        .toLowerCase()
        .includes(q);
    });
  }, [sources, searchQuery, sourceFilter, accountFilter]);

  const columns: TableColumn<AdLeadSource>[] = [
    {
      id: "formName",
      header: "Lead form",
      minWidth: "200px",
      render: (row) => (
        <span className="text-xs font-semibold text-fg truncate block">{row.formName}</span>
      ),
    },
    {
      id: "pageName",
      header: "Page",
      minWidth: "170px",
      render: (row) => (
        <span className="text-xs text-fg-soft truncate block">
          {row.platform === "google" ? "—" : row.pageName || "—"}
        </span>
      ),
    },
    {
      id: "source",
      header: "Source",
      minWidth: "160px",
      render: (row) => (
        <span className="text-xs font-medium text-fg-soft truncate block">
          {platformLabel(row.platform)}
        </span>
      ),
    },
    {
      id: "account",
      header: "Account",
      minWidth: "180px",
      render: (row) => (
        <span className="text-xs text-fg-soft truncate block">
          {row.accountName || (row.platform === "google" ? "Google Ads" : "—")}
        </span>
      ),
    },
    {
      id: "category",
      header: "Category",
      minWidth: "120px",
      render: (row) => (
        <span className="text-xs font-medium text-fg-soft">
          {row.destinationCategory || "Lead"}
        </span>
      ),
    },
    {
      id: "leads",
      header: "Leads",
      minWidth: "80px",
      render: (row) => (
        <span className="text-xs font-semibold text-fg tabular-nums">
          {leadCountBySource[row.id] || 0}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      minWidth: "90px",
      render: (row) => (
        <button
          type="button"
          role="switch"
          aria-checked={row.active}
          onClick={(e) => {
            e.stopPropagation();
            toggleLeadSourceActive(row.id, !row.active);
            toast.success(row.active ? `${row.formName} paused` : `${row.formName} activated`);
          }}
          className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
            row.active ? "bg-brand" : "bg-surface-stronger"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow transition-transform ${
              row.active ? "translate-x-4" : ""
            }`}
          />
        </button>
      ),
    },
  ];

  return (
    <section
      aria-label="Lead sources"
      className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
    >
      <div>
        <h3
          className="m-0 text-[16px] font-semibold text-fg-soft-alt"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          Lead sources
        </h3>
        <p className="m-0 text-xs text-fg-muted mt-0.5">
          One row per lead form. Several ads can share a form, and each lead records which ad it came from.
        </p>
      </div>

      <PageTopBar
        showSearch={true}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search lead forms..."
        leftElement={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-44">
              <BookingSelect
                label="Source"
                value={sourceFilter}
                onChange={(val) => {
                  setSourceFilter(val as "all" | AdPlatform);
                  setAccountFilter("all");
                }}
                options={sourceOptions}
                placeholder="Source: All"
              />
            </div>
            <div className="w-48">
              <BookingSelect
                label="Account"
                value={accountFilter}
                onChange={setAccountFilter}
                options={accountOptions}
                placeholder="Account: All"
              />
            </div>
          </div>
        }
        primaryAction={{
          label: "Add lead source",
          icon: <Plus className="w-4 h-4" />,
          onClick: () => onAddLeadSource(),
        }}
      />

      <TableComponent<AdLeadSource>
        data={filteredSources}
        columns={columns}
        getRowId={(r) => r.id}
        onRowClick={(r) => onSelectSource(r)}
        rowActions={[
          {
            label: "View details",
            onClick: (r) => onSelectSource(r),
          },
          {
            label: "Remove source",
            isDanger: true,
            onClick: (r) => {
              removeLeadSource(r.id);
              toast.success("Lead source removed (existing contacts kept)");
            },
          },
        ]}
        emptyMessage="No lead sources yet. Click '+ Add lead source' to connect Facebook, Instagram, or Google Ads forms."
      />
    </section>
  );
}
