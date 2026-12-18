import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft, BookOpen, ChevronDown, Copy, Download, Eye, FileText, Film, GripVertical, HelpCircle, ImageIcon, Images, Lightbulb, ListChecks, ListOrdered,
  MousePointerClick, Pencil, Plus, Trash2, Upload,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import PremiumSelect from "../ui/PremiumSelect";
import AudiencePicker from "./AudiencePicker";
import PageSectionsView, { SectionCard } from "./PageSectionsView";
import { PAGE_TEMPLATES } from "../../../lib/pageTemplates";
import { useResources, type MantraPage, type PageSection, type PageSectionType, type ResourceAudience } from "../../../lib/resourcesStore";
import { fmtDateTime } from "../../../lib/dateFmt";

const SECTION_META: Array<{ type: PageSectionType; label: string; hint: string; icon: React.ReactNode }> = [
  { type: "intro", label: "Intro", hint: "A heading and a short paragraph", icon: <AlignLeft className="w-4 h-4" /> },
  { type: "features", label: "Feature list", hint: "Check-marked rows with a one-line description", icon: <ListChecks className="w-4 h-4" /> },
  { type: "richtext", label: "Rich text", hint: "Paragraphs, bold, links and lists", icon: <FileText className="w-4 h-4" /> },
  { type: "image", label: "Image", hint: "One image with alt text and caption", icon: <ImageIcon className="w-4 h-4" /> },
  { type: "gallery", label: "Image gallery", hint: "A grid of images with zoom", icon: <Images className="w-4 h-4" /> },
  { type: "video", label: "Video", hint: "YouTube, Vimeo or an uploaded video", icon: <Film className="w-4 h-4" /> },
  { type: "steps", label: "Steps", hint: "Numbered instructions", icon: <ListOrdered className="w-4 h-4" /> },
  { type: "callout", label: "Callout or tip", hint: "Highlight something important", icon: <Lightbulb className="w-4 h-4" /> },
  { type: "faq", label: "FAQ", hint: "Questions that expand to answers", icon: <HelpCircle className="w-4 h-4" /> },
  { type: "file", label: "File download", hint: "A document people can download", icon: <Download className="w-4 h-4" /> },
  { type: "buttons", label: "Buttons and links", hint: "Open a screen in the app or an outside link", icon: <MousePointerClick className="w-4 h-4" /> },
];
const META = Object.fromEntries(SECTION_META.map((m) => [m.type, m])) as Record<PageSectionType, (typeof SECTION_META)[number]>;

