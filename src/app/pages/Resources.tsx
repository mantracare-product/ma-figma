import React, { useState, useMemo, useRef, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Plus, Trash2, Upload, FolderOpen, ChevronDown, Check } from "lucide-react";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import TableComponent, { TableColumn, TableRowAction } from "../components/ui/TableComponent";
import DrawerShell from "../components/ui/DrawerShell";
import { Tooltip } from "../components/ui/Tooltip";
import { useResources, ResourceItem, ResourceItemType, ResourceAudience, AUDIENCE_LABEL, describeAudience, isResourceVisibleToTeam } from "../../lib/resourcesStore";
import PremiumSelect from "../components/ui/PremiumSelect";
import { PillTabs } from "../components/ui/PillTabs";
import AudiencePicker from "../components/resources/AudiencePicker";
import MantraPageDrawer from "../components/resources/MantraPageDrawer";
import { useAuth } from "../context/AuthContext";
import { AdminControlAccordion } from "./admin/components/AdminControlAccordion";
import type { ScopingRule } from "../context/FieldRegistryContext";
import { toast } from "sonner";

const TYPE_OPTIONS: Array<{ value: ResourceItemType; label: string }> = [
  { value: "video", label: "Video" },
  { value: "file", label: "File / Document" },
  { value: "image", label: "Image" },
  { value: "url", label: "External Link" },
  { value: "html", label: "HTML Block" },
  { value: "page", label: "Mantra Page (builder)" },
];

function formatTypeLabel(type: ResourceItemType): string {
  switch (type) {
    case "video":
      return "Video";
    case "image":
      return "Image";
    case "url":
      return "Link";
    case "html":
      return "HTML";
    case "page":
      return "Page";
    default:
      return "File";
  }
}

