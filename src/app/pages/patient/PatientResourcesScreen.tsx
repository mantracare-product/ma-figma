import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Search,
} from "lucide-react";
import type { Client } from "../../../lib/clientsStore";
import {
  useResources,
  isResourceVisibleToClient,
  type ResourceItem,
  type ResourceItemType,
  type ResourceKeyPoint,
} from "../../../lib/resourcesStore";
import { useClientPortalSettings } from "../../../lib/clientPortalSettingsStore";
import { useOrganization } from "../../context/OrganizationContext";
import PageSectionsView from "../../components/resources/PageSectionsView";
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";
import { toast } from "sonner";

const FILTERS: Array<{ id: "all" | ResourceItemType; label: string }> = [
  { id: "all", label: "All" },
  { id: "page", label: "Guides" },
  { id: "video", label: "Videos" },
  { id: "file", label: "Files" },
  { id: "image", label: "Images" },
  { id: "url", label: "Links" },
];

const ICON: Record<ResourceItemType, React.ReactNode> = {
  page: <BookOpen className="w-5 h-5" aria-hidden="true" />,
  video: <Film className="w-5 h-5" aria-hidden="true" />,
  file: <FileText className="w-5 h-5" aria-hidden="true" />,
  image: <ImageIcon className="w-5 h-5" aria-hidden="true" />,
  url: <Link2 className="w-5 h-5" aria-hidden="true" />,
  html: <Code2 className="w-5 h-5" aria-hidden="true" />,
};