const uid = () => `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
function blank(type: PageSectionType): PageSection {
  const id = uid();
  const title = META[type].label;
  switch (type) {
    case "intro": return { id, type, title: "What this covers", heading: "", text: "" };
    case "features": return { id, type, title, items: [{ title: "" }] };
    case "richtext": return { id, type, title, text: "" };
    case "image": return { id, type, title, image: { url: "", alt: "" } };
    case "gallery": return { id, type, title, images: [{ url: "", alt: "" }] };
    case "video": return { id, type, title, url: "" };
    case "steps": return { id, type, title, items: [{ title: "" }] };
    case "callout": return { id, type, title: "Tip", tone: "info", heading: "", text: "" };
    case "faq": return { id, type, title, items: [{ q: "", a: "" }] };
    case "file": return { id, type, title, name: "", url: "" };
    case "buttons": return { id, type, title: "Next step", items: [{ label: "", url: "" }] };
  }
}

const inputCls = "w-full h-9 px-3 bg-surface border border-line rounded-xl text-xs text-fg outline-none focus:border-brand focus-visible:ring-2 focus-visible:ring-brand placeholder:text-fg-muted-alt2";
const areaCls = "w-full p-2.5 bg-surface border border-line rounded-xl text-xs text-fg outline-none focus:border-brand resize-y";
const ghostBtn = "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-soft-alt cursor-pointer";

/** Reads a file as a data URL with progress. Files are stored with the page in browser storage, so size is capped. */
function UploadField({ accept, maxMB, value, name, onChange, label }: { accept: string; maxMB: number; value: string; name?: string; onChange: (dataUrl: string, fileName: string, size: string) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const pick = (file?: File | null) => {
    if (!file) return;
    if (file.size > maxMB * 1024 * 1024) {
      toast.error(`File is too large (max ${maxMB} MB). For bigger files, paste a link instead.`);
      return;
    }
    const r = new FileReader();
    r.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    r.onerror = () => { setProgress(null); toast.error("Could not read that file."); };
    r.onload = () => {
      setProgress(null);
      const kb = file.size / 1024;
      onChange(String(r.result), file.name, kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`);
    };
    setProgress(0);
    r.readAsDataURL(file);
  };
  return (
    <div className="space-y-2">
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      {progress !== null ? (
        <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Uploading" className="h-9 rounded-xl border border-line bg-surface-subtle overflow-hidden relative">
          <div className="h-full bg-primary-100 transition-all" style={{ width: `${progress}%` }} />
          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold text-fg-soft-alt">Uploading {progress}%</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => ref.current?.click()} className={ghostBtn}><Upload className="w-3.5 h-3.5" />{value ? "Replace" : label}</button>
          {value && <button type="button" onClick={() => onChange("", "", "")} className={`${ghostBtn} text-danger-fg-700`}><Trash2 className="w-3.5 h-3.5" />Remove</button>}
          {value.startsWith("data:") && name && <span className="text-[11px] text-fg-muted-alt2 truncate">{name}</span>}
        </div>
      )}
    </div>
  );
}

function ItemList<T>({ items, onChange, blankItem, render, addLabel }: { items: T[]; onChange: (n: T[]) => void; blankItem: () => T; render: (it: T, set: (p: Partial<T>) => void, i: number) => React.ReactNode; addLabel: string }) {
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="flex-1 min-w-0 space-y-1.5">{render(it, (p) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x))), i)}</div>
          <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} disabled={items.length === 1} className="mt-1.5 p-1 text-fg-muted hover:text-danger-fg-500 disabled:opacity-30 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, blankItem()])} className="text-xs font-semibold text-primary-fg-600 cursor-pointer inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" />{addLabel}</button>
    </div>
  );
}

