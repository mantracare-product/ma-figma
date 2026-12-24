import React, { useState, useMemo, useRef, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Plus, Trash2, Upload, FolderOpen, ChevronDown, ChevronLeft, ChevronRight, Check, Eye, Film, FileText, Image as ImageIcon, Link2, BookOpen, ArrowLeft, ExternalLink, X, Pencil, Download, AlignLeft } from "lucide-react";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import DrawerShell from "../components/ui/DrawerShell";
import { useResources, ResourceItem, ResourceItemType, ResourceAudience, ResourceSubPage, ResourceKeyPoint, KeyPointResourceType, describeAudience, isResourceVisibleToTeam } from "../../lib/resourcesStore";
import PremiumSelect from "../components/ui/PremiumSelect";
import { PillTabs } from "../components/ui/PillTabs";
import AudiencePicker from "../components/resources/AudiencePicker";
import PageSectionsView from "../components/resources/PageSectionsView";
import { getEmbedVideoUrl } from "../../lib/taskNurtureStore";
import { useAuth } from "../context/AuthContext";
import { AdminControlAccordion } from "./admin/components/AdminControlAccordion";
import type { ScopingRule } from "../context/FieldRegistryContext";
import { toast } from "sonner";

const makeBlankKeyPoint = (): ResourceKeyPoint => ({
  id: `kp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title: "",
  description: "",
  resourceType: "none",
  resourceUrl: "",
  htmlContent: "",
  fileName: "",
});

const normalizeKeyPoint = (kp: string | ResourceKeyPoint, idx: number): ResourceKeyPoint =>
  typeof kp === "string"
    ? { id: `kp-legacy-${idx}`, title: kp, description: "", resourceType: "none" }
    : kp;

const KP_RESOURCE_PILLS: Array<{ id: KeyPointResourceType; label: string }> = [
  { id: "none", label: "None" },
  { id: "photo", label: "Photo" },
  { id: "video", label: "Video" },
  { id: "url", label: "Url" },
  { id: "html", label: "HTML Block" },
  { id: "file", label: "File" },
];

const makeBlankPage = (): ResourceSubPage => ({
  id: `pg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title: "",
  description: "",
  sections: [
    {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      heading: "",
      description: "",
      keyPoints: [makeBlankKeyPoint()],
    },
  ],
});

const TYPE_OPTIONS: Array<{ value: ResourceItemType; label: string }> = [
  { value: "video", label: "Video" },
  { value: "file", label: "File / Document" },
  { value: "image", label: "Image" },
  { value: "url", label: "External Link" },
  { value: "page", label: "Pages / Guide" },
];

const TYPE_ICON: Record<ResourceItemType, React.ReactNode> = {
  video: <Film className="w-5 h-5" />,
  file: <FileText className="w-5 h-5" />,
  image: <ImageIcon className="w-5 h-5" />,
  url: <Link2 className="w-5 h-5" />,
  html: <FileText className="w-5 h-5" />,
  page: <BookOpen className="w-5 h-5" />,
};