const formatTypeLabel = (t: ResourceItemType) => {
  if (t === "url") return "Link";
  if (t === "page") return "Page";
  if (t === "html") return "HTML";
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const normalizeKeyPoint = (kp: string | ResourceKeyPoint, idx: number): ResourceKeyPoint =>
  typeof kp === "string"
    ? { id: `kp-legacy-${idx}`, title: kp, description: "", resourceType: "none" }
    : kp;

/** Client portal > Resources: synced with workspace Resources cards & in-app page viewer. */
export default function PatientResourcesScreen() {
  const { activeClient } = useOutletContext<{ activeClient?: Client }>() || {};
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { activeOrganization } = useOrganization();
  const { settings } = useClientPortalSettings(activeOrganization?.id);
  const { resources } = useResources();
  const [filter, setFilter] = useState<"all" | ResourceItemType>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(params.get("open"));
  const [activeViewPageIdx, setActiveViewPageIdx] = useState(0);

  const visible = useMemo(
    () => (activeClient ? resources.filter((r) => isResourceVisibleToClient(r, activeClient as any)) : []),
    [resources, activeClient]
  );

  const shown = useMemo(
    () =>
      visible.filter((r) => {
        if (filter !== "all" && r.type !== filter) return false;
        const s = q.trim().toLowerCase();
        return (
          !s ||
          r.title.toLowerCase().includes(s) ||
          (r.description || "").toLowerCase().includes(s) ||
          (r.category || "").toLowerCase().includes(s) ||
          (r.fileName || "").toLowerCase().includes(s)
        );
      }),
    [visible, filter, q]
  );

  const opened =
    visible.find((r) => r.id === openId) ||
    (openId ? resources.find((r) => r.id === openId) || null : null);

  useEffect(() => {
    if (params.get("open") && !opened) setParams({}, { replace: true });
  }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!settings.features.resources) {
    return (
      <div className="max-w-xl mx-auto py-20 text-center space-y-2">
        <BookOpen className="w-10 h-10 mx-auto text-fg-faint" aria-hidden="true" />
        <h1 className="m-0 text-base font-semibold text-fg">Resources are not available</h1>
        <p className="m-0 text-xs text-fg-muted">Your care team has not turned on Resources for this portal.</p>
        <button
          type="button"
          onClick={() => navigate("/patient")}
          className="mt-3 h-9 px-4 rounded-full border border-line text-xs font-semibold cursor-pointer"
        >
          Back to home
        </button>
      </div>
    );
  }

  const openResource = (r: ResourceItem) => {
    setActiveViewPageIdx(0);
    setOpenId(r.id);
    setParams({ open: r.id }, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeResource = () => {
    setOpenId(null);
    setActiveViewPageIdx(0);
    setParams({}, { replace: true });
  };

  if (opened) {
    const subPages = opened.type === "page" && opened.pages && opened.pages.length > 0 ? opened.pages : [];
    const safePageIdx = subPages.length > 0 ? Math.min(activeViewPageIdx, subPages.length - 1) : 0;
    const currentPg = subPages.length > 0 ? subPages[safePageIdx] : null;
    const hasPrevPage = safePageIdx > 0;
    const hasNextPage = safePageIdx < subPages.length - 1;

    return (
      <div className="max-w-3xl mx-auto space-y-5 pb-12">
        {/* Top Bar: Back to Resources + Previous / Next Page Navigation */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeResource}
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
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-2xs space-y-2">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <h1 className="m-0 text-xl sm:text-2xl font-bold text-fg tracking-tight leading-snug">
                  {currentPg.title || `Page ${safePageIdx + 1}`}
                </h1>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-line text-fg-secondary shrink-0">
                  {opened.category || "General"}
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
                  className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-3"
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
        ) : opened.type === "page" && opened.page ? (
          <div className="space-y-5">
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-2xs space-y-2">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <h1 className="m-0 text-xl sm:text-2xl font-bold text-fg tracking-tight leading-snug">
                  {opened.title}
                </h1>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-line text-fg-secondary shrink-0">
                  {opened.category || "General"}
                </span>
              </div>
              {opened.description && (
                <p className="m-0 text-sm text-fg-muted leading-relaxed">
                  {opened.description}
                </p>
              )}
            </div>
            <PageSectionsView page={opened.page} onNavigate={(u) => navigate(u)} />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Premium Header Card for Video / Image / File / Link */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-2xs space-y-2">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <h1 className="m-0 text-xl sm:text-2xl font-bold text-fg tracking-tight leading-snug">
                  {opened.title}
                </h1>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted border border-line text-fg-secondary">
                    {opened.category || "General"}
                  </span>
                  {opened.url && opened.type !== "url" && (
                    <a
                      href={opened.url}
                      download={opened.fileName || opened.title}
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
              {opened.description && (
                <p className="m-0 text-sm text-fg-muted leading-relaxed">
                  {opened.description}
                </p>
              )}
            </div>

            {/* Content Card */}
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6 shadow-2xs">
              {opened.type === "url" ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-line bg-surface-subtle px-3.5 py-2.5 text-xs font-mono text-fg-muted break-all">
                    {opened.url || "No URL provided"}
                  </div>
                  <div className="flex items-center justify-end gap-2 flex-wrap">
                    {opened.url && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(opened.url);
                            toast.success("Link copied");
                          }}
                          className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
                        >
                          Copy Link
                        </button>
                        <a
                          href={opened.url}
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
              ) : opened.type === "video" ? (
                opened.url ? (
                  getEmbedVideoUrl(opened.url) ? (
                    <iframe
                      src={getEmbedVideoUrl(opened.url)!}
                      title={opened.title}
                      className="w-full aspect-video rounded-xl border-0 bg-black"
                      allow="autoplay; fullscreen"
                      allowFullScreen
                    />
                  ) : (
                    <video src={opened.url} controls className="w-full max-h-[70vh] rounded-xl bg-black" />
                  )
                ) : (
                  <div className="p-12 text-center text-xs text-fg-muted">No video URL available.</div>
                )
              ) : opened.type === "image" ? (
                opened.url ? (
                  <div className="flex justify-center">
                    <img
                      src={opened.url}
                      alt={opened.title}
                      className="max-w-full max-h-[75vh] rounded-xl border border-line object-contain"
                    />
                  </div>
                ) : (
                  <div className="p-12 text-center text-xs text-fg-muted">No image URL available.</div>
                )
              ) : opened.type === "html" ? (
                <iframe
                  title={opened.title}
                  sandbox=""
                  srcDoc={opened.htmlContent || opened.url}
                  className="w-full min-h-[60vh] rounded-xl border border-line"
                />
              ) : opened.url ? (
                <div className="space-y-3">
                  <iframe
                    src={opened.url}
                    title={opened.title}
                    className="w-full h-[65vh] sm:h-[70vh] rounded-xl border border-line bg-canvas"
                  />
                  <div className="flex items-center justify-between text-xs text-fg-muted px-1">
                    <span className="truncate">{opened.fileName || opened.title}</span>
                    {opened.fileSize && <span className="shrink-0">{opened.fileSize}</span>}
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center text-xs text-fg-muted">No preview URL available.</div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="m-0 text-base font-semibold text-fg">Resources</h1>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search resources..."
            aria-label="Search resources"
            className="w-full h-9 pl-9 pr-3 rounded-full border border-line bg-surface text-xs sm:text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Resource type">
        {FILTERS.map((f) => {
          const n = f.id === "all" ? visible.length : visible.filter((r) => r.type === f.id).length;
          return (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer border transition-colors ${
                filter === f.id
                  ? "bg-emphasis text-fg-on-emphasis border-transparent"
                  : "bg-surface text-fg-secondary border-line hover:bg-surface-subtle"
              }`}
            >
              {f.label} <span className="opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <div className="py-16 text-center bg-surface rounded-2xl border border-line select-none">
          <BookOpen className="w-10 h-10 mx-auto text-fg-faint mb-2" aria-hidden="true" />
          <h3 className="m-0 text-base font-semibold text-fg">
            {visible.length === 0 ? "Nothing shared with you yet" : "No resources match"}
          </h3>
          <p className="m-0 mt-1 text-xs text-fg-subtle">
            {visible.length === 0
              ? "Guides and files your care team shares will show up here."
              : "Try a different search or filter."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {shown.map((r) => {
            const thumb =
              r.thumbnailUrl ||
              r.page?.coverImage ||
              (r.type === "image" && r.url ? r.url : "");
            return (
              <div
                key={r.id}
                className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col hover:border-line-strong hover:shadow-xs transition-all"
              >
                {/* Card Thumbnail */}
                <div className="aspect-video bg-surface-subtle border-b border-line-subtle relative overflow-hidden flex items-center justify-center">
                  {thumb ? (
                    <img src={thumb} alt={r.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-11 h-11 rounded-2xl bg-surface border border-line flex items-center justify-center text-brand-fg">
                      {ICON[r.type]}
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface/90 backdrop-blur-xs border border-line text-fg-secondary">
                    {formatTypeLabel(r.type)}
                  </span>
                  <span className="absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface/90 backdrop-blur-xs border border-line text-fg-muted">
                    {r.category || "General"}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="m-0 text-sm font-bold text-fg line-clamp-2 leading-snug">
                      {r.title}
                    </h3>
                    {r.description && (
                      <p className="m-0 text-xs text-fg-muted line-clamp-2 leading-relaxed">
                        {r.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-line-subtle flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-fg-muted truncate">
                      {r.pages && r.pages.length > 0
                        ? `${r.pages.length} ${r.pages.length === 1 ? "Page" : "Pages"}`
                        : formatTypeLabel(r.type)}
                    </span>

                    <button
                      type="button"
                      onClick={() => openResource(r)}
                      className="h-7 px-3 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
