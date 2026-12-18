import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import AudiencePicker from "./AudiencePicker";
import PageRenderer from "./PageRenderer";
import { useResources, type PageSection, type PageSectionType, type ResourceAudience, type MantraPage } from "../../../lib/resourcesStore";
import { useAuth } from "../../context/AuthContext";

const SECTION_META: Array<{ type: PageSectionType; label: string }> = [
  { type: "heading", label: "Heading" },
  { type: "richtext", label: "Rich text" },
  { type: "image", label: "Image" },
  { type: "video", label: "Video" },
  { type: "checklist", label: "Checklist" },
  { type: "callout", label: "Callout" },
  { type: "cta", label: "Call to action" },
  { type: "faq", label: "FAQ" },
  { type: "file", label: "File download" },
  { type: "divider", label: "Divider" },
];

const newId = () => `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
function blank(type: PageSectionType): PageSection {
  const id = newId();
  switch (type) {
    case "heading": return { id, type, text: "", level: 2 };
    case "richtext": return { id, type, text: "" };
    case "image": return { id, type, url: "", alt: "" };
    case "video": return { id, type, url: "" };
    case "checklist": return { id, type, title: "", items: [""] };
    case "callout": return { id, type, tone: "info", title: "", text: "" };
    case "cta": return { id, type, label: "", url: "" };
    case "faq": return { id, type, items: [{ q: "", a: "" }] };
    case "file": return { id, type, name: "", url: "" };
    case "divider": return { id, type };
  }
}

const inputCls = "w-full h-9 px-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500";

function SectionEditor({ s, onChange }: { s: PageSection; onChange: (n: PageSection) => void }) {
  const set = (patch: any) => onChange({ ...s, ...patch } as PageSection);
  switch (s.type) {
    case "heading":
      return (
        <div className="flex gap-2">
          <input aria-label="Heading text" value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Heading" className={inputCls} />
          <select aria-label="Heading level" value={s.level} onChange={(e) => set({ level: Number(e.target.value) })} className="h-9 px-2 rounded-lg border border-line bg-surface text-sm">
            <option value={1}>H1</option><option value={2}>H2</option><option value={3}>H3</option>
          </select>
        </div>
      );
    case "richtext":
      return <textarea aria-label="Text" rows={5} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Write here. **bold**, _italic_, [link](https://...), lines starting with - make a list." className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface resize-y" />;
    case "image":
      return (
        <div className="space-y-2">
          <input aria-label="Image URL" value={s.url} onChange={(e) => set({ url: e.target.value })} placeholder="Image URL" className={inputCls} />
          <input aria-label="Alt text" value={s.alt} onChange={(e) => set({ alt: e.target.value })} placeholder="Alt text (describes the image)" className={inputCls} />
          <input aria-label="Caption" value={s.caption || ""} onChange={(e) => set({ caption: e.target.value })} placeholder="Caption (optional)" className={inputCls} />
        </div>
      );
    case "video":
      return (
        <div className="space-y-2">
          <input aria-label="Video URL" value={s.url} onChange={(e) => set({ url: e.target.value })} placeholder="YouTube, Vimeo or direct video URL" className={inputCls} />
          <input aria-label="Caption" value={s.caption || ""} onChange={(e) => set({ caption: e.target.value })} placeholder="Caption (optional)" className={inputCls} />
        </div>
      );
    case "checklist":
      return (
        <div className="space-y-2">
          <input aria-label="Checklist title" value={s.title || ""} onChange={(e) => set({ title: e.target.value })} placeholder="Title (optional)" className={inputCls} />
          {s.items.map((it, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label={`Item ${i + 1}`} value={it} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={`Item ${i + 1}`} className={inputCls} />
              <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => set({ items: s.items.filter((_, j) => j !== i) })} className="px-2 text-fg-muted hover:text-danger-fg-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => set({ items: [...s.items, ""] })} className="text-xs font-semibold text-primary-fg-600 cursor-pointer">+ Add item</button>
        </div>
      );
    case "callout":
      return (
        <div className="space-y-2">
          <div className="flex gap-2">
            <select aria-label="Tone" value={s.tone} onChange={(e) => set({ tone: e.target.value })} className="h-9 px-2 rounded-lg border border-line bg-surface text-sm">
              <option value="info">Info</option><option value="success">Success</option><option value="warning">Warning</option>
            </select>
            <input aria-label="Callout title" value={s.title || ""} onChange={(e) => set({ title: e.target.value })} placeholder="Title (optional)" className={inputCls} />
          </div>
          <textarea aria-label="Callout text" rows={3} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Message" className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface resize-y" />
        </div>
      );
    case "cta":
      return (
        <div className="space-y-2">
          <input aria-label="Button label" value={s.label} onChange={(e) => set({ label: e.target.value })} placeholder="Button label" className={inputCls} />
          <input aria-label="Button link" value={s.url} onChange={(e) => set({ url: e.target.value })} placeholder="Link (https://... or /patient/book)" className={inputCls} />
          <input aria-label="Description" value={s.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="Short description (optional)" className={inputCls} />
        </div>
      );
    case "faq":
      return (
        <div className="space-y-3">
          {s.items.map((it, i) => (
            <div key={i} className="space-y-1.5 rounded-lg border border-line-subtle p-2.5">
              <div className="flex gap-2">
                <input aria-label={`Question ${i + 1}`} value={it.q} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} placeholder="Question" className={inputCls} />
                <button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => set({ items: s.items.filter((_, j) => j !== i) })} className="px-2 text-fg-muted hover:text-danger-fg-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
              <textarea aria-label={`Answer ${i + 1}`} rows={2} value={it.a} onChange={(e) => set({ items: s.items.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} placeholder="Answer" className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface resize-y" />
            </div>
          ))}
          <button type="button" onClick={() => set({ items: [...s.items, { q: "", a: "" }] })} className="text-xs font-semibold text-primary-fg-600 cursor-pointer">+ Add question</button>
        </div>
      );
    case "file":
      return (
        <div className="space-y-2">
          <input aria-label="File name" value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Display name" className={inputCls} />
          <input aria-label="File URL" value={s.url} onChange={(e) => set({ url: e.target.value })} placeholder="File URL" className={inputCls} />
          <input aria-label="File size" value={s.size || ""} onChange={(e) => set({ size: e.target.value })} placeholder="Size, e.g. 240 KB (optional)" className={inputCls} />
        </div>
      );
    case "divider":
      return <p className="m-0 text-xs text-fg-muted">A horizontal line between sections.</p>;
  }
}

/** Builder for Mantra Pages. Autosaves as a draft; Publish makes it visible to its audience. */
export default function PageBuilderDrawer({ isOpen, resourceId, onClose }: { isOpen: boolean; resourceId: string | null; onClose: () => void }) {
  const { resources, addResource, updateResource } = useResources();
  const { user } = useAuth();
  const existing = useMemo(() => resources.find((r) => r.id === resourceId) || null, [resources, resourceId]);

  const [id, setId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [audience, setAudience] = useState<ResourceAudience>({ mode: "clients" });
  const [sections, setSections] = useState<PageSection[]>([]);
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [preview, setPreview] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const dirty = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    dirty.current = false;
    setSaved("idle");
    setPreview(false);
    setAddOpen(false);
    if (existing) {
      setId(existing.id);
      setTitle(existing.title);
      setDescription(existing.description || "");
      setCategory(existing.category || "General");
      setAudience(existing.audience || { mode: "clients" });
      setSections(existing.page?.sections || []);
      setStatus(existing.status || "draft");
    } else {
      setId(null);
      setTitle("");
      setDescription("");
      setCategory("General");
      setAudience({ mode: "clients" });
      setSections([]);
      setStatus("draft");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, resourceId]);

  const touch = <T,>(setter: (v: T) => void) => (v: T) => { dirty.current = true; setter(v); setSaved("saving"); };

  const persist = (nextStatus = status) => {
    const page: MantraPage = { version: 1, sections };
    const payload = {
      title: title.trim() || "Untitled page",
      description: description.trim(),
      type: "page" as const,
      source: "url" as const,
      url: "",
      category: category.trim() || "General",
      scopeLevel: "admin" as const,
      audience,
      page,
      status: nextStatus,
      createdBy: user?.name || "Platform Administrator",
    };
    if (id) updateResource(id, payload);
    else setId(addResource(payload).id);
  };

  // Autosave (debounced). Nothing is written until the author changes something.
  useEffect(() => {
    if (!isOpen || !dirty.current) return;
    const t = setTimeout(() => { persist(); dirty.current = false; setSaved("saved"); }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, category, audience, sections, status, isOpen]);

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    touch(setSections)(next);
  };

  const publish = () => {
    if (!title.trim()) return toast.error("Add a title before publishing");
    if (sections.length === 0) return toast.error("Add at least one section before publishing");
    persist("published");
    dirty.current = false;
    setStatus("published");
    setSaved("saved");
    toast.success(status === "published" ? "Page updated" : "Page published");
  };

  const unpublish = () => { setStatus("draft"); persist("draft"); dirty.current = false; toast.success("Page moved back to draft"); };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={existing ? "Edit Mantra Page" : "New Mantra Page"}
      subtitle={saved === "saving" ? "Saving..." : saved === "saved" ? "All changes saved" : status === "published" ? "Published" : "Draft"}
      icon={<FileText className="w-5 h-5 text-fg-secondary" />}
      width="max-w-3xl"
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-surface-subtle/50"
      footer={
        <div className="flex items-center justify-between gap-2 w-full flex-wrap">
          <div className="inline-flex rounded-lg border border-line overflow-hidden" role="group" aria-label="Editor mode">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={`px-3 h-9 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${!preview ? "bg-primary-50 text-brand-fg" : "bg-surface text-fg-secondary"}`}><Pencil className="w-3.5 h-3.5" />Edit</button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={`px-3 h-9 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${preview ? "bg-primary-50 text-brand-fg" : "bg-surface text-fg-secondary"}`}><Eye className="w-3.5 h-3.5" />Preview</button>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-bold px-2 py-1 rounded-full ${status === "published" ? "bg-success-50 text-success-fg-700" : "bg-surface-muted text-fg-secondary"}`}>{status === "published" ? "Published" : "Draft"}</span>
            {status === "published" && <button type="button" onClick={unpublish} className="px-3 h-9 text-xs font-semibold text-fg-tertiary hover:bg-surface-muted rounded-lg cursor-pointer">Unpublish</button>}
            <button type="button" onClick={onClose} className="px-4 h-9 text-xs font-semibold text-fg-tertiary hover:bg-surface-muted rounded-lg cursor-pointer">Close</button>
            <button type="button" onClick={publish} className="px-5 h-9 text-xs font-bold text-fg-on-emphasis bg-brand hover:bg-primary-700 rounded-lg cursor-pointer">{status === "published" ? "Update" : "Publish"}</button>
          </div>
        </div>
      }
    >
      {preview ? (
        <div className="bg-surface border border-line rounded-xl p-6 max-w-2xl mx-auto">
          <h1 className="m-0 mb-4 text-2xl font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{title || "Untitled page"}</h1>
          <PageRenderer page={{ version: 1, sections }} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="border border-line rounded-lg bg-surface p-4 space-y-3">
            <div>
              <label htmlFor="pg-title" className="text-[13px] font-medium text-fg-secondary block mb-1.5">Page title <span className="text-danger-fg-500">*</span></label>
              <input id="pg-title" value={title} onChange={(e) => touch(setTitle)(e.target.value)} placeholder="e.g. Welcome: what to expect" className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pg-desc" className="text-[13px] font-medium text-fg-secondary block mb-1.5">Short description</label>
                <input id="pg-desc" value={description} onChange={(e) => touch(setDescription)(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label htmlFor="pg-cat" className="text-[13px] font-medium text-fg-secondary block mb-1.5">Category</label>
                <input id="pg-cat" value={category} onChange={(e) => touch(setCategory)(e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>

          <AudiencePicker value={audience} onChange={touch(setAudience)} />

          <div className="space-y-3">
            {sections.length === 0 && <p className="m-0 py-6 text-center text-sm text-fg-muted border border-dashed border-line rounded-xl bg-surface">No sections yet. Add your first section below.</p>}
            {sections.map((s, i) => (
              <div key={s.id} className="border border-line rounded-xl bg-surface p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-fg-secondary uppercase tracking-wide">{i + 1}. {SECTION_META.find((m) => m.type === s.type)?.label}</span>
                  <div className="flex items-center gap-0.5">
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="p-1.5 text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" aria-label="Move down" disabled={i === sections.length - 1} onClick={() => move(i, 1)} className="p-1.5 text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" aria-label="Delete section" onClick={() => touch(setSections)(sections.filter((x) => x.id !== s.id))} className="p-1.5 text-fg-muted hover:text-danger-fg-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <SectionEditor s={s} onChange={(n) => touch(setSections)(sections.map((x) => (x.id === s.id ? n : x)))} />
              </div>
            ))}

            <div className="relative">
              <button type="button" aria-expanded={addOpen} onClick={() => setAddOpen((o) => !o)} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-primary-50 text-brand-fg hover:bg-primary-100 text-xs font-semibold cursor-pointer"><Plus className="w-3.5 h-3.5" />Add section</button>
              {addOpen && (
                <div role="menu" className="absolute z-20 mt-1 w-56 rounded-xl border border-line bg-surface shadow-xl p-1.5">
                  {SECTION_META.map((m) => (
                    <button key={m.type} role="menuitem" type="button" onClick={() => { touch(setSections)([...sections, blank(m.type)]); setAddOpen(false); }} className="w-full text-left px-3 py-2 text-xs rounded-md hover:bg-surface-subtle cursor-pointer">{m.label}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DrawerShell>
  );
}
