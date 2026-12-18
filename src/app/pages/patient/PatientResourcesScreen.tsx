import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { BookOpen, ExternalLink, FileText, Film, Image as ImageIcon, Link2, Search, Code2 } from "lucide-react";
import type { Client } from "../../../lib/clientsStore";
import { useResources, isResourceVisibleToClient, type ResourceItem, type ResourceItemType } from "../../../lib/resourcesStore";
import { useClientPortalSettings } from "../../../lib/clientPortalSettingsStore";
import { useOrganization } from "../../context/OrganizationContext";
import DrawerShell from "../../components/ui/DrawerShell";
import MantraPageDrawer from "../../components/resources/MantraPageDrawer";
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";

const FILTERS: Array<{ id: "all" | ResourceItemType; label: string }> = [
  { id: "all", label: "All" },
  { id: "page", label: "Guides" },
  { id: "video", label: "Videos" },
  { id: "file", label: "Files" },
  { id: "image", label: "Images" },
  { id: "url", label: "Links" },
  { id: "html", label: "Articles" },
];

const ICON: Record<ResourceItemType, React.ReactNode> = {
  page: <BookOpen className="w-4 h-4" aria-hidden="true" />,
  video: <Film className="w-4 h-4" aria-hidden="true" />,
  file: <FileText className="w-4 h-4" aria-hidden="true" />,
  image: <ImageIcon className="w-4 h-4" aria-hidden="true" />,
  url: <Link2 className="w-4 h-4" aria-hidden="true" />,
  html: <Code2 className="w-4 h-4" aria-hidden="true" />,
};

/** Client portal > Resources: only client-visible resources. Pages open in a reader drawer. */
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

  const visible = useMemo(
    () => (activeClient ? resources.filter((r) => isResourceVisibleToClient(r, activeClient as any)) : []),
    [resources, activeClient]
  );
  const shown = visible.filter((r) => {
    if (filter !== "all" && r.type !== filter) return false;
    const s = q.trim().toLowerCase();
    return !s || r.title.toLowerCase().includes(s) || (r.description || "").toLowerCase().includes(s) || (r.category || "").toLowerCase().includes(s);
  });
  const opened = visible.find((r) => r.id === openId) || null;

  useEffect(() => {
    if (params.get("open") && !opened) setParams({}, { replace: true });
  }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!settings.features.resources) {
    return (
      <div className="max-w-xl mx-auto py-20 text-center space-y-2">
        <BookOpen className="w-10 h-10 mx-auto text-fg-faint" aria-hidden="true" />
        <h1 className="m-0 text-base font-semibold text-fg">Resources are not available</h1>
        <p className="m-0 text-xs text-fg-muted">Your care team has not turned on Resources for this portal.</p>
        <button type="button" onClick={() => navigate("/patient")} className="mt-3 h-9 px-4 rounded-full border border-line text-xs font-semibold cursor-pointer">Back to home</button>
      </div>
    );
  }

  const open = (r: ResourceItem) => {
    if (r.type === "page" || r.type === "html" || r.type === "video" || r.type === "image") {
      setOpenId(r.id);
      setParams({ open: r.id }, { replace: true });
    } else {
      window.open(r.url, "_blank", "noopener,noreferrer");
    }
  };
  const close = () => {
    setOpenId(null);
    setParams({}, { replace: true });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      <h1 className="m-0 text-base font-semibold text-fg">Resources</h1>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search resources" aria-label="Search resources" className="w-full h-10 pl-10 pr-3 rounded-full border border-line bg-surface text-sm" />
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Resource type">
        {FILTERS.map((f) => {
          const n = f.id === "all" ? visible.length : visible.filter((r) => r.type === f.id).length;
          return (
            <button key={f.id} role="tab" aria-selected={filter === f.id} type="button" onClick={() => setFilter(f.id)} className={`h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer border ${filter === f.id ? "bg-emphasis-soft-alt3 text-fg-on-emphasis border-transparent" : "bg-surface text-fg-secondary border-line"}`}>
              {f.label} <span className="opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <div className="py-16 text-center bg-surface rounded-3xl border border-line-strong/80 select-none">
          <BookOpen className="w-10 h-10 mx-auto text-fg-faint mb-2" aria-hidden="true" />
          <h3 className="m-0 text-base font-semibold text-fg">{visible.length === 0 ? "Nothing shared with you yet" : "No resources match"}</h3>
          <p className="m-0 mt-1 text-xs text-fg-subtle">{visible.length === 0 ? "Guides and files your care team shares will show up here." : "Try a different search or filter."}</p>
        </div>
      ) : (
        <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-3">
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => open(r)} className="w-full h-full text-left p-4 rounded-2xl border border-line bg-surface hover:border-line-strong transition-colors cursor-pointer space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fg-muted">{ICON[r.type]}{FILTERS.find((f) => f.id === r.type)?.label.replace(/s$/, "") || r.type}{r.category ? ` · ${r.category}` : ""}</span>
                <span className="block text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{r.title}</span>
                {r.description && <span className="block text-xs text-fg-subtle line-clamp-2">{r.description}</span>}
                {!(r.type === "page" || r.type === "html" || r.type === "video" || r.type === "image") && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-fg-600">Open <ExternalLink className="w-3 h-3" aria-hidden="true" /></span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      <MantraPageDrawer isOpen={opened?.type === "page"} resourceId={opened?.type === "page" ? opened.id : null} canEdit={false} onClose={close} onNavigate={(u) => navigate(u)} />

      <DrawerShell isOpen={!!opened && opened.type !== "page"} onClose={close} title={opened?.title || ""} subtitle={opened?.category} icon={<BookOpen className="w-5 h-5 text-fg-secondary" />} width="max-w-2xl" bodyClassName="flex-1 overflow-y-auto p-5 sm:p-7 bg-surface">
        {opened && (
          opened.type === "html" ? (
            <iframe title={opened.title} sandbox="" srcDoc={opened.htmlContent || opened.url} className="w-full min-h-[60vh] rounded-xl border border-line" />
          ) : opened.type === "video" ? (
            getEmbedVideoUrl(opened.url) ? <div className="aspect-video rounded-xl overflow-hidden border border-line"><iframe src={getEmbedVideoUrl(opened.url)!} title={opened.title} className="w-full h-full" allowFullScreen /></div> : <video src={opened.url} controls className="w-full rounded-xl" />
          ) : (
            <img src={opened.url} alt={opened.title} className="w-full rounded-xl border border-line" />
          )
        )}
      </DrawerShell>
    </div>
  );
}
