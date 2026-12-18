import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Download, ExternalLink, Info } from "lucide-react";
import type { MantraPage, PageSection } from "../../../lib/resourcesStore";
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";

/** Safe inline formatting: **bold**, _italic_, [text](url). No raw HTML is ever injected. */
function Inline({ text }: { text: string }) {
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

function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-fg-secondary">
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

const TONE = {
  info: { box: "bg-primary-50 border-primary-200 text-primary-fg-800", icon: <Info className="w-4 h-4" aria-hidden="true" /> },
  success: { box: "bg-success-50 border-success-200 text-success-fg-800", icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> },
  warning: { box: "bg-warning-50 border-warning-200 text-warning-fg-900", icon: <AlertTriangle className="w-4 h-4" aria-hidden="true" /> },
} as const;

function Faq({ items }: { items: Array<{ q: string; a: string }> }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="rounded-xl border border-line divide-y divide-line bg-surface">
      {items.map((it, i) => (
        <div key={i}>
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-fg cursor-pointer">
            {it.q}
            <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {open === i && <div className="px-4 pb-3"><RichText text={it.a} /></div>}
        </div>
      ))}
    </div>
  );
}

function Section({ s, onNavigate }: { s: PageSection; onNavigate?: (url: string) => void }) {
  switch (s.type) {
    case "heading": {
      const cls = s.level === 1 ? "text-2xl" : s.level === 2 ? "text-xl" : "text-base";
      const Tag = (`h${s.level}` as unknown) as React.ElementType;
      return <Tag className={`m-0 font-bold text-fg ${cls}`} style={{ fontFamily: "Outfit, sans-serif" }}>{s.text}</Tag>;
    }
    case "richtext":
      return <RichText text={s.text} />;
    case "image":
      return s.url ? (
        <figure className="m-0">
          <img src={s.url} alt={s.alt || ""} className="w-full rounded-xl border border-line" />
          {s.caption && <figcaption className="mt-1.5 text-xs text-fg-muted">{s.caption}</figcaption>}
        </figure>
      ) : null;
    case "video": {
      const embed = getEmbedVideoUrl(s.url);
      return s.url ? (
        <figure className="m-0">
          {embed ? <div className="aspect-video rounded-xl overflow-hidden border border-line"><iframe src={embed} title={s.caption || "Video"} className="w-full h-full" allowFullScreen /></div> : <video src={s.url} controls className="w-full rounded-xl border border-line" />}
          {s.caption && <figcaption className="mt-1.5 text-xs text-fg-muted">{s.caption}</figcaption>}
        </figure>
      ) : null;
    }
    case "checklist":
      return (
        <div className="rounded-xl border border-line bg-surface p-4">
          {s.title && <p className="m-0 mb-2 text-sm font-bold text-fg">{s.title}</p>}
          <ul className="m-0 p-0 list-none space-y-1.5">
            {s.items.filter(Boolean).map((it, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-fg-secondary"><CheckCircle2 className="w-4 h-4 mt-0.5 text-success-fg-600 shrink-0" aria-hidden="true" />{it}</li>
            ))}
          </ul>
        </div>
      );
    case "callout": {
      const t = TONE[s.tone] || TONE.info;
      return (
        <div className={`rounded-xl border p-4 flex gap-3 ${t.box}`} role="note">
          <span className="mt-0.5 shrink-0">{t.icon}</span>
          <div className="space-y-1">{s.title && <p className="m-0 text-sm font-bold">{s.title}</p>}<div className="text-sm"><Inline text={s.text} /></div></div>
        </div>
      );
    }
    case "cta":
      return (
        <div className="rounded-xl border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 text-sm text-fg-secondary">{s.description}</p>
          <a
            href={s.url || "#"}
            onClick={(e) => {
              if (onNavigate && s.url?.startsWith("/")) {
                e.preventDefault();
                onNavigate(s.url);
              }
            }}
            target={s.url?.startsWith("/") ? undefined : "_blank"}
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis text-sm font-bold no-underline"
          >
            {s.label || "Open"} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      );
    case "faq":
      return <Faq items={s.items.filter((i) => i.q)} />;
    case "file":
      return s.url ? (
        <a href={s.url} download target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 no-underline hover:bg-surface-subtle">
          <Download className="w-4 h-4 text-fg-muted" aria-hidden="true" />
          <span className="flex-1 text-sm font-semibold text-fg">{s.name || s.url}</span>
          {s.size && <span className="text-xs text-fg-muted">{s.size}</span>}
        </a>
      ) : null;
    case "divider":
      return <hr className="border-0 border-t border-line my-1" />;
    default:
      return null;
  }
}

/** The one renderer for Mantra Pages: builder preview, admin reader and the client portal reader all use it. */
export default function PageRenderer({ page, onNavigate }: { page?: MantraPage; onNavigate?: (url: string) => void }) {
  if (!page || page.sections.length === 0) {
    return <p className="m-0 text-sm text-fg-muted text-center py-10">This page has no content yet.</p>;
  }
  return (
    <article className="space-y-5" data-testid="page-renderer">
      {page.sections.map((s) => <Section key={s.id} s={s} onNavigate={onNavigate} />)}
    </article>
  );
}
