import React, { useState, useMemo } from "react";
import {
  PlayCircle,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Eye,
  Link as LinkIcon,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import { AdminControlAccordion } from "./components/AdminControlAccordion";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import { HowItWorksModal } from "../../components/help/HowItWorksModal";
import {
  useAdminHowItWorksPopups,
  AdminHowItWorksPopup,
  HOW_IT_WORKS_PAGES,
} from "../../../lib/howItWorksStore";

export default function AdminHowItWorks() {
  const { popups, addPopup, updatePopup, deletePopup } = useAdminHowItWorksPopups();

  const [searchQuery, setSearchQuery] = useState("");
  const [pageFilter, setPageFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminHowItWorksPopup | null>(null);

  // Form fields
  const [page, setPage] = useState<string>("Tasks");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [resourceLink, setResourceLink] = useState("");
  const [bullets, setBullets] = useState<string[]>([]);
  const [bulletInput, setBulletInput] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [scopingRules, setScopingRules] = useState<ScopingRule[]>([]);

  // Live preview modal state
  const [previewItem, setPreviewItem] = useState<AdminHowItWorksPopup | null>(null);

  const filteredItems = useMemo(() => {
    return popups.filter((item) => {
      if (pageFilter !== "All" && item.page !== pageFilter) return false;
      if (statusFilter === "active" && !item.isActive) return false;
      if (statusFilter === "inactive" && item.isActive) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.page.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.resourceLink || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [popups, pageFilter, statusFilter, searchQuery]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setPage("Tasks");
    setTitle("");
    setDescription("");
    setVideoUrl("");
    setThumbnailUrl("");
    setResourceLink("");
    setBullets([]);
    setBulletInput("");
    setIsActive(true);
    setScopingRules([]);
    setIsDrawerOpen(true);
  };

  const handleOpenEdit = (item: AdminHowItWorksPopup) => {
    setEditingItem(item);
    setPage(item.page);
    setTitle(item.title);
    setDescription(item.description);
    setVideoUrl(item.videoUrl || "");
    setThumbnailUrl(item.thumbnailUrl || "");
    setResourceLink(item.resourceLink || "");
    setBullets(item.bullets || []);
    setBulletInput("");
    setIsActive(item.isActive);
    setScopingRules(item.scopingRules || []);
    setIsDrawerOpen(true);
  };

  const handleAddBullet = () => {
    const trimmed = bulletInput.trim();
    if (!trimmed) return;
    setBullets((prev) => [...prev, trimmed]);
    setBulletInput("");
  };

  const handleSave = () => {
    if (!page.trim()) {
      toast.error("Please select or enter a page");
      return;
    }
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }

    const payload = {
      page: page.trim(),
      title: title.trim(),
      description: description.trim(),
      videoUrl: videoUrl.trim(),
      thumbnailUrl: thumbnailUrl.trim(),
      resourceLink: resourceLink.trim(),
      bullets,
      isActive,
      scopingRules,
    };

    if (editingItem) {
      updatePopup(editingItem.id, payload);
      toast.success(`Updated "${payload.title}"`);
    } else {
      addPopup(payload);
      toast.success(`Created "${payload.title}"`);
    }
    setIsDrawerOpen(false);
  };

  const formatScopeSummary = (rules?: ScopingRule[]) => {
    if (!rules || rules.length === 0) return "Global (All)";
    const cats = Array.from(new Set(rules.map((r) => r.industryCategory).filter(Boolean)));
    if (cats.length === 0) return `${rules.length} rule${rules.length === 1 ? "" : "s"}`;
    if (cats.length === 1) return `${cats[0]} (${rules.length})`;
    return `${cats[0]} +${cats.length - 1}`;
  };

  const columns: TableColumn<AdminHowItWorksPopup>[] = [
    {
      key: "title",
      header: "Title",
      render: (item) => (
        <span className="text-xs font-semibold text-fg truncate block max-w-xs">
          {item.title}
        </span>
      ),
    },
    {
      key: "page",
      header: "Page",
      render: (item) => (
        <span className="text-xs font-medium text-fg-secondary">{item.page}</span>
      ),
    },
    {
      key: "videoUrl",
      header: "Video URL",
      render: (item) =>
        item.videoUrl ? (
          <a
            href={item.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-brand-fg hover:underline truncate block max-w-[200px]"
          >
            {item.videoUrl}
          </a>
        ) : (
          <span className="text-xs text-fg-subtle">Placeholder</span>
        ),
    },
    {
      key: "resourceLink",
      header: "Resource Link",
      render: (item) =>
        item.resourceLink ? (
          <span className="text-xs text-fg-secondary truncate block max-w-[200px]">
            {item.resourceLink}
          </span>
        ) : (
          <span className="text-xs text-fg-subtle">None</span>
        ),
    },
    {
      key: "scopingRules",
      header: "Admin Scope",
      render: (item) => (
        <span className="text-xs text-fg-secondary">
          {formatScopeSummary(item.scopingRules)}
        </span>
      ),
    },
  ];

  const rowActions: TableRowAction<AdminHowItWorksPopup>[] = [
    {
      label: "Preview Popup",
      icon: <Eye className="w-3.5 h-3.5" />,
      onClick: (item) => setPreviewItem(item),
    },
    {
      label: "Edit",
      icon: <Edit2 className="w-3.5 h-3.5" />,
      onClick: (item) => handleOpenEdit(item),
    },
    {
      label: "Duplicate",
      icon: <Copy className="w-3.5 h-3.5" />,
      onClick: (item) => {
        addPopup({
          page: item.page,
          title: `${item.title} (Copy)`,
          description: item.description,
          videoUrl: item.videoUrl,
          thumbnailUrl: item.thumbnailUrl,
          resourceLink: item.resourceLink,
          bullets: item.bullets,
          isActive: false,
          scopingRules: item.scopingRules,
        });
        toast.success(`Duplicated "${item.title}"`);
      },
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-500" />,
      onClick: (item) => {
        deletePopup(item.id);
        toast.success(`Deleted "${item.title}"`);
      },
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <div className="w-full px-6 pt-5 space-y-5">
        <PageHeader
          title="How It Works Popups"
          subtitle="Configure page-level How It Works modals, tutorial video URLs, descriptions, resource links, and admin scoping."
        />

        <PageTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by title, page, description, or resource link..."
          leftElement={
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={pageFilter}
                onChange={(e) => setPageFilter(e.target.value)}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="All">All Pages</option>
                {HOW_IT_WORKS_PAGES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
                className="h-[36px] px-3 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          }
          onClearAllFilters={() => {
            setPageFilter("All");
            setStatusFilter("all");
            setSearchQuery("");
          }}
          primaryAction={{
            label: "Add How It Works",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: handleOpenAdd,
          }}
        />

        <TableComponent
          data={filteredItems}
          columns={columns}
          getRowId={(item) => item.id}
          rowActions={rowActions}
          onRowClick={(item) => handleOpenEdit(item)}
          defaultRowsPerPage={10}
          emptyMessage="No How It Works popups configured. Click 'Add How It Works' to create one."
          tableId="admin-how-it-works-table"
        />
      </div>

      {/* Add / Edit Drawer */}
      <DrawerShell
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={editingItem ? "Edit How It Works Popup" : "Add How It Works Popup"}
        subtitle="Configure the popup content, video tutorial URL, resource link, and tenant scope."
        icon={<PlayCircle className="w-4 h-4 text-brand-fg" />}
        width="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              className="px-4 py-2 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
            >
              {editingItem ? "Save Changes" : "Create Popup"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Page & Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-fg-secondary">Page *</label>
              <select
                value={page}
                onChange={(e) => {
                  const nextPage = e.target.value;
                  setPage(nextPage);
                  if (!editingItem && (!title.trim() || title.startsWith("How "))) {
                    setTitle(`How ${nextPage} Works`);
                  }
                }}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs font-medium text-fg-soft outline-none focus:border-brand"
              >
                {HOW_IT_WORKS_PAGES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-fg-secondary">Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. How Tasks Works"
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg-soft outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-fg-secondary">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="1-2 sentence overview shown in the How It Works popup..."
              className="w-full p-3 rounded-lg border border-line bg-surface text-xs text-fg-soft outline-none focus:border-brand resize-y"
            />
          </div>

          {/* Video URL & Resource Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-fg-secondary">Video URL</label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/embed/..."
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg-soft outline-none focus:border-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-fg-secondary">Resource Link</label>
              <input
                type="text"
                value={resourceLink}
                onChange={(e) => setResourceLink(e.target.value)}
                placeholder="/guide/tasks or https://docs..."
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg-soft outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Thumbnail URL or Upload */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-fg-secondary">
              Thumbnail Image (Optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="https://... or upload an image"
                className="flex-1 h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg-soft outline-none focus:border-brand"
              />
              <label className="h-9 px-3 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg-secondary inline-flex items-center cursor-pointer shrink-0">
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") {
                        setThumbnailUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                    e.target.value = "";
                  }}
                />
              </label>
              {thumbnailUrl && (
                <button
                  type="button"
                  onClick={() => setThumbnailUrl("")}
                  className="h-9 px-2.5 rounded-lg border border-line text-fg-subtle hover:text-accent-rose-fg-500 cursor-pointer shrink-0"
                  title="Clear thumbnail"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {thumbnailUrl && (
              <div className="mt-2 rounded-lg overflow-hidden border border-line bg-surface-subtle max-w-xs aspect-video">
                <img
                  src={thumbnailUrl}
                  alt="Thumbnail preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Key Highlights (Bullets) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-fg-secondary">
              Highlights / Checklist Points
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={bulletInput}
                onChange={(e) => setBulletInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddBullet();
                  }
                }}
                placeholder="Add a highlight point..."
                className="flex-1 h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg-soft outline-none focus:border-brand"
              />
              <button
                type="button"
                onClick={handleAddBullet}
                className="h-9 px-3 rounded-lg bg-surface-muted hover:bg-surface-strong text-xs font-semibold text-fg-secondary cursor-pointer"
              >
                Add
              </button>
            </div>
            {bullets.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {bullets.map((b, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-surface-subtle border border-line/80 text-xs text-fg-secondary"
                  >
                    <span className="truncate">{b}</span>
                    <button
                      type="button"
                      onClick={() => setBullets((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-fg-subtle hover:text-accent-rose-fg-500 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Toggle */}
          <label className="flex items-center justify-between p-3 rounded-lg border border-line bg-surface-subtle/50 cursor-pointer">
            <div>
              <span className="block text-xs font-bold text-fg-soft">Active</span>
              <span className="block text-[11px] text-fg-muted">
                Enable this popup configuration for matching pages and scopes
              </span>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-line-strong text-brand-fg cursor-pointer"
            />
          </label>

          {/* Admin Scope */}
          <AdminControlAccordion
            scopingRules={scopingRules}
            onScopingRulesChange={setScopingRules}
          />
        </div>
      </DrawerShell>

      {/* Live Rectangle Preview Modal */}
      {previewItem && (
        <HowItWorksModal
          isOpen={true}
          onClose={() => setPreviewItem(null)}
          title={previewItem.title}
          videoUrl={previewItem.videoUrl}
          thumbnailUrl={previewItem.thumbnailUrl}
          summary={previewItem.description}
          bullets={previewItem.bullets}
          guideUrl={previewItem.resourceLink}
        />
      )}
    </div>
  );
}