function SectionEditor({ s, onChange }: { s: PageSection; onChange: (n: PageSection) => void }) {
  const set = (patch: any) => onChange({ ...s, ...patch } as PageSection);
  switch (s.type) {
    case "intro":
      return (
        <div className="space-y-2">
          <input aria-label="Heading" value={s.heading} onChange={(e) => set({ heading: e.target.value })} placeholder="Heading" className={inputCls} />
          <textarea aria-label="Paragraph" rows={3} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Short paragraph. **bold**, _italic_, [link](https://...)" className={areaCls} />
        </div>
      );
    case "richtext":
      return <textarea aria-label="Text" rows={6} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Write here. **bold**, _italic_, [link](https://...), lines starting with - make a list." className={areaCls} />;
    case "features":
    case "steps":
      return (
        <ItemList
          items={s.items}
          onChange={(items) => set({ items })}
          blankItem={() => ({ title: "", description: "" })}
          addLabel={s.type === "steps" ? "Add step" : "Add feature"}
          render={(it, p, i) => (
            <>
              <input aria-label={`Title ${i + 1}`} value={it.title} onChange={(e) => p({ title: e.target.value })} placeholder={s.type === "steps" ? `Step ${i + 1}` : "Title"} className={inputCls} />
              <input aria-label={`Description ${i + 1}`} value={it.description || ""} onChange={(e) => p({ description: e.target.value })} placeholder="One-line description (optional)" className={inputCls} />
            </>
          )}
        />
      );
    case "image":
      return (
        <div className="space-y-2">
          {s.image.url && <img src={s.image.url} alt={s.image.alt} className="w-full max-h-56 object-cover rounded-xl border border-line" />}
          <UploadField accept="image/*" maxMB={2} value={s.image.url} onChange={(url) => set({ image: { ...s.image, url } })} label="Upload image" />
          <input aria-label="Image link" value={s.image.url.startsWith("data:") ? "" : s.image.url} onChange={(e) => set({ image: { ...s.image, url: e.target.value } })} placeholder="...or paste an image link" className={inputCls} />
          <input aria-label="Alt text" value={s.image.alt} onChange={(e) => set({ image: { ...s.image, alt: e.target.value } })} placeholder="Alt text: describe the image" className={inputCls} />
          <input aria-label="Caption" value={s.image.caption || ""} onChange={(e) => set({ image: { ...s.image, caption: e.target.value } })} placeholder="Caption (optional)" className={inputCls} />
        </div>
      );
    case "gallery":
      return (
        <ItemList
          items={s.images}
          onChange={(images) => set({ images })}
          blankItem={() => ({ url: "", alt: "", caption: "" } as { url: string; alt: string; caption?: string })}
          addLabel="Add image"
          render={(img, p, i) => (
            <div className="rounded-xl border border-line-subtle p-2.5 space-y-2">
              {img.url && <img src={img.url} alt={img.alt} className="w-full max-h-40 object-cover rounded-lg" />}
              <UploadField accept="image/*" maxMB={2} value={img.url} onChange={(url) => p({ url })} label="Upload image" />
              <input aria-label={`Alt text ${i + 1}`} value={img.alt} onChange={(e) => p({ alt: e.target.value })} placeholder="Alt text" className={inputCls} />
              <input aria-label={`Caption ${i + 1}`} value={img.caption || ""} onChange={(e) => p({ caption: e.target.value })} placeholder="Caption (optional)" className={inputCls} />
            </div>
          )}
        />
      );
    case "video":
      return (
        <div className="space-y-2">
          <input aria-label="Video link" value={s.url.startsWith("data:") ? "" : s.url} onChange={(e) => set({ url: e.target.value })} placeholder="YouTube or Vimeo link" className={inputCls} />
          <UploadField accept="video/*" maxMB={4} value={s.url.startsWith("data:") ? s.url : ""} onChange={(url) => set({ url })} label="Upload video (up to 4 MB)" />
          <input aria-label="Caption" value={s.caption || ""} onChange={(e) => set({ caption: e.target.value })} placeholder="Caption (optional)" className={inputCls} />
        </div>
      );
    case "callout":
      return (
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="w-32 shrink-0">
              <PremiumSelect ariaLabel="Tone" value={s.tone} onChange={(v) => set({ tone: v })} options={[{ value: "info", label: "Info" }, { value: "success", label: "Tip" }, { value: "warning", label: "Warning" }]} />
            </div>
            <input aria-label="Callout heading" value={s.heading || ""} onChange={(e) => set({ heading: e.target.value })} placeholder="Heading (optional)" className={inputCls} />
          </div>
          <textarea aria-label="Callout text" rows={3} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Message" className={areaCls} />
        </div>
      );
    case "faq":
      return (
        <ItemList
          items={s.items}
          onChange={(items) => set({ items })}
          blankItem={() => ({ q: "", a: "" })}
          addLabel="Add question"
          render={(it, p, i) => (
            <>
              <input aria-label={`Question ${i + 1}`} value={it.q} onChange={(e) => p({ q: e.target.value })} placeholder="Question" className={inputCls} />
              <textarea aria-label={`Answer ${i + 1}`} rows={2} value={it.a} onChange={(e) => p({ a: e.target.value })} placeholder="Answer" className={areaCls} />
            </>
          )}
        />
      );
    case "file":
      return (
        <div className="space-y-2">
          <UploadField accept="*/*" maxMB={2} value={s.url.startsWith("data:") ? s.url : ""} name={s.name} onChange={(url, name, size) => set({ url, name: name || s.name, size })} label="Upload file (up to 2 MB)" />
          <input aria-label="File link" value={s.url.startsWith("data:") ? "" : s.url} onChange={(e) => set({ url: e.target.value })} placeholder="...or paste a file link" className={inputCls} />
          <input aria-label="Display name" value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Display name" className={inputCls} />
        </div>
      );
    case "buttons":
      return (
        <ItemList
          items={s.items}
          onChange={(items) => set({ items })}
          blankItem={() => ({ label: "", url: "" })}
          addLabel="Add button"
          render={(it, p, i) => (
            <div className="flex gap-2">
              <input aria-label={`Button label ${i + 1}`} value={it.label} onChange={(e) => p({ label: e.target.value })} placeholder="Label" className={inputCls} />
              <input aria-label={`Button link ${i + 1}`} value={it.url} onChange={(e) => p({ url: e.target.value })} placeholder="/patient/book or https://..." className={inputCls} />
            </div>
          )}
        />
      );
  }
}

interface Props {
  isOpen: boolean;
  /** Existing page, or null to start a new one. */
  resourceId: string | null;
  /** Open in Edit mode (new pages always do). */
  startEditing?: boolean;
  /** Team editors only. Contacts get the viewer with no edit controls. */
  canEdit?: boolean;
  onClose: () => void;
  onNavigate?: (url: string) => void;
  /** Name shown in "Last edited by". */
  authorName?: string;
}

/**
 * One drawer for Mantra Pages, built like the feature detail drawer. View mode is what team members and contacts read;
 * Edit mode edits the same layout in place. Pages have no URL: they only open from Resources.
 */
export default function MantraPageDrawer({ isOpen, resourceId, startEditing = false, canEdit = false, onClose, onNavigate, authorName = "Platform Administrator" }: Props) {
  const { resources, addResource, updateResource, deleteResource } = useResources();
  const existing = useMemo(() => resources.find((r) => r.id === resourceId) || null, [resources, resourceId]);

  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [newCat, setNewCat] = useState<string | null>(null);
  const [audience, setAudience] = useState<ResourceAudience>({ mode: "clients" });
  const [cover, setCover] = useState("");
  const [cta, setCta] = useState<{ label: string; url: string }>({ label: "", url: "" });
  const [sections, setSections] = useState<PageSection[]>([]);
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [lastEdited, setLastEdited] = useState<{ by: string; at: string } | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [picked, setPicked] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [dragEnabled, setDragEnabled] = useState<string | null>(null);
  const dirty = useRef(false);

  const categories = useMemo(() => Array.from(new Set(["General", ...resources.map((r) => r.category).filter(Boolean) as string[], category])), [resources, category]);

  // (Re)load whenever the drawer opens: nothing leaks from a previous page.
  useEffect(() => {
    if (!isOpen) return;
    dirty.current = false;
    setSaved("idle");
    setPreview(false);
    setAddOpen(false);
    setConfirmDelete(null);
    setConfirmClose(false);
    setCollapsed({});
    setNewCat(null);
    if (existing) {
      const pg = existing.page;
      setId(existing.id);
      setTitle(existing.title);
      setDescription(existing.description || "");
      setCategory(existing.category || "General");
      setAudience(existing.audience || { mode: "clients" });
      setCover(pg?.coverImage || "");
      setCta(pg?.primaryCta || { label: "", url: "" });
      setSections(pg?.sections || []);
      setStatus((existing.status as any) || "draft");
      setLastEdited(pg?.lastEditedAt ? { by: pg.lastEditedBy || "", at: pg.lastEditedAt } : null);
      setEditing(canEdit && startEditing);
      setPicked(true);
    } else {
      setId(null);
      setTitle("");
      setDescription("");
      setCategory("General");
      setAudience({ mode: "clients" });
      setCover("");
      setCta({ label: "", url: "" });
      setSections([]);
      setStatus("draft");
      setLastEdited(null);
      setEditing(canEdit);
      setPicked(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, resourceId]);

  const buildPage = (): MantraPage => ({
    version: 2,
    coverImage: cover || undefined,
    primaryCta: cta.label.trim() && cta.url.trim() ? { label: cta.label.trim(), url: cta.url.trim() } : undefined,
    lastEditedBy: authorName,
    lastEditedAt: new Date().toISOString(),
    sections,
  });

  const persist = (nextStatus: "draft" | "published" = status) => {
    const page = buildPage();
    const payload: any = {
      title: title.trim() || "Untitled page",
      description: description.trim(),
      type: "page",
      source: "url",
      url: "",
      category: category.trim() || "General",
      scopeLevel: "admin",
      audience,
      page,
      status: nextStatus,
      createdBy: existing?.createdBy || authorName,
    };
    if (id) updateResource(id, payload);
    else setId((addResource(payload) as any).id);
    setLastEdited({ by: authorName, at: page.lastEditedAt! });
  };

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    dirty.current = true;
    setter(v);
    setSaved("saving");
  };

  // Autosave (debounced). Nothing is written until the author changes something.
  useEffect(() => {
    if (!isOpen || !editing || !dirty.current) return;
    const t = setTimeout(() => {
      persist();
      dirty.current = false;
      setSaved("saved");
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, category, audience, cover, cta, sections, isOpen, editing]);

  const requestClose = () => {
    if (editing && dirty.current) {
      if (!title.trim()) return setConfirmClose(true);
      persist();
      dirty.current = false;
    }
    onClose();
  };

  const publish = () => {
    if (!title.trim()) return toast.error("Add a title before publishing");
    if (sections.length === 0) return toast.error("Add some content before publishing");
    persist("published");
    dirty.current = false;
    setStatus("published");
    setSaved("saved");
    toast.success(status === "published" ? "Page updated" : "Page published");
  };
  const unpublish = () => {
    persist("draft");
    dirty.current = false;
    setStatus("draft");
    toast.success("Page moved back to draft");
  };

  const setSection = (sid: string, next: PageSection) => touch(setSections)(sections.map((x) => (x.id === sid ? next : x)));
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= sections.length) return;
    const next = [...sections];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    touch(setSections)(next);
  };
  const duplicate = (sid: string) => {
    const i = sections.findIndex((x) => x.id === sid);
    const copy = { ...JSON.parse(JSON.stringify(sections[i])), id: uid() };
    const next = [...sections];
    next.splice(i + 1, 0, copy);
    touch(setSections)(next);
  };

  const pickTemplate = (tid: string) => {
    const t = PAGE_TEMPLATES.find((x) => x.id === tid)!.build();
    dirty.current = true;
    setTitle(t.title);
    setDescription(t.description);
    setSections(t.sections);
    setPicked(true);
    setSaved("saving");
  };

  const viewTitle = editing ? title : existing?.title || title;
  const viewDesc = editing ? description : existing?.description || description;
  const livePage: MantraPage = { version: 2, coverImage: cover || undefined, primaryCta: cta.label && cta.url ? cta : undefined, sections };
  const page: MantraPage = existing?.page && !editing ? existing.page : livePage;
  const badges = [existing?.category || category].filter(Boolean) as string[];
  const isDraft = status === "draft";
  const coverSrc = editing ? cover : page.coverImage;

  const customHeader = (
    <div className="shrink-0 bg-surface border-b border-line">
      {coverSrc && <img src={coverSrc} alt="" className="w-full h-28 object-cover" />}
      <div className="px-6 py-4 pr-14 flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true"><BookOpen className="w-5 h-5" /></div>
        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
          {editing && !preview ? (
            <>
              <input aria-label="Page title" value={title} onChange={(e) => touch(setTitle)(e.target.value)} placeholder="Page title" className="m-0 w-full bg-transparent border-0 border-b border-dashed border-line-strong text-lg font-semibold text-fg-soft-alt outline-none focus:border-brand" style={{ fontFamily: "Outfit, sans-serif" }} />
              <input aria-label="Short description" value={description} onChange={(e) => touch(setDescription)(e.target.value)} placeholder="Short description" className="w-full bg-transparent border-0 border-b border-dashed border-line-strong text-xs text-fg-tertiary-alt2 outline-none focus:border-brand" />
            </>
          ) : (
            <>
              <h2 className="m-0 text-lg font-semibold text-fg-soft-alt truncate" style={{ fontFamily: "Outfit, sans-serif" }}>{viewTitle || "Untitled page"}</h2>
              {viewDesc && <p className="m-0 text-xs text-fg-tertiary-alt2 leading-[1.45]">{viewDesc}</p>}
            </>
          )}
          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            {badges.map((b) => <span key={b} className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-50 text-primary-fg-700-alt">{b}</span>)}
            {editing && <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isDraft ? "bg-surface-muted text-fg-muted-alt2" : "bg-success-50 text-success-fg-700-alt"}`}>{isDraft ? "Draft" : "Published"}</span>}
            {editing && lastEdited && <span className="text-[11px] text-fg-muted-alt2">Last edited by {lastEdited.by || "unknown"}, {fmtDateTime(lastEdited.at)}</span>}
          </div>
        </div>
      </div>
    </div>
  );

  const footer = editing ? (
    <div className="w-full flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <div className="inline-flex rounded-lg border border-line overflow-hidden" role="group" aria-label="Editor mode">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={`px-3 h-9 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${!preview ? "bg-primary-50 text-brand-fg" : "bg-surface text-fg-secondary"}`}><Pencil className="w-3.5 h-3.5" />Edit</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={`px-3 h-9 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${preview ? "bg-primary-50 text-brand-fg" : "bg-surface text-fg-secondary"}`}><Eye className="w-3.5 h-3.5" />Preview</button>
        </div>
        <span className="text-[11px] text-fg-muted-alt2" aria-live="polite">{saved === "saving" ? "Saving..." : saved === "saved" ? "Draft saved" : ""}</span>
      </div>
      <div className="flex items-center gap-2">
        {id && existing && <button type="button" onClick={() => { deleteResource(id); toast.success("Page deleted"); onClose(); }} className="px-3 h-9 text-xs font-semibold text-danger-fg-700 hover:bg-danger-50 rounded-lg cursor-pointer">Delete</button>}
        {status === "published" && <button type="button" onClick={unpublish} className="px-3 h-9 text-xs font-semibold text-fg-tertiary hover:bg-surface-muted rounded-lg cursor-pointer">Unpublish</button>}
        <button type="button" onClick={requestClose} className="h-9 px-4 rounded-xl border border-line-strong bg-surface text-fg-soft-alt text-xs font-semibold cursor-pointer hover:bg-surface-subtle">Close</button>
        <button type="button" onClick={publish} className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer">{status === "published" ? "Update" : "Publish"}</button>
      </div>
    </div>
  ) : (
    <div className="w-full flex items-center justify-between gap-2">
      <div>
        {page.primaryCta && (
          <button
            type="button"
            onClick={() => (page.primaryCta!.url.startsWith("/") ? (onClose(), onNavigate?.(page.primaryCta!.url)) : window.open(page.primaryCta!.url, "_blank", "noopener,noreferrer"))}
            className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer"
          >
            {page.primaryCta.label}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        {canEdit && existing && <button type="button" onClick={() => setEditing(true)} className="h-9 px-4 rounded-xl border border-line-strong bg-surface text-fg-soft-alt text-xs font-semibold cursor-pointer hover:bg-surface-subtle inline-flex items-center gap-1.5"><Pencil className="w-3.5 h-3.5" />Edit page</button>}
        <button type="button" onClick={onClose} className="h-9 px-5 rounded-xl border border-line-strong bg-surface text-fg-soft-alt text-xs font-semibold cursor-pointer hover:bg-surface-subtle">Close</button>
      </div>
    </div>
  );

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={requestClose}
      title={viewTitle || "Mantra Page"}
      width="max-w-[640px]"
      zIndex={10050}
      customHeader={customHeader}
      bodyClassName="p-5 space-y-5 bg-surface-subtle/50"
      footer={footer}
    >
      {confirmClose && (
        <div role="alertdialog" aria-label="Unsaved page" className="rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-fg-900 space-y-2">
          <p className="m-0">This page has no title yet. Save it as a draft called "Untitled page", or discard your changes?</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => { persist(); dirty.current = false; onClose(); }} className="h-8 px-3 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer">Save draft</button>
            <button type="button" onClick={() => { dirty.current = false; onClose(); }} className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer">Discard</button>
            <button type="button" onClick={() => setConfirmClose(false)} className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer">Keep editing</button>
          </div>
        </div>
      )}

      {!editing || preview ? (
        <PageSectionsView page={page} onNavigate={(u) => { onClose(); onNavigate?.(u); }} />
      ) : !picked ? (
        <SectionCard title="Start from a template">
          <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PAGE_TEMPLATES.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => pickTemplate(t.id)} className="w-full h-full text-left rounded-xl border border-line hover:border-brand hover:bg-primary-50/40 p-3.5 cursor-pointer space-y-0.5">
                  <span className="block text-xs font-semibold text-fg-soft-alt">{t.name}</span>
                  <span className="block text-[11px] text-fg-muted-alt2">{t.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : (
        <>
          <SectionCard title="Page details">
            <div className="space-y-3">
              <div>
                <span className="block text-xs font-semibold text-fg-soft-alt mb-1.5">Cover image (optional)</span>
                <UploadField accept="image/*" maxMB={2} value={cover} onChange={(u) => touch(setCover)(u)} label="Upload cover" />
              </div>
              <div>
                <span className="block text-xs font-semibold text-fg-soft-alt mb-1.5">Category</span>
                <PremiumSelect ariaLabel="Category" searchable value={category} onChange={(v) => touch(setCategory)(v)} options={categories.map((c) => ({ value: c, label: c }))} />
                {newCat === null ? (
                  <button type="button" onClick={() => setNewCat("")} className="mt-1.5 text-xs font-semibold text-primary-fg-600 cursor-pointer">+ Create category</button>
                ) : (
                  <form className="mt-1.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newCat.trim()) { touch(setCategory)(newCat.trim()); setNewCat(null); } }}>
                    <input autoFocus aria-label="New category" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Category name" className={inputCls} />
                    <button type="submit" className={ghostBtn}>Add</button>
                  </form>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input aria-label="Footer button label" value={cta.label} onChange={(e) => touch(setCta)({ ...cta, label: e.target.value })} placeholder="Footer button label (optional)" className={inputCls} />
                <input aria-label="Footer button link" value={cta.url} onChange={(e) => touch(setCta)({ ...cta, url: e.target.value })} placeholder="/patient/book or https://..." className={inputCls} />
              </div>
            </div>
          </SectionCard>

          <AudiencePicker value={audience} onChange={touch(setAudience)} />

          {sections.map((s, i) => (
            <div
              key={s.id}
              draggable={dragEnabled === s.id}
              onDragStart={(e) => { setDragIdx(i); e.dataTransfer.effectAllowed = "move"; }}
              onDragOver={(e) => { e.preventDefault(); if (dragIdx !== null) setOverIdx(i); }}
              onDrop={(e) => { e.preventDefault(); if (dragIdx !== null) move(dragIdx, i); setDragIdx(null); setOverIdx(null); setDragEnabled(null); }}
              onDragEnd={() => { setDragIdx(null); setOverIdx(null); setDragEnabled(null); }}
              className={`bg-surface rounded-2xl border shadow-xs transition-all ${dragIdx === i ? "opacity-30 border-2 border-dashed border-primary-500" : overIdx === i && dragIdx !== null ? "border-primary-500 ring-2 ring-primary-500/20" : "border-line"}`}
            >
              <div className="px-4 py-3 border-b border-line-subtle flex items-center gap-2">
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={`Drag to reorder ${META[s.type].label}. Use arrow up or down to move.`}
                  title="Drag to reorder"
                  onMouseDown={() => setDragEnabled(s.id)}
                  onMouseUp={() => setDragEnabled(null)}
                  onKeyDown={(e) => { if (e.key === "ArrowUp") { e.preventDefault(); move(i, i - 1); } if (e.key === "ArrowDown") { e.preventDefault(); move(i, i + 1); } }}
                  className="cursor-grab active:cursor-grabbing text-fg-faint hover:text-fg-tertiary p-1 -ml-1 rounded"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <span className="text-fg-muted shrink-0" aria-hidden="true">{META[s.type].icon}</span>
                <input aria-label="Section title" value={s.title || ""} onChange={(e) => setSection(s.id, { ...s, title: e.target.value } as PageSection)} placeholder={META[s.type].label} className="flex-1 min-w-0 bg-transparent border-0 text-xs font-bold uppercase tracking-wider text-fg-soft-alt outline-none focus:underline" style={{ fontFamily: "Outfit, sans-serif" }} />
                <button type="button" aria-label={collapsed[s.id] ? "Expand section" : "Collapse section"} onClick={() => setCollapsed((c) => ({ ...c, [s.id]: !c[s.id] }))} className="p-1 text-fg-subtle hover:text-primary-fg-600 cursor-pointer"><ChevronDown className={`w-3.5 h-3.5 transition-transform ${collapsed[s.id] ? "-rotate-90" : ""}`} /></button>
                <button type="button" aria-label="Duplicate section" onClick={() => duplicate(s.id)} className="p-1 text-fg-subtle hover:text-primary-fg-600 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label="Delete section" onClick={() => setConfirmDelete(s.id)} className="p-1 text-fg-faint hover:text-accent-rose-fg-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
              {confirmDelete === s.id && (
                <div role="alertdialog" aria-label="Confirm delete section" className="mx-4 mt-3 rounded-lg border border-danger-200 bg-danger-50 p-3 flex items-center justify-between gap-2 text-xs text-danger-fg-700">
                  <span>Delete this section?</span>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => { touch(setSections)(sections.filter((x) => x.id !== s.id)); setConfirmDelete(null); }} className="h-7 px-3 rounded-lg bg-danger-600 text-fg-on-emphasis font-semibold cursor-pointer">Delete</button>
                    <button type="button" onClick={() => setConfirmDelete(null)} className="h-7 px-3 rounded-lg border border-line bg-surface font-semibold cursor-pointer">Cancel</button>
                  </span>
                </div>
              )}
              {!collapsed[s.id] && <div className="p-4"><SectionEditor s={s} onChange={(n) => setSection(s.id, n)} /></div>}
            </div>
          ))}

          <div>
            <button type="button" aria-expanded={addOpen} onClick={() => setAddOpen((o) => !o)} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-primary-50 text-brand-fg hover:bg-primary-100 text-xs font-semibold cursor-pointer"><Plus className="w-3.5 h-3.5" />Add section</button>
            {addOpen && (
              <ul role="menu" className="m-0 mt-2 p-2 list-none bg-surface border border-line rounded-2xl shadow-lg grid grid-cols-1 sm:grid-cols-2 gap-1">
                {SECTION_META.map((m) => (
                  <li key={m.type}>
                    <button role="menuitem" type="button" onClick={() => { touch(setSections)([...sections, blank(m.type)]); setAddOpen(false); }} className="w-full text-left flex items-start gap-2.5 rounded-xl px-3 py-2 hover:bg-surface-subtle cursor-pointer">
                      <span className="text-brand-fg mt-0.5">{m.icon}</span>
                      <span><span className="block text-xs font-semibold text-fg-soft-alt">{m.label}</span><span className="block text-[11px] text-fg-muted-alt2">{m.hint}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </DrawerShell>
  );
}
