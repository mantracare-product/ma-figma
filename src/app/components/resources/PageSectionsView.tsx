import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Download, ExternalLink, Info, X } from "lucide-react";
import type { MantraPage, PageSection } from "../../../lib/resourcesStore";
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";

/** Safe inline formatting: **bold**, _italic_, [text](url). No raw HTML is ever injected. */
export function Inline({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|_[^_]+_|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={i++}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("_")) out.push(<em key={i++}>{t.slice(1, -1)}</em>);
    else {
      const [, label, href] = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!;
      const safe = /^(https?:\/\/|\/|mailto:)/i.test(href) ? href : "#";
      out.push(<a key={i++} href={safe} target="_blank" rel="noreferrer" className="text-brand-fg underline">{label}</a>);
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function Rich({ text }: { text: string }) {
  const blocks = (text || "").split(/\n{2,}/).filter(Boolean);
  return (
    <div className="space-y-2.5 text-xs text-fg-muted-alt2 leading-relaxed">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*] /.test(l))) {
          return <ul key={i} className="m-0 pl-5 list-disc space-y-1">{lines.map((l, j) => <li key={j}><Inline text={l.replace(/^\s*[-*] /, "")} /></li>)}</ul>;
        }
        return <p key={i} className="m-0">{lines.map((l, j) => <React.Fragment key={j}>{j > 0 && <br />}<Inline text={l} /></React.Fragment>)}</p>;
      })}
    </div>
  );
}