export default function Resources() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");
  const { user } = useAuth();
  const { resources, addResource, updateResource, deleteResource } = useResources();

  // Toggle and type filter live in the URL (?audience=team|contacts&type=video) so links and the portal share the logic.
  const [searchParams, setSearchParams] = useSearchParams();
  const audienceView: "team" | "contacts" = searchParams.get("audience") === "contacts" ? "contacts" : "team";
  const activeType = (searchParams.get("type") as "all" | ResourceItemType) || "all";
  const setParam = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };
  const [sourceOpen, setSourceOpen] = useState(true);
  const [audience, setAudience] = useState<ResourceAudience>({ mode: "team" });
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderId, setBuilderId] = useState<string | null>(null);
  const [builderEdit, setBuilderEdit] = useState(false);
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<ResourceItem | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<ResourceItemType>("file");
  const [source, setSource] = useState<"upload" | "url">("upload");
  const [url, setUrl] = useState("");
  const [htmlContent, setHtmlContent] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [category, setCategory] = useState("General");
  const [adminScopingRules, setAdminScopingRules] = useState<ScopingRule[]>([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target as Node)) {
        setShowCategoryDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(["General", "Onboarding", "Clinical", "Compliance", "SOP"]);
    resources.forEach((r) => {
      if (r.category?.trim()) set.add(r.category.trim());
    });
    customCategories.forEach((c) => {
      if (c.trim()) set.add(c.trim());
    });
    return Array.from(set);
  }, [resources, customCategories]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return availableCategories;
    return availableCategories.filter((c) => c.toLowerCase().includes(q));
  }, [availableCategories, categorySearch]);

  // Admins see everything. Team members only see resources whose audience includes team members (and their role).
  const roleScopedResources = useMemo(
    () => (isAdmin ? resources : resources.filter((r) => isResourceVisibleToTeam(r, user?.role))),
    [resources, isAdmin, user?.role]
  );

  const audienceScoped = useMemo(
    () => roleScopedResources.filter((r) => { const m = r.audience?.mode || "team"; return audienceView === "team" ? m !== "clients" : m !== "team"; }),
    [roleScopedResources, audienceView]
  );
  const TYPE_FILTER_LABELS: Array<[string, string]> = [["all", "All types"], ["video", "Videos"], ["file", "Files"], ["image", "Images"], ["url", "Links"], ["html", "HTML"], ["page", "Pages"]];
  const typeOptions = TYPE_FILTER_LABELS.map(([v, l]) => ({
    value: v,
    label: `${l} (${v === "all" ? audienceScoped.length : audienceScoped.filter((r) => r.type === v).length})`,
  }));

  const visibleResources = useMemo(() => {
    return roleScopedResources.filter((r) => {
      if (activeType !== "all" && r.type !== activeType) return false;
      const mode = r.audience?.mode || "team";
      if (audienceView === "team" ? mode === "clients" : mode === "team") return false;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.fileName || "").toLowerCase().includes(q)
      );
    });
  }, [roleScopedResources, activeType, audienceView, searchQuery]);

  const openCreateDrawer = () => {
    setEditingResource(null);
    setTitle("");
    setDescription("");
    setType("file");
    setSource("upload");
    setUrl("");
    setHtmlContent("");
    setFileName("");
    setFileSize("");
    setMimeType("");
    setCategory("General");
    setAdminScopingRules([]);
    setAudience({ mode: "team" });
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: ResourceItem) => {
    if (item.type === "page") {
      setBuilderId(item.id);
      setBuilderEdit(false);
      setBuilderOpen(true);
      return;
    }
    setEditingResource(item);
    setAudience(item.audience || { mode: "team" });
    setTitle(item.title);
    setDescription(item.description || "");
    setType(item.type);
    setSource(item.source);
    setUrl(item.url);
    setHtmlContent(item.htmlContent || (item.type === "html" ? item.url : ""));
    setFileName(item.fileName || "");
    setFileSize(item.fileSize || "");
    setMimeType(item.mimeType || "");
    setCategory(item.category || "General");
    setAdminScopingRules((item.scopingRules as ScopingRule[]) || []);
    setDrawerOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : URL.createObjectURL(file);
      setUrl(dataUrl);
      setFileName(file.name);
      setFileSize(`${Math.max(1, Math.round(file.size / 1024))} KB`);
      setMimeType(file.type || "application/octet-stream");
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      if (file.type.startsWith("video/")) setType("video");
      else if (file.type.startsWith("image/")) setType("image");
      else setType("file");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSave = () => {
    if (!title.trim()) {
      toast.error("Please enter a resource title");
      return;
    }
    if (type === "html") {
      if (!htmlContent.trim()) {
        toast.error("Please enter HTML content");
        return;
      }
    } else if (!url.trim()) {
      toast.error("Please provide a file upload or resource URL");
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      type,
      source: type === "html" ? ("url" as const) : source,
      url: type === "html" ? htmlContent.trim() : url.trim(),
      htmlContent: type === "html" ? htmlContent.trim() : undefined,
      fileName: type === "html" ? "HTML Block" : fileName.trim() || title.trim(),
      fileSize: fileSize || undefined,
      mimeType: mimeType || undefined,
      category: category.trim() || "General",
      audience,
      scopeLevel: isAdmin ? ("admin" as const) : ("client" as const),
      scopingRules: isAdmin ? adminScopingRules : undefined,
      createdBy: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
    };

    if (editingResource) {
      updateResource(editingResource.id, payload);
      toast.success("Resource updated");
    } else {
      addResource(payload);
      toast.success("Resource added");
    }
    setDrawerOpen(false);
  };

  const columns: TableColumn<ResourceItem>[] = [
    {
      key: "title",
      header: "RESOURCE NAME",
      minWidth: "220px",
      align: "left",
      render: (row) => (
        <Tooltip content={row.title}>
          <span
            onClick={() => openEditDrawer(row)}
            className="font-bold text-xs text-fg hover:text-brand-fg hover:underline cursor-pointer truncate block pr-2"
          >
            {row.title}
          </span>
        </Tooltip>
      ),
    },
    {
      key: "description",
      header: "DESCRIPTION",
      minWidth: "240px",
      align: "left",
      render: (row) => (
        <Tooltip content={row.description || "NA"}>
          <span className="text-xs text-fg-tertiary truncate block pr-2">
            {row.description || "NA"}
          </span>
        </Tooltip>
      ),
    },
    {
      key: "type",
      header: "TYPE",
      width: "100px",
      minWidth: "90px",
      align: "left",
      render: (row) => (
        <span className="text-xs font-medium text-fg-secondary">{formatTypeLabel(row.type)}</span>
      ),
    },
    {
      key: "audience",
      header: "VISIBLE TO",
      width: "180px",
      minWidth: "150px",
      align: "left",
      render: (row) => {
        const mode = row.audience?.mode || "team";
        const tone = mode === "team" ? "bg-surface-muted text-fg-secondary" : mode === "clients" ? "bg-primary-50 text-brand-fg" : "bg-accent-teal-50 text-accent-teal-fg-700";
        return (
          <Tooltip content={describeAudience(row.audience)}>
            <span className="inline-flex items-center gap-1.5">
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tone}`}>{AUDIENCE_LABEL[mode]}</span>
              {row.type === "page" && <span className={`text-[10px] font-bold ${row.status === "published" ? "text-success-fg-700" : "text-fg-muted"}`}>{row.status === "published" ? "Published" : "Draft"}</span>}
            </span>
          </Tooltip>
        );
      },
    },
    {
      key: "category",
      header: "CATEGORY",
      width: "140px",
      minWidth: "120px",
      align: "left",
      render: (row) => (
        <span className="text-xs font-medium text-fg-secondary">{row.category || "General"}</span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: "scope",
            header: "SCOPE",
            width: "160px",
            minWidth: "140px",
            align: "left" as const,
            render: (row: ResourceItem) => {
              const scopeDisplay =
                row.scopingRules && row.scopingRules.length > 0
                  ? row.scopingRules.map((r: any) => r.industryCategory || "All").join(", ")
                  : "Global";
              return (
                <Tooltip content={scopeDisplay}>
                  <span className="text-xs font-medium text-fg-secondary truncate block">
                    {scopeDisplay}
                  </span>
                </Tooltip>
              );
            },
          },
        ]
      : []),
    {
      key: "fileName",
      header: "FILE / LINK",
      width: "200px",
      minWidth: "160px",
      align: "left",
      render: (row) =>
        row.type === "page" ? (
          <span className="text-xs text-fg-tertiary">{row.page?.sections.length || 0} sections</span>
        ) : row.type === "html" ? (
          <span className="text-xs text-fg-tertiary">HTML Block</span>
        ) : (
          <Tooltip content={row.url}>
            <a
              href={row.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-xs text-brand-fg hover:underline truncate block max-w-[180px]"
            >
              {row.fileName || row.url}
            </a>
          </Tooltip>
        ),
    },
    {
      key: "createdBy",
      header: "ADDED BY",
      width: "160px",
      minWidth: "140px",
      align: "left",
      render: (row) => (
        <span className="text-xs text-fg-secondary font-medium truncate block">{row.createdBy}</span>
      ),
    },
  ];

  const rowActions: TableRowAction<ResourceItem>[] = [
    {
      label: "Open / View",
      onClick: (row) => {
        if (row.type === "html" || row.type === "page") {
          openEditDrawer(row);
        } else {
          window.open(row.url, "_blank", "noopener,noreferrer");
        }
      },
    },
    ...(isAdmin
      ? [
          {
            label: "Edit",
            onClick: (row: ResourceItem) => openEditDrawer(row),
          },
          {
            label: "Delete",
            isDanger: true,
            onClick: (row: ResourceItem) => {
              deleteResource(row.id);
              toast.success("Resource deleted");
            },
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        <PageHeader
          title="Resources"
          subtitle={
            isAdmin
              ? "Manage videos, documents, images, HTML blocks, and links available for tasks and workspaces"
              : "Shared training videos, SOP documents, HTML guides, and reference links"
          }
        />

        <PageTopBar
          leftElement={
            <div className="flex items-center gap-2.5 flex-nowrap">
              <PillTabs
                size="sm"
                layoutId="resAudienceToggle"
                tabs={[
                  { id: "team", label: "For Team" },
                  { id: "contacts", label: "For Contacts" },
                ]}
                activeTab={audienceView}
                onChange={(id) => setParam("audience", id, "team")}
              />
              <PremiumSelect
                size="sm"
                ariaLabel="Filter by type"
                value={activeType}
                onChange={(v) => setParam("type", v, "all")}
                options={typeOptions}
                menuMinWidth={180}
                className="!w-auto min-w-[135px] shrink-0"
              />
            </div>
          }
          searchPlaceholder="Search resources by name, description, category, or file..."
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          primaryAction={{
            label: "Add Resource",
            icon: <Plus className="w-4 h-4" />,
            onClick: openCreateDrawer,
          }}
        />

        <TableComponent<ResourceItem>
          data={visibleResources}
          columns={columns}
          getRowId={(r) => r.id}
          rowActions={rowActions}
          onRowClick={(r) => {
            if (isAdmin || r.scopeLevel === "client" || r.type === "html" || r.type === "page") {
              openEditDrawer(r);
            } else {
              window.open(r.url, "_blank", "noopener,noreferrer");
            }
          }}
          emptyMessage={activeType === "page" ? "No pages yet. Click '+ Add Resource' and choose Mantra Page." : "No resources found. Click '+ Add Resource' to upload videos, files, HTML blocks, or links."}
        />
      </div>

      <DrawerShell
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingResource ? "Edit Resource" : "Add Resource"}
        subtitle="Upload any file/video/image, attach an external URL, or create an HTML block"
        icon={<FolderOpen className="w-5 h-5 text-fg-secondary" />}
        width="max-w-lg"
        bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-surface-subtle/50"
        footer={
          <div className="flex items-center justify-between w-full">
            {editingResource ? (
              <button
                type="button"
                onClick={() => {
                  deleteResource(editingResource.id);
                  setDrawerOpen(false);
                  toast.success("Resource deleted");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:bg-surface-muted rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 text-xs font-bold text-fg-on-emphasis bg-brand hover:bg-primary-700 rounded-lg cursor-pointer"
              >
                {editingResource ? "Save Changes" : "Add Resource"}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Card 1: Name & Description */}
          <div className="border border-line rounded-lg bg-surface p-4 space-y-4">
            <div>
              <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                Resource Title <span className="text-danger-fg-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Patient Intake Walkthrough Video"
                className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>

            <div>
              <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description or instructions for this resource..."
                className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
              />
            </div>
          </div>

          {/* Card 2: Admin Scope (Admin only) */}
          {isAdmin && (
            <AdminControlAccordion
              scopingRules={adminScopingRules}
              onScopingRulesChange={(newRules) => setAdminScopingRules(newRules)}
              defaultAdminControlOpen={true}
              defaultScopeOpen={true}
              defaultPermissionsOpen={false}
              scopeTooltip="Define which tenant organization categories, industries, and locations this resource applies to."
            />
          )}

          <AudiencePicker value={audience} onChange={setAudience} />

          {/* Card 3: Type & Category */}
          <div className="border border-line rounded-lg bg-surface p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                  Resource Type
                </label>
                <PremiumSelect
                  ariaLabel="Resource type"
                  value={type}
                  options={TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                  onChange={(v) => {
                    const nextType = v as ResourceItemType;
                    if (nextType === "page") {
                      setDrawerOpen(false);
                      setBuilderId(null);
                      setBuilderEdit(true);
                      setBuilderOpen(true);
                      return;
                    }
                    setType(nextType);
                    if (nextType === "url") setSource("url");
                    else if (nextType === "file" || nextType === "image" || nextType === "video") setSource("upload");
                  }}
                />
              </div>
              <div className="relative" ref={categoryDropdownRef}>
                <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCategorySearch("");
                    setShowCategoryDropdown((v) => !v);
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg flex items-center justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                >
                  <span className="truncate">{category || "Select or create category..."}</span>
                  <ChevronDown className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${showCategoryDropdown ? "rotate-180" : ""}`} />
                </button>

                {showCategoryDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-xl shadow-xl p-2 z-50 space-y-1.5">
                    <input
                      type="text"
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && categorySearch.trim()) {
                          e.preventDefault();
                          const nextCat = categorySearch.trim();
                          setCustomCategories((prev) =>
                            prev.includes(nextCat) ? prev : [...prev, nextCat]
                          );
                          setCategory(nextCat);
                          setShowCategoryDropdown(false);
                        }
                      }}
                      placeholder="Type to search or create..."
                      autoFocus
                      className="w-full h-8 px-2.5 text-xs rounded-lg border border-line bg-surface-subtle text-fg-soft outline-none focus:bg-surface focus:border-brand"
                    />
                    <div className="max-h-40 overflow-y-auto space-y-0.5">
                      {filteredCategories.map((cat) => {
                        const active = cat.toLowerCase() === category.toLowerCase();
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setCategory(cat);
                              setShowCategoryDropdown(false);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                              active
                                ? "bg-primary-50 text-brand-fg font-semibold"
                                : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                          >
                            <span className="truncate">{cat}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                      {categorySearch.trim() &&
                        !availableCategories.some(
                          (c) => c.toLowerCase() === categorySearch.trim().toLowerCase()
                        ) && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextCat = categorySearch.trim();
                              setCustomCategories((prev) =>
                                prev.includes(nextCat) ? prev : [...prev, nextCat]
                              );
                              setCategory(nextCat);
                              setShowCategoryDropdown(false);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold text-brand-fg bg-primary-50/70 hover:bg-primary-100/70 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Create &quot;{categorySearch.trim()}&quot;</span>
                          </button>
                        )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Source: collapsible row, like Resources / Checklists in Create Task */}
          <div className="border border-line rounded-lg bg-surface">
            <button
              type="button"
              aria-expanded={sourceOpen}
              onClick={() => setSourceOpen((o) => !o)}
              className={`w-full flex items-center justify-between p-4 text-left cursor-pointer hover:bg-surface-subtle/80 ${sourceOpen ? "rounded-t-lg" : "rounded-lg"}`}
            >
              <span className="text-sm font-bold text-fg">{type === "html" ? "HTML content" : type === "url" ? "Link" : "Source"}</span>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-fg-muted">
                {type === "html" ? (htmlContent ? "Added" : "Required") : url || fileName ? "Added" : "Required"}
                <ChevronDown className={`w-4 h-4 transition-transform ${sourceOpen ? "rotate-180" : ""}`} />
              </span>
            </button>
          {sourceOpen && (
          <div className="px-4 pb-4 pt-3 border-t border-line-subtle space-y-3">
            {type === "html" ? (
              <div>
                <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                  HTML Content <span className="text-danger-fg-500">*</span>
                </label>
                <textarea
                  rows={5}
                  value={htmlContent}
                  onChange={(e) => setHtmlContent(e.target.value)}
                  placeholder="<div><h3>Guide</h3><p>Enter HTML content...</p></div>"
                  className="w-full p-2.5 text-xs font-mono rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-y"
                />
              </div>
            ) : type === "url" ? (
              <div>
                <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                  External URL <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>
            ) : (
              <div>
                <label className="text-[13px] font-medium text-fg-secondary block mb-1.5">
                  {type === "image"
                    ? "Image Source"
                    : type === "video"
                      ? "Video Source"
                      : "File Source"}
                </label>
                <div className="inline-flex items-center p-1 bg-surface-muted rounded-lg border border-line mb-3">
                  <button
                    type="button"
                    onClick={() => setSource("upload")}
                    className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                      source === "upload" ? "bg-surface text-primary-fg-700 shadow-2xs" : "text-fg-tertiary"
                    }`}
                  >
                    {type === "image"
                      ? "Upload Image"
                      : type === "video"
                        ? "Upload Video"
                        : "Upload File"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSource("url")}
                    className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                      source === "url" ? "bg-surface text-primary-fg-700 shadow-2xs" : "text-fg-tertiary"
                    }`}
                  >
                    External URL
                  </button>
                </div>

                {source === "upload" ? (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={
                        type === "image"
                          ? "image/*"
                          : type === "video"
                            ? "video/*"
                            : "*/*"
                      }
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-6 px-4 border-2 border-dashed border-line hover:border-primary-400 rounded-xl bg-surface-subtle/70 flex flex-col items-center justify-center gap-1.5 text-xs text-fg-tertiary cursor-pointer"
                    >
                      <Upload className="w-5 h-5 text-primary-fg-600" />
                      <span className="font-semibold text-fg-soft">
                        {fileName ||
                          (type === "image"
                            ? "Click to upload an image (PNG, JPG, WebP)"
                            : type === "video"
                              ? "Click to upload a video (MP4, WebM)"
                              : "Click to upload a document or file")}
                      </span>
                      {fileSize && <span className="text-[11px] text-fg-subtle">{fileSize}</span>}
                    </button>
                  </div>
                ) : (
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder={
                      type === "video"
                        ? "https://youtube.com/... or video URL"
                        : "https://..."
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                )}
              </div>
            )}
          </div>
          )}
          </div>
        </div>
      </DrawerShell>
      <MantraPageDrawer isOpen={builderOpen} resourceId={builderId} startEditing={builderEdit} canEdit={true} authorName={user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta")} onClose={() => setBuilderOpen(false)} onNavigate={(u) => navigate(u)} />
    </div>
  );
}