function formatTypeLabel(type: ResourceItemType): string {
  switch (type) {
    case "video":
      return "Video";
    case "image":
      return "Image";
    case "url":
      return "Link";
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
  const [pages, setPages] = useState<ResourceSubPage[]>([makeBlankPage()]);
  const [expandedKpIds, setExpandedKpIds] = useState<Record<string, boolean>>({});
  const importPagesInputRef = useRef<HTMLInputElement>(null);
  const [activeViewPageIdx, setActiveViewPageIdx] = useState(0);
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
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [inAppPageItem, setInAppPageItem] = useState<ResourceItem | null>(null);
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
  const thumbInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const openParam = searchParams.get("open");
    if (openParam) {
      const found = resources.find((r) => r.id === openParam);
      if (found) {
        setInAppPageItem(found);
      }
    }
  }, [searchParams, resources]);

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

  // Team tab scopes by team visibility (for non-admins); Contacts tab shows all client/both resources.
  const audienceScoped = useMemo(
    () =>
      resources.filter((r) => {
        const m = r.audience?.mode || "team";
        if (audienceView === "team") {
          if (m === "clients") return false;
          return isAdmin ? true : isResourceVisibleToTeam(r, user?.role);
        }
        return m !== "team";
      }),
    [resources, audienceView, isAdmin, user?.role]
  );
  const TYPE_FILTER_LABELS: Array<[string, string]> = [["all", "All types"], ["video", "Videos"], ["file", "Files"], ["image", "Images"], ["url", "Links"], ["page", "Pages"]];
  const typeOptions = TYPE_FILTER_LABELS.map(([v, l]) => ({
    value: v,
    label: `${l} (${v === "all" ? audienceScoped.length : audienceScoped.filter((r) => r.type === v).length})`,
  }));

  const visibleResources = useMemo(() => {
    return audienceScoped.filter((r) => {
      if (activeType !== "all" && r.type !== activeType) return false;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.fileName || "").toLowerCase().includes(q)
      );
    });
  }, [audienceScoped, activeType, searchQuery]);

  const openCreateDrawer = () => {
    setEditingResource(null);
    setTitle("");
    setDescription("");
    setType("file");
    setSource("upload");
    setUrl("");
    setThumbnailUrl("");
    setPages([makeBlankPage()]);
    setFileName("");
    setFileSize("");
    setMimeType("");
    setCategory("General");
    setAdminScopingRules([]);
    setAudience({ mode: "team" });
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: ResourceItem) => {
    setEditingResource(item);
    setAudience(item.audience || { mode: "team" });
    setTitle(item.title);
    setDescription(item.description || "");
    setType(item.type === "html" ? "url" : item.type);
    setSource(item.source);
    setUrl(item.url);
    setThumbnailUrl(item.thumbnailUrl || "");
    setPages(item.pages && item.pages.length > 0 ? item.pages : [makeBlankPage()]);
    setFileName(item.fileName || "");
    setFileSize(item.fileSize || "");
    setMimeType(item.mimeType || "");
    setCategory(item.category || "General");
    setAdminScopingRules((item.scopingRules as ScopingRule[]) || []);
    setDrawerOpen(true);
  };

  const handleViewResource = (item: ResourceItem) => {
    setActiveViewPageIdx(0);
    setInAppPageItem(item);
  };

  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const handleDownloadSamplePagesCsv = () => {
    const csv = [
      "Page Title,Page Description,Section Heading,Section Description,Key Point Title,Key Point Description,Resource Type,Resource URL",
      '"Welcome Guide","What to expect at your first visit","Before You Arrive","Prepare your documents ahead of time","Bring Photo ID","Any government-issued ID is accepted","none",""',
      '"Welcome Guide","What to expect at your first visit","Before You Arrive","Prepare your documents ahead of time","Clinic Tour Video","Watch a quick walkthrough","video","https://www.youtube.com/watch?v=dQw4w9WgXcQ"',
      '"Post-Visit Care","Follow-up instructions after your appointment","Recovery Tips","Important daily care steps","Rest & Hydration","Drink plenty of water for 24 hours","none",""',
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "resource-pages-sample.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleImportPagesFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        const lines = text.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          toast.error("CSV must include a header row and at least one data row");
          return;
        }
        const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
        const colIdx = (names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));
        const idxPageTitle = colIdx(["page title", "pagetitle", "page"]);
        const idxPageDesc = colIdx(["page description", "pagedesc"]);
        const idxSecHeading = colIdx(["section heading", "section title", "section"]);
        const idxSecDesc = colIdx(["section description", "sectiondesc"]);
        const idxKpTitle = colIdx(["key point title", "keypoint", "key point"]);
        const idxKpDesc = colIdx(["key point description", "kp desc"]);
        const idxResType = colIdx(["resource type", "type"]);
        const idxResUrl = colIdx(["resource url", "url", "link"]);

        const pageMap = new Map<string, ResourceSubPage>();
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          const pTitle = (idxPageTitle >= 0 ? cols[idxPageTitle] : cols[0]) || `Page ${pageMap.size + 1}`;
          const pDesc = idxPageDesc >= 0 ? cols[idxPageDesc] || "" : cols[1] || "";
          const sHeading = (idxSecHeading >= 0 ? cols[idxSecHeading] : cols[2]) || "Section 1";
          const sDesc = idxSecDesc >= 0 ? cols[idxSecDesc] || "" : cols[3] || "";
          const kpTitle = idxKpTitle >= 0 ? cols[idxKpTitle] || "" : cols[4] || "";
          const kpDesc = idxKpDesc >= 0 ? cols[idxKpDesc] || "" : cols[5] || "";
          const rTypeRaw = (idxResType >= 0 ? cols[idxResType] : cols[6] || "none").toLowerCase();
          const rType: KeyPointResourceType = (["none", "photo", "video", "url", "html", "file"].includes(rTypeRaw)
            ? rTypeRaw
            : "none") as KeyPointResourceType;
          const rUrl = idxResUrl >= 0 ? cols[idxResUrl] || "" : cols[7] || "";

          const pageKey = `${pTitle}::${pDesc}`;
          if (!pageMap.has(pageKey)) {
            pageMap.set(pageKey, {
              id: `pg-${Date.now()}-${pageMap.size}`,
              title: pTitle,
              description: pDesc,
              sections: [],
            });
          }
          const pg = pageMap.get(pageKey)!;
          let sec = pg.sections.find((s) => s.heading === sHeading && s.description === sDesc);
          if (!sec) {
            sec = {
              id: `sec-${Date.now()}-${pg.sections.length}`,
              heading: sHeading,
              description: sDesc,
              keyPoints: [],
            };
            pg.sections.push(sec);
          }
          if (kpTitle || kpDesc || rUrl) {
            sec.keyPoints.push({
              id: `kp-${Date.now()}-${i}`,
              title: kpTitle,
              description: kpDesc,
              resourceType: rType,
              resourceUrl: rType === "html" ? undefined : rUrl,
              htmlContent: rType === "html" ? rUrl : undefined,
            });
          }
        }

        const imported = Array.from(pageMap.values()).map((pg) => ({
          ...pg,
          sections: pg.sections.map((s) => ({
            ...s,
            keyPoints: s.keyPoints.length > 0 ? s.keyPoints : [makeBlankKeyPoint()],
          })),
        }));

        if (imported.length === 0) {
          toast.error("No pages found in CSV");
          return;
        }

        setPages((prev) => {
          const isSingleEmpty =
            prev.length === 1 &&
            !prev[0].title.trim() &&
            !prev[0].description.trim() &&
            prev[0].sections.length === 1 &&
            !prev[0].sections[0].heading.trim();
          return isSingleEmpty ? imported : [...prev, ...imported];
        });
        toast.success(`Imported ${imported.length} page${imported.length === 1 ? "" : "s"} from CSV`);
      } catch {
        toast.error("Could not parse CSV file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleThumbnailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setThumbnailUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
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
    if (type !== "page" && !url.trim()) {
      toast.error("Please provide a file upload or resource URL");
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      type,
      source: type === "page" ? ("url" as const) : source,
      url: type === "page" ? "" : url.trim(),
      thumbnailUrl: thumbnailUrl.trim() || undefined,
      pages: type === "page" ? pages : undefined,
      status: "published" as const,
      fileName: type === "page" ? `${pages.length} page${pages.length === 1 ? "" : "s"}` : fileName.trim() || title.trim(),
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

  if (inAppPageItem) {
    const subPages = inAppPageItem.type === "page" && inAppPageItem.pages && inAppPageItem.pages.length > 0 ? inAppPageItem.pages : [];
    const safePageIdx = subPages.length > 0 ? Math.min(activeViewPageIdx, subPages.length - 1) : 0;
    const currentPg = subPages.length > 0 ? subPages[safePageIdx] : null;
    const hasPrevPage = safePageIdx > 0;
    const hasNextPage = safePageIdx < subPages.length - 1;

    return (
      <div className="min-h-screen bg-canvas pb-16">
        <PageHeader
          title={inAppPageItem.title}
          subtitle={inAppPageItem.description || inAppPageItem.category}
          hideHowItWorks
        />
        <div className="px-6 sm:px-10 py-6 max-w-3xl mx-auto space-y-6">
          {/* Clean Top Bar: Back to Resources + Previous/Next Page Navigation */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setInAppPageItem(null)}
              aria-label="Back to Resources"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-fg-muted hover:text-fg cursor-pointer max-sm:w-8 max-sm:h-8 max-sm:rounded-full max-sm:border max-sm:border-line max-sm:bg-surface max-sm:hover:bg-surface-muted sm:bg-transparent sm:border-0 sm:p-0"
            >
              <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Back to Resources</span>
            </button>

            {subPages.length > 1 && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={!hasPrevPage}
                  aria-label="Previous page"
                  onClick={() => {
                    if (!hasPrevPage) return;
                    setActiveViewPageIdx(safePageIdx - 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 sm:px-3 rounded-xl border border-line bg-surface text-xs font-semibold transition-colors ${
                    hasPrevPage
                      ? "text-fg hover:bg-surface-muted cursor-pointer"
                      : "text-fg-muted opacity-40 cursor-not-allowed"
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Previous</span>
                </button>

                <span className="text-xs font-medium text-fg-muted px-1 whitespace-nowrap">
                  Page {safePageIdx + 1} of {subPages.length}
                </span>

                <button
                  type="button"
                  disabled={!hasNextPage}
                  aria-label="Next page"
                  onClick={() => {
                    if (!hasNextPage) return;
                    setActiveViewPageIdx(safePageIdx + 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 sm:px-3 rounded-xl border border-line bg-surface text-xs font-semibold transition-colors ${
                    hasNextPage
                      ? "text-fg hover:bg-surface-muted cursor-pointer"
                      : "text-fg-muted opacity-40 cursor-not-allowed"
                  }`}
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {subPages.length > 0 && currentPg ? (
            <div className="space-y-5">
              {/* Premium Page Header Card */}
              <div className="rounded-2xl border border-line bg-surface p-6 shadow-2xs space-y-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <h1 className="m-0 text-2xl font-bold text-fg tracking-tight leading-snug">
                    {currentPg.title || `Page ${safePageIdx + 1}`}
                  </h1>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-line text-fg-secondary shrink-0">
                    {inAppPageItem.category || "General"}
                  </span>
                </div>
                {currentPg.description && (
                  <p className="m-0 text-sm text-fg-muted leading-relaxed">
                    {currentPg.description}
                  </p>
                )}
              </div>

              <div className="space-y-5">
                {currentPg.sections.map((sec, sIdx) => (
                  <section
                    key={sec.id}
                    id={`res-sec-${sec.id}`}
                    className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-3 scroll-mt-6"
                  >
                    <h2 className="m-0 text-base font-bold text-fg">
                      {sec.heading || `Section ${sIdx + 1}`}
                    </h2>
                    {sec.description && (
                      <p className="m-0 text-xs text-fg-secondary leading-relaxed">
                        {sec.description}
                      </p>
                    )}
                    {(() => {
                      const kps = sec.keyPoints
                        .map((k, idx) => normalizeKeyPoint(k, idx))
                        .filter((k) => k.title.trim() || k.description?.trim() || (k.resourceType && k.resourceType !== "none"));
                      if (kps.length === 0) return null;
                      return (
                        <div className="space-y-3 pt-2">
                          {kps.map((kp, kpIdx) => (
                            <div key={kp.id || kpIdx} className="rounded-xl border border-line bg-surface-subtle/40 p-4 space-y-2.5">
                              {kp.title && (
                                <p className="m-0 text-xs font-bold text-fg">{kp.title}</p>
                              )}
                              {kp.description && (
                                <p className="m-0 text-xs text-fg-secondary leading-relaxed">{kp.description}</p>
                              )}
                              {kp.resourceType === "photo" && kp.resourceUrl && (
                                <img src={kp.resourceUrl} alt={kp.title || "Photo"} className="max-h-80 rounded-lg border border-line object-contain" />
                              )}
                              {kp.resourceType === "video" && kp.resourceUrl && (
                                getEmbedVideoUrl(kp.resourceUrl) ? (
                                  <iframe
                                    src={getEmbedVideoUrl(kp.resourceUrl)!}
                                    title={kp.title || "Video"}
                                    className="w-full aspect-video rounded-xl border-0 bg-black"
                                    allow="autoplay; fullscreen"
                                    allowFullScreen
                                  />
                                ) : (
                                  <video src={kp.resourceUrl} controls className="w-full max-h-80 rounded-xl bg-black" />
                                )
                              )}
                              {kp.resourceType === "url" && kp.resourceUrl && (
                                <a
                                  href={kp.resourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-fg hover:underline"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>{kp.resourceUrl}</span>
                                </a>
                              )}
                              {kp.resourceType === "html" && kp.htmlContent && (
                                <div
                                  className="prose prose-sm max-w-none text-xs text-fg-secondary"
                                  dangerouslySetInnerHTML={{ __html: kp.htmlContent }}
                                />
                              )}
                              {kp.resourceType === "file" && kp.resourceUrl && (
                                <a
                                  href={kp.resourceUrl}
                                  download={kp.fileName || kp.title || "file"}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface text-xs font-semibold text-fg hover:bg-surface-muted"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{kp.fileName || "Download File"}</span>
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </section>
                ))}
              </div>
            </div>
          ) : inAppPageItem.type === "page" && inAppPageItem.page ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-line bg-surface p-6 shadow-2xs space-y-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <h1 className="m-0 text-2xl font-bold text-fg tracking-tight leading-snug">
                    {inAppPageItem.title}
                  </h1>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-line text-fg-secondary shrink-0">
                    {inAppPageItem.category || "General"}
                  </span>
                </div>
                {inAppPageItem.description && (
                  <p className="m-0 text-sm text-fg-muted leading-relaxed">
                    {inAppPageItem.description}
                  </p>
                )}
              </div>
              <PageSectionsView page={inAppPageItem.page} onNavigate={(u) => navigate(u)} />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Premium Header Card for Video / Image / File / Link */}
              <div className="rounded-2xl border border-line bg-surface p-6 shadow-2xs space-y-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <h1 className="m-0 text-2xl font-bold text-fg tracking-tight leading-snug">
                    {inAppPageItem.title}
                  </h1>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-line text-fg-secondary">
                      {inAppPageItem.category || "General"}
                    </span>
                    {inAppPageItem.url && inAppPageItem.type !== "url" && (
                      <a
                        href={inAppPageItem.url}
                        download={inAppPageItem.fileName || inAppPageItem.title}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </a>
                    )}
                  </div>
                </div>
                {inAppPageItem.description && (
                  <p className="m-0 text-sm text-fg-muted leading-relaxed">
                    {inAppPageItem.description}
                  </p>
                )}
              </div>

              {/* Main Content Card */}
              <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-2xs">
                {inAppPageItem.type === "url" ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-line bg-surface-subtle px-3.5 py-2.5 text-xs font-mono text-fg-muted break-all">
                      {inAppPageItem.url || "No URL provided"}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      {inAppPageItem.url && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(inAppPageItem.url);
                              toast.success("Link copied");
                            }}
                            className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
                          >
                            Copy Link
                          </button>
                          <a
                            href={inAppPageItem.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-3.5 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open Link</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ) : inAppPageItem.type === "video" ? (
                  inAppPageItem.url ? (
                    getEmbedVideoUrl(inAppPageItem.url) ? (
                      <iframe
                        src={getEmbedVideoUrl(inAppPageItem.url)!}
                        title={inAppPageItem.title}
                        className="w-full aspect-video rounded-xl border-0 bg-black"
                        allow="autoplay; fullscreen"
                        allowFullScreen
                      />
                    ) : (
                      <video src={inAppPageItem.url} controls className="w-full max-h-[70vh] rounded-xl bg-black" />
                    )
                  ) : (
                    <div className="p-12 text-center text-xs text-fg-muted">No video URL available.</div>
                  )
                ) : inAppPageItem.type === "image" ? (
                  inAppPageItem.url ? (
                    <div className="flex justify-center">
                      <img
                        src={inAppPageItem.url}
                        alt={inAppPageItem.title}
                        className="max-w-full max-h-[75vh] rounded-xl border border-line object-contain"
                      />
                    </div>
                  ) : (
                    <div className="p-12 text-center text-xs text-fg-muted">No image URL available.</div>
                  )
                ) : inAppPageItem.url ? (
                  <div className="space-y-3">
                    <iframe
                      src={inAppPageItem.url}
                      title={inAppPageItem.title}
                      className="w-full h-[70vh] rounded-xl border border-line bg-canvas"
                    />
                    <div className="flex items-center justify-between text-xs text-fg-muted px-1">
                      <span>{inAppPageItem.fileName || inAppPageItem.title}</span>
                      {inAppPageItem.fileSize && <span>{inAppPageItem.fileSize}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="p-12 text-center text-xs text-fg-muted">No preview URL available.</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        <PageHeader
          title="Resources"
          subtitle={
            isAdmin
              ? "Manage videos, documents, images, pages, and links available for tasks and workspaces"
              : "Shared training videos, SOP documents, guides, and reference links"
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

        {visibleResources.length === 0 ? (
          <div className="bg-surface border border-line rounded-2xl p-12 text-center space-y-2">
            <FolderOpen className="w-9 h-9 mx-auto text-fg-muted" />
            <p className="m-0 text-sm font-semibold text-fg">No resources found</p>
            <p className="m-0 text-xs text-fg-muted">
              {activeType === "page"
                ? "No pages yet. Click '+ Add Resource' and choose Mantra Page."
                : "Click '+ Add Resource' to upload videos, files, images, or links."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {visibleResources.map((item) => {
              const thumb =
                item.thumbnailUrl ||
                item.page?.coverImage ||
                (item.type === "image" && item.url ? item.url : "");
              return (
                <div
                  key={item.id}
                  className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col hover:border-primary-300 hover:shadow-xs transition-all"
                >
                  {/* Card Thumbnail */}
                  <div className="aspect-video bg-surface-subtle border-b border-line-subtle relative overflow-hidden flex items-center justify-center">
                    {thumb ? (
                      <img src={thumb} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-fg-muted">
                        <div className="w-11 h-11 rounded-2xl bg-surface border border-line flex items-center justify-center text-brand-fg">
                          {TYPE_ICON[item.type]}
                        </div>
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface/90 backdrop-blur-xs border border-line text-fg-secondary">
                      {formatTypeLabel(item.type)}
                    </span>
                    <span className="absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface/90 backdrop-blur-xs border border-line text-fg-muted">
                      {item.category || "General"}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="m-0 text-sm font-bold text-fg line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="m-0 text-xs text-fg-muted line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-line-subtle flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-fg-muted truncate">
                        {describeAudience(item.audience)}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {(isAdmin || item.scopeLevel === "client" || item.type === "page") && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditDrawer(item)}
                              title="Edit resource"
                              className="h-7 w-7 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-secondary inline-flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  deleteResource(item.id);
                                  toast.success("Resource deleted");
                                }}
                                title="Delete resource"
                                className="h-7 w-7 rounded-lg border border-line bg-surface hover:bg-danger-50 text-danger-fg-600 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleViewResource(item)}
                          className="h-7 px-3 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <DrawerShell
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingResource ? "Edit Resource" : "Add Resource"}
        subtitle="Upload any file/video/image, attach an external URL, or create guide pages"
        icon={<FolderOpen className="w-5 h-5 text-fg-secondary" />}
        width="max-w-[740px]"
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

            {/* Card Thumbnail (Optional) */}
            <div className="pt-2 border-t border-line-subtle space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-fg-secondary">Card Thumbnail (optional)</label>
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleThumbnailUpload}
                />
                <button
                  type="button"
                  onClick={() => thumbInputRef.current?.click()}
                  className="text-xs font-semibold text-brand-fg hover:underline cursor-pointer bg-transparent border-0 p-0"
                >
                  Upload image
                </button>
              </div>
              <input
                type="url"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="Paste thumbnail image URL or upload above"
                className="w-full h-9 px-3 text-xs rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
              {thumbnailUrl && (
                <div className="relative w-32 aspect-video rounded-lg overflow-hidden border border-line bg-surface-subtle">
                  <img src={thumbnailUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setThumbnailUrl("")}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-surface/90 text-fg flex items-center justify-center cursor-pointer border border-line"
                    title="Remove thumbnail"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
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
                    setType(nextType);
                    if (nextType === "page" && pages.length === 0) {
                      setPages([makeBlankPage()]);
                    } else if (nextType === "url") {
                      setSource("url");
                    } else if (nextType === "file" || nextType === "image" || nextType === "video") {
                      setSource("upload");
                    }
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

          {/* Pages Builder (when type === "page") OR Source (for file/video/image/url) */}
          {type === "page" ? (
            <div className="space-y-4">
              {pages.map((pg, pIdx) => (
                <div key={pg.id} className="border border-line rounded-xl bg-surface p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-line-subtle">
                    <span className="text-sm font-bold text-fg">Page {pIdx + 1}</span>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPages((prev) => prev.filter((x) => x.id !== pg.id))}
                        className="text-xs text-danger-fg-600 hover:underline cursor-pointer bg-transparent border-0 p-0"
                      >
                        Remove Page
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-medium text-fg-secondary block mb-1">Page Title</label>
                    <input
                      type="text"
                      value={pg.title}
                      onChange={(e) =>
                        setPages((prev) =>
                          prev.map((x) => (x.id === pg.id ? { ...x, title: e.target.value } : x))
                        )
                      }
                      placeholder={`e.g. Page ${pIdx + 1} Title`}
                      className="w-full h-9 px-3 text-xs rounded-lg border border-line bg-surface text-fg outline-none focus:border-brand"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-fg-secondary block mb-1">Page Description</label>
                    <textarea
                      rows={2}
                      value={pg.description}
                      onChange={(e) =>
                        setPages((prev) =>
                          prev.map((x) => (x.id === pg.id ? { ...x, description: e.target.value } : x))
                        )
                      }
                      placeholder="Short description for this page..."
                      className="w-full p-2.5 text-xs rounded-lg border border-line bg-surface text-fg outline-none focus:border-brand resize-none"
                    />
                  </div>

                  {/* Sections (Admin Feature Details style, rectanglish) */}
                  <div className="space-y-3 pt-1">
                    {pg.sections.map((sec, sIdx) => (
                      <div key={sec.id} className="rounded-xl border border-line bg-surface p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-fg">Section {sIdx + 1}</span>
                          {pg.sections.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPages((prev) =>
                                  prev.map((x) =>
                                    x.id === pg.id
                                      ? { ...x, sections: x.sections.filter((s) => s.id !== sec.id) }
                                      : x
                                  )
                                )
                              }
                              className="text-[11px] text-danger-fg-600 hover:underline cursor-pointer bg-transparent border-0 p-0"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-fg block mb-1.5">
                            Section Heading <span className="text-danger-fg-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={sec.heading}
                            onChange={(e) =>
                              setPages((prev) =>
                                prev.map((x) =>
                                  x.id === pg.id
                                    ? {
                                        ...x,
                                        sections: x.sections.map((s) =>
                                          s.id === sec.id ? { ...s, heading: e.target.value } : s
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder="e.g., What to expect during your visit"
                            className="w-full h-10 px-3 text-xs rounded-lg border border-line bg-surface text-fg outline-none focus:border-brand"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-fg block mb-1.5">
                            Section Description <span className="text-danger-fg-500">*</span>
                          </label>
                          <textarea
                            rows={2}
                            value={sec.description}
                            onChange={(e) =>
                              setPages((prev) =>
                                prev.map((x) =>
                                  x.id === pg.id
                                    ? {
                                        ...x,
                                        sections: x.sections.map((s) =>
                                          s.id === sec.id ? { ...s, description: e.target.value } : s
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder="Explain how this section helps..."
                            className="w-full p-3 text-xs rounded-lg border border-line bg-surface text-fg outline-none focus:border-brand resize-y"
                          />
                        </div>

                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-fg block">Key points</span>
                          {sec.keyPoints.map((rawKp, kpIdx) => {
                            const kp = normalizeKeyPoint(rawKp, kpIdx);
                            const rType = kp.resourceType || "none";
                            const kpExpanded = Boolean(expandedKpIds[kp.id]);
                            const updateKp = (patch: Partial<ResourceKeyPoint>) =>
                              setPages((prev) =>
                                prev.map((x) =>
                                  x.id === pg.id
                                    ? {
                                        ...x,
                                        sections: x.sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                keyPoints: s.keyPoints.map((item, idx) =>
                                                  idx === kpIdx ? { ...normalizeKeyPoint(item, idx), ...patch } : item
                                                ),
                                              }
                                            : s
                                        ),
                                      }
                                    : x
                                )
                              );
                            return (
                              <div key={kp.id || kpIdx} className="rounded-lg border border-line bg-surface px-3 py-2 space-y-2.5">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={kp.title}
                                    onChange={(e) => updateKp({ title: e.target.value })}
                                    placeholder={`Key point ${kpIdx + 1} title...`}
                                    className="flex-1 h-8 px-1 text-xs bg-transparent text-fg outline-none font-medium"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedKpIds((prev) => ({ ...prev, [kp.id]: !prev[kp.id] }))
                                    }
                                    className={`w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
                                      kpExpanded || kp.description || rType !== "none"
                                        ? "bg-primary-50 text-brand-fg"
                                        : "hover:bg-surface-subtle text-fg-muted"
                                    }`}
                                    title="Toggle description & resource"
                                  >
                                    <AlignLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPages((prev) =>
                                        prev.map((x) =>
                                          x.id === pg.id
                                            ? {
                                                ...x,
                                                sections: x.sections.map((s) =>
                                                  s.id === sec.id
                                                    ? {
                                                        ...s,
                                                        keyPoints:
                                                          s.keyPoints.length > 1
                                                            ? s.keyPoints.filter((_, idx) => idx !== kpIdx)
                                                            : [makeBlankKeyPoint()],
                                                      }
                                                    : s
                                                ),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="w-7 h-7 rounded-lg hover:bg-surface-subtle text-fg-muted inline-flex items-center justify-center cursor-pointer shrink-0"
                                    title="Remove key point"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {kpExpanded && (
                                  <div className="space-y-2.5 pt-1 border-t border-line-subtle">
                                    <textarea
                                      rows={2}
                                      value={kp.description || ""}
                                      onChange={(e) => updateKp({ description: e.target.value })}
                                      placeholder="Description (optional)..."
                                      className="w-full p-2.5 text-xs rounded-xl border border-line bg-surface text-fg outline-none focus:border-brand resize-y"
                                    />

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-fg-muted mr-1">
                                        RESOURCE:
                                      </span>
                                      {KP_RESOURCE_PILLS.map((pill) => {
                                        const active = rType === pill.id;
                                        return (
                                          <button
                                            key={pill.id}
                                            type="button"
                                            onClick={() => updateKp({ resourceType: pill.id })}
                                            className={`h-7 px-3 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                                              active
                                                ? "bg-emphasis text-fg-on-emphasis"
                                                : "bg-surface border border-line text-fg-secondary hover:bg-surface-subtle"
                                            }`}
                                          >
                                            {pill.label}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {rType === "html" && (
                                      <textarea
                                        rows={3}
                                        value={kp.htmlContent || ""}
                                        onChange={(e) => updateKp({ htmlContent: e.target.value })}
                                        placeholder="<div>Enter HTML content...</div>"
                                        className="w-full p-2.5 text-xs font-mono rounded-lg border border-line bg-surface text-fg outline-none focus:border-brand resize-y"
                                      />
                                    )}

                                    {(rType === "photo" || rType === "video" || rType === "file" || rType === "url") && (
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="url"
                                          value={kp.resourceUrl || ""}
                                          onChange={(e) => updateKp({ resourceUrl: e.target.value })}
                                          placeholder={
                                            rType === "photo"
                                              ? "Paste image URL or upload..."
                                              : rType === "video"
                                              ? "Paste video/YouTube URL or upload..."
                                              : rType === "file"
                                              ? "Paste file URL or upload..."
                                              : "https://..."
                                          }
                                          className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg outline-none focus:border-brand"
                                        />
                                        {rType !== "url" && (
                                          <label className="h-8 px-3 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg-secondary inline-flex items-center gap-1 cursor-pointer shrink-0">
                                            <Upload className="w-3 h-3" />
                                            <span>Upload</span>
                                            <input
                                              type="file"
                                              accept={rType === "photo" ? "image/*" : rType === "video" ? "video/*" : "*/*"}
                                              className="hidden"
                                              onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                const reader = new FileReader();
                                                reader.onload = () => {
                                                  if (typeof reader.result === "string") {
                                                    updateKp({ resourceUrl: reader.result, fileName: file.name });
                                                  }
                                                };
                                                reader.readAsDataURL(file);
                                                e.target.value = "";
                                              }}
                                            />
                                          </label>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPages((prev) =>
                                  prev.map((x) =>
                                    x.id === pg.id
                                      ? {
                                          ...x,
                                          sections: x.sections.map((s) =>
                                            s.id === sec.id
                                              ? { ...s, keyPoints: [...s.keyPoints, makeBlankKeyPoint()] }
                                              : s
                                          ),
                                        }
                                      : x
                                  )
                                )
                              }
                              className="text-xs font-semibold text-fg-muted hover:text-fg inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add key point</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}

                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPages((prev) =>
                            prev.map((x) =>
                              x.id === pg.id
                                ? {
                                    ...x,
                                    sections: [
                                      ...x.sections,
                                      {
                                        id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                        heading: "",
                                        description: "",
                                        keyPoints: [makeBlankKeyPoint()],
                                      },
                                    ],
                                  }
                                : x
                            )
                          )
                        }
                        className="text-xs font-semibold text-fg-muted hover:text-fg inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add section</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadSamplePagesCsv}
                    className="text-xs font-semibold text-fg-muted hover:text-fg inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Sample</span>
                  </button>
                  <input
                    ref={importPagesInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handleImportPagesFile}
                  />
                  <button
                    type="button"
                    onClick={() => importPagesInputRef.current?.click()}
                    className="text-xs font-semibold text-fg-muted hover:text-fg inline-flex items-center gap-1.5 cursor-pointer bg-transparent border-0 p-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import Pages (CSV)</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPages((prev) => [...prev, makeBlankPage()])}
                  className="text-xs font-semibold text-fg-muted hover:text-fg inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Page</span>
                </button>
              </div>
            </div>
          ) : (
          <div className="border border-line rounded-lg bg-surface">
            <button
              type="button"
              aria-expanded={sourceOpen}
              onClick={() => setSourceOpen((o) => !o)}
              className={`w-full flex items-center justify-between p-4 text-left cursor-pointer hover:bg-surface-subtle/80 ${sourceOpen ? "rounded-t-lg" : "rounded-lg"}`}
            >
              <span className="text-sm font-bold text-fg">{type === "url" ? "Link" : "Source"}</span>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-fg-muted">
                {url || fileName ? "Added" : "Required"}
                <ChevronDown className={`w-4 h-4 transition-transform ${sourceOpen ? "rotate-180" : ""}`} />
              </span>
            </button>
          {sourceOpen && (
          <div className="px-4 pb-4 pt-3 border-t border-line-subtle space-y-3">
            {type === "url" ? (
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
          )}
        </div>
      </DrawerShell>

    </div>
  );
}