/** Same card shell as the feature detail drawer: rounded card, uppercase section title. */
export function SectionCard({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-surface rounded-2xl border border-line p-5 shadow-xs space-y-4 ${className}`}>
      {title && (
        <h3 style={{ fontFamily: "Outfit, sans-serif" }} className="m-0 text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={alt || "Image"} className="fixed inset-0 z-[40000] bg-scrim/80 flex items-center justify-center p-6" onClick={onClose}>
      <button type="button" onClick={onClose} aria-label="Close image" className="absolute top-4 right-4 w-9 h-9 rounded-full bg-surface flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
      <img src={src} alt={alt} className="max-w-full max-h-full rounded-xl" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

function ZoomImage({ img, onZoom, className = "" }: { img: { url: string; alt: string; caption?: string }; onZoom: (i: { url: string; alt: string }) => void; className?: string }) {
  if (!img.url) return null;
  return (
    <figure className={`m-0 ${className}`}>
      <button type="button" onClick={() => onZoom(img)} aria-label={`Enlarge image: ${img.alt || "image"}`} className="block w-full p-0 border-0 bg-transparent cursor-zoom-in">
        <img src={img.url} alt={img.alt || ""} loading="lazy" className="w-full h-auto rounded-xl border border-line object-cover" />
      </button>
      {img.caption && <figcaption className="mt-1.5 text-[11px] text-fg-muted-alt2">{img.caption}</figcaption>}
    </figure>
  );
}

const TONE = {
  info: { box: "bg-primary-50 border-primary-200 text-primary-fg-800", icon: <Info className="w-4 h-4" aria-hidden="true" /> },
  success: { box: "bg-success-50 border-success-200 text-success-fg-800", icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> },
  warning: { box: "bg-warning-50 border-warning-200 text-warning-fg-900", icon: <AlertTriangle className="w-4 h-4" aria-hidden="true" /> },
} as const;

function Faq({ items }: { items: Array<{ q: string; a: string }> }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="m-0 p-0 list-none space-y-2.5">
      {items.filter((i) => i.q).map((it, i) => (
        <li key={i} className="rounded-xl border border-line bg-surface overflow-hidden">
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-medium text-fg-soft-alt cursor-pointer">
            {it.q}
            <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {open === i && <div className="px-3.5 pb-3"><Rich text={it.a} /></div>}
        </li>
      ))}
    </ul>
  );
}

/** Body of one section, exactly as the viewer shows it (the editor's Preview uses the same function). */
export function SectionBody({ s, onZoom, onNavigate }: { s: PageSection; onZoom: (i: { url: string; alt: string }) => void; onNavigate?: (url: string) => void }) {
  switch (s.type) {
    case "intro":
      return (
        <div className="space-y-1.5">
          {s.heading && <p className="m-0 text-sm font-semibold text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{s.heading}</p>}
          {s.text && <Rich text={s.text} />}
        </div>
      );
    case "features":
      return (
        <ul className="space-y-2.5 m-0 p-0 list-none">
          {s.items.filter((i) => i.title).map((it, i) => (
            <li key={i} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-fg-soft-alt">
              <CheckCircle2 className="w-4 h-4 text-success-fg-700-alt shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-medium leading-snug">{it.title}</div>
                {it.description && <div className="text-[11px] text-fg-muted-alt2 leading-relaxed">{it.description}</div>}
              </div>
            </li>
          ))}
        </ul>
      );
    case "richtext":
      return <Rich text={s.text} />;
    case "image":
      return <ZoomImage img={s.image} onZoom={onZoom} />;
    case "gallery":
      return (
        <div className="grid grid-cols-2 gap-2.5">
          {s.images.filter((i) => i.url).map((img, i) => <ZoomImage key={i} img={img} onZoom={onZoom} />)}
        </div>
      );
    case "video": {
      if (!s.url) return null;
      const embed = getEmbedVideoUrl(s.url);
      return (
        <figure className="m-0">
          <div className="rounded-xl border border-line bg-surface-subtle overflow-hidden">
            {embed ? (
              <div className="aspect-video w-full bg-emphasis">
                <iframe src={embed} title={s.caption || "Video"} className="w-full h-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
              </div>
            ) : (
              <video src={s.url} controls className="w-full max-h-72 bg-emphasis" />
            )}
          </div>
          {s.caption && <figcaption className="mt-1.5 text-[11px] text-fg-muted-alt2">{s.caption}</figcaption>}
        </figure>
      );
    }
    case "steps":
      return (
        <ol className="m-0 p-0 list-none space-y-2.5">
          {s.items.filter((i) => i.title).map((it, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-primary-50 text-brand-fg text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">{i + 1}</span>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-semibold text-fg-soft-alt">{it.title}</div>
                {it.description && <div className="text-[11px] text-fg-muted-alt2 leading-relaxed">{it.description}</div>}
              </div>
            </li>
          ))}
        </ol>
      );
    case "callout": {
      const t = TONE[s.tone] || TONE.info;
      return (
        <div className={`rounded-xl border p-3.5 flex gap-3 ${t.box}`} role="note">
          <span className="mt-0.5 shrink-0">{t.icon}</span>
          <div className="space-y-0.5 text-xs">
            {s.heading && <p className="m-0 font-bold">{s.heading}</p>}
            <div className="leading-relaxed"><Inline text={s.text} /></div>
          </div>
        </div>
      );
    }
    case "faq":
      return <Faq items={s.items} />;
    case "file":
      return s.url ? (
        <a href={s.url} download={s.name || undefined} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs font-medium text-fg-soft-alt hover:bg-surface-muted/80 no-underline">
          <span className="flex items-center gap-2 truncate"><Download className="w-3.5 h-3.5 text-brand-fg shrink-0" aria-hidden="true" /><span className="truncate">{s.name || "Download"}</span></span>
          <span className="text-[11px] text-fg-muted-alt2 shrink-0">{s.size}</span>
        </a>
      ) : null;
    case "buttons":
      return (
        <div className="flex flex-wrap gap-2">
          {s.items.filter((b) => b.label).map((b, i) => {
            const internal = b.url?.startsWith("/");
            return (
              <a
                key={i}
                href={b.url || "#"}
                target={internal ? undefined : "_blank"}
                rel="noreferrer"
                onClick={(e) => {
                  if (internal && onNavigate) {
                    e.preventDefault();
                    onNavigate(b.url);
                  }
                }}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-line-strong bg-surface hover:bg-surface-subtle text-fg-soft-alt text-xs font-semibold no-underline"
              >
                {b.label} {!internal && <ExternalLink className="w-3 h-3" aria-hidden="true" />}
              </a>
            );
          })}
        </div>
      );
    default:
      return null;
  }
}

/** Read-only page body: the cards, in order. */
export default function PageSectionsView({ page, onNavigate }: { page?: MantraPage; onNavigate?: (url: string) => void }) {
  const [zoom, setZoom] = useState<{ url: string; alt: string } | null>(null);
  if (!page || page.sections.length === 0) {
    return <div className="bg-surface rounded-2xl border border-line p-6 text-center text-xs text-fg-muted-alt2">This page has no content yet.</div>;
  }
  return (
    <div className="space-y-5" data-testid="page-sections">
      {page.sections.map((s) => (
        <SectionCard key={s.id} title={s.title}>
          <SectionBody s={s} onZoom={setZoom} onNavigate={onNavigate} />
        </SectionCard>
      ))}
      {zoom && <Lightbox src={zoom.url} alt={zoom.alt} onClose={() => setZoom(null)} />}
    </div>
  );
}
