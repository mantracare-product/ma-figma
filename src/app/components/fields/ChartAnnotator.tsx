/**
 * ChartAnnotator
 * Field type "chart": upload an image (or start from a blank canvas) and mark it up —
 * freehand, lines, arrows, shapes and text. Built for EHR diagrams (body charts, dental
 * charts, eye diagrams, ECG strips...). The value keeps the vector shapes so it stays
 * editable, plus a flattened PNG for display/export.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight, ChevronDown, Circle, Download, Eraser, ImagePlus, Minus, Pencil, Plus, Redo2, RotateCcw, Square,
  Trash2, Type, Undo2, X, PenTool,
} from "lucide-react";

const PENCIL_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='%231e293b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z'/%3E%3Cpath d='m15 5 4 4'/%3E%3C/svg%3E") 2 18, crosshair`;

export type ChartTool = "pen" | "line" | "arrow" | "rect" | "ellipse" | "text" | "eraser";

export interface ChartShape {
  id: string;
  tool: Exclude<ChartTool, "eraser">;
  color: string;
  width: number;
  /** pen: all points; line/arrow/rect/ellipse: [start, end]; text: [anchor] */
  points: { x: number; y: number }[];
  text?: string;
}

export interface ChartValue {
  /** Flattened PNG (background + markings) — what is shown read-only */
  image: string;
  /** Uploaded background image (data URL); absent = blank canvas */
  base?: string;
  shapes: ChartShape[];
  width: number;
  height: number;
}

const DEFAULT_W = 1000;
const DEFAULT_H = 640;
const MAX_W = 1400;
const COLORS = ["#dc2626", "#2563eb", "#16a34a", "#111827", "#f59e0b", "#9333ea"];

const TOOLS: { id: ChartTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "pen", label: "Pen", icon: Pencil },
  { id: "line", label: "Line", icon: Minus },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "text", label: "Text", icon: Type },
  { id: "eraser", label: "Erase mark", icon: Eraser },
];

export function isChartValue(v: unknown): v is ChartValue {
  return !!v && typeof v === "object" && typeof (v as ChartValue).image === "string" && Array.isArray((v as ChartValue).shapes);
}

function drawShape(ctx: CanvasRenderingContext2D, s: ChartShape) {
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const [a, b] = s.points;
  if (s.tool === "pen") {
    ctx.beginPath();
    s.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    if (s.points.length === 1) ctx.lineTo(s.points[0].x + 0.01, s.points[0].y);
    ctx.stroke();
  } else if (s.tool === "line" && b) {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  } else if (s.tool === "arrow" && b) {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const head = 10 + s.width * 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - head * Math.cos(ang - Math.PI / 6), b.y - head * Math.sin(ang - Math.PI / 6));
    ctx.lineTo(b.x - head * Math.cos(ang + Math.PI / 6), b.y - head * Math.sin(ang + Math.PI / 6));
    ctx.closePath(); ctx.fill();
  } else if (s.tool === "rect" && b) {
    ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  } else if (s.tool === "ellipse" && b) {
    ctx.beginPath();
    ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (s.tool === "text" && s.text) {
    ctx.font = `600 ${14 + s.width * 3}px sans-serif`;
    ctx.textBaseline = "top";
    ctx.fillText(s.text, a.x, a.y);
  }
  ctx.restore();
}

/** Rough hit test used by the eraser (distance to the shape's geometry). */
function hitShape(s: ChartShape, p: { x: number; y: number }, tol: number): boolean {
  const dSeg = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
    return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
  };
  const [a, b] = s.points;
  if (s.tool === "pen") return s.points.some((q, i) => (i === 0 ? Math.hypot(p.x - q.x, p.y - q.y) : dSeg(s.points[i - 1], q)) <= tol);
  if (s.tool === "line" || s.tool === "arrow") return !!b && dSeg(a, b) <= tol;
  if (s.tool === "text") return p.x >= a.x - tol && p.x <= a.x + (s.text?.length || 1) * (8 + s.width * 2) + tol && Math.abs(p.y - a.y) <= 20 + s.width * 3 + tol;
  if (!b) return false;
  const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
  return p.x >= x1 - tol && p.x <= x2 + tol && p.y >= y1 - tol && p.y <= y2 + tol;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function paint(canvas: HTMLCanvasElement, bg: HTMLImageElement | null, shapes: ChartShape[], draft?: ChartShape | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (bg) ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
  shapes.forEach((s) => drawShape(ctx, s));
  if (draft) drawShape(ctx, draft);
}

/* ------------------------------------------------------------------ editor */

function ChartEditorModal({
  label, initial, onSave, onClose,
}: {
  label: string;
  initial?: ChartValue;
  onSave: (v: ChartValue) => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState({ w: initial?.width || DEFAULT_W, h: initial?.height || DEFAULT_H });
  const [base, setBase] = useState<string | undefined>(initial?.base);
  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);
  // One state object for shapes + redo stack so undo/redo are plain, side-effect-free updates
  const [hist, setHist] = useState<{ shapes: ChartShape[]; redo: ChartShape[] }>({ shapes: initial?.shapes || [], redo: [] });
  const { shapes, redo } = hist;
  const textInputRef = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<ChartTool>("pen");
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(3);
  const [draft, setDraft] = useState<ChartShape | null>(null);
  const [textAt, setTextAt] = useState<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const [textVal, setTextVal] = useState("");
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const colorMenuRef = useRef<HTMLDivElement>(null);
  const sizeMenuRef = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const draggingTextRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  // The shape being drawn lives in a ref too: pointer events can outrun React renders
  const draftRef = useRef<ChartShape | null>(null);
  const setDraftBoth = (d: ChartShape | null) => { draftRef.current = d; setDraft(d); };

  useEffect(() => {
    if (!base) { setBgImg(null); return; }
    let live = true;
    loadImage(base).then((img) => live && setBgImg(img)).catch(() => live && setBgImg(null));
    return () => { live = false; };
  }, [base]);

  useEffect(() => {
    if (canvasRef.current) paint(canvasRef.current, bgImg, shapes, draft);
  }, [bgImg, shapes, draft, size]);

  const pointer = (e: React.PointerEvent) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height, cx: e.clientX - r.left, cy: e.clientY - r.top };
  };

  const commit = useCallback((s: ChartShape) => setHist((h) => ({ shapes: [...h.shapes, s], redo: [] })), []);
  const removeShape = (id: string) => setHist((h) => ({ shapes: h.shapes.filter((x) => x.id !== id), redo: [] }));

  // Focus the text box after the click that placed it has finished (focus would otherwise bounce back to the page)
  useEffect(() => {
    if (!textAt) return;
    const t = window.setTimeout(() => textInputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [textAt]);

  useEffect(() => {
    if (!colorMenuOpen && !sizeMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (colorMenuOpen && colorMenuRef.current && !colorMenuRef.current.contains(e.target as Node)) {
        setColorMenuOpen(false);
      }
      if (sizeMenuOpen && sizeMenuRef.current && !sizeMenuRef.current.contains(e.target as Node)) {
        setSizeMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [colorMenuOpen, sizeMenuOpen]);

  const applyColor = (c: string) => {
    setColor(c);
    if (selectedTextId) {
      setHist((h) => ({ ...h, shapes: h.shapes.map((s) => (s.id === selectedTextId ? { ...s, color: c } : s)) }));
    }
  };

  const applySize = (nextW: number) => {
    setWidth(nextW);
    if (selectedTextId) {
      setHist((h) => ({ ...h, shapes: h.shapes.map((s) => (s.id === selectedTextId ? { ...s, width: nextW } : s)) }));
    }
  };

  const resetAll = () => {
    setHist({ shapes: [], redo: [] });
    setSelectedTextId(null);
    setZoom(1);
    setTextAt(null);
  };

  const commitText = () => {
    if (!textAt) return;
    const at = textAt;
    const txt = textVal.trim();
    setTextAt(null); // closes first so a blur caused by unmounting cannot commit twice
    if (txt) {
      const id = `sh_${Date.now()}`;
      commit({ id, tool: "text", color, width, points: [{ x: at.x, y: at.y }], text: txt });
      setSelectedTextId(id);
    }
  };

  const selectedText = useMemo(
    () => shapes.find((s) => s.id === selectedTextId && s.tool === "text") || null,
    [shapes, selectedTextId]
  );

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = pointer(e);
    if (tool === "text") {
      const hitText = [...shapes].reverse().find((s) => s.tool === "text" && hitShape(s, p, 8));
      if (hitText) {
        (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
        setSelectedTextId(hitText.id);
        setColor(hitText.color);
        setWidth(hitText.width);
        draggingTextRef.current = {
          id: hitText.id,
          offsetX: p.x - hitText.points[0].x,
          offsetY: p.y - hitText.points[0].y,
        };
        return;
      }
      setSelectedTextId(null);
      setTextAt(p);
      setTextVal("");
      return;
    }
    setSelectedTextId(null);
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    drawing.current = true;
    if (tool === "eraser") {
      const hit = [...shapes].reverse().find((s) => hitShape(s, p, 10));
      if (hit) removeShape(hit.id);
      return;
    }
    setDraftBoth({ id: `sh_${Date.now()}`, tool, color, width, points: [{ x: p.x, y: p.y }, ...(tool === "pen" ? [] : [{ x: p.x, y: p.y }])] });
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingTextRef.current) {
      const p = pointer(e);
      const { id, offsetX, offsetY } = draggingTextRef.current;
      setHist((h) => ({
        ...h,
        shapes: h.shapes.map((s) =>
          s.id === id ? { ...s, points: [{ x: p.x - offsetX, y: p.y - offsetY }] } : s
        ),
      }));
      return;
    }
    if (!drawing.current) return;
    const p = pointer(e);
    if (tool === "eraser") {
      const hit = [...shapes].reverse().find((s) => hitShape(s, p, 10));
      if (hit) removeShape(hit.id);
      return;
    }
    const d = draftRef.current;
    if (d) setDraftBoth({ ...d, points: d.tool === "pen" ? [...d.points, { x: p.x, y: p.y }] : [d.points[0], { x: p.x, y: p.y }] });
  };
  const onUp = () => {
    if (draggingTextRef.current) {
      draggingTextRef.current = null;
      return;
    }
    if (!drawing.current) return;
    drawing.current = false;
    const d = draftRef.current;
    if (d) { commit(d); setDraftBoth(null); }
  };

  const undo = () => setHist((h) => (h.shapes.length ? { shapes: h.shapes.slice(0, -1), redo: [...h.redo, h.shapes[h.shapes.length - 1]] } : h));
  const redoFn = () => setHist((h) => (h.redo.length ? { shapes: [...h.shapes, h.redo[h.redo.length - 1]], redo: h.redo.slice(0, -1) } : h));

  const onFile = async (file?: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    const dataUrl: string = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(file); });
    const img = await loadImage(dataUrl);
    const scale = Math.min(1, MAX_W / img.naturalWidth);
    setSize({ w: Math.round(img.naturalWidth * scale), h: Math.round(img.naturalHeight * scale) });
    setBase(dataUrl);
    setHist({ shapes: [], redo: [] });
  };

  const flatten = () => canvasRef.current!.toDataURL("image/png");

  const save = () => {
    if (canvasRef.current) paint(canvasRef.current, bgImg, shapes, null);
    onSave({ image: flatten(), base, shapes, width: size.w, height: size.h });
  };

  const download = () => {
    const a = document.createElement("a");
    a.href = flatten();
    a.download = `${label.replace(/\s+/g, "_") || "chart"}.png`;
    a.click();
  };

  return createPortal(
    <div className="fixed inset-0 z-[100070] flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div className="w-full max-w-5xl h-[85vh] flex flex-col bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-4 py-2.5 border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <PenTool className="w-4 h-4 text-primary-fg-600 shrink-0" />
            <p className="text-sm font-bold text-fg truncate">{label}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-fg-subtle hover:text-fg cursor-pointer" title="Close"><X className="w-4 h-4" /></button>
        </div>

        <div className="px-3 py-2 border-b border-line-subtle bg-surface-subtle flex items-center gap-1.5 flex-nowrap">
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-line rounded-lg bg-surface hover:bg-surface-muted cursor-pointer shrink-0">
            <ImagePlus className="w-3.5 h-3.5" /> {base ? "Replace image" : "Upload image"}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          {base && (
            <button type="button" onClick={() => { setBase(undefined); setSize({ w: DEFAULT_W, h: DEFAULT_H }); }} className="text-[11px] text-fg-muted hover:text-fg cursor-pointer shrink-0 whitespace-nowrap">Blank</button>
          )}
          <span className="w-px h-5 bg-line mx-0.5 shrink-0" />
          <div className="flex items-center gap-0.5 shrink-0">
            {TOOLS.map((t) => (
              <button key={t.id} type="button" title={t.label} onClick={() => setTool(t.id)}
                className={`p-1.5 rounded-lg cursor-pointer border ${tool === t.id ? "bg-primary-50 border-primary-500 text-primary-fg-700" : "border-transparent text-fg-muted hover:bg-surface-muted"}`}>
                <t.icon className="w-4 h-4" />
              </button>
            ))}
          </div>
          <span className="w-px h-5 bg-line mx-0.5 shrink-0" />

          {/* Single Color Swatch + Popover */}
          <div ref={colorMenuRef} className="relative shrink-0">
            <button
              type="button"
              title="Color"
              onClick={() => { setColorMenuOpen((v) => !v); setSizeMenuOpen(false); }}
              className="h-7 px-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted flex items-center gap-1 cursor-pointer"
            >
              <span className="w-4 h-4 rounded-full border border-black/15 shrink-0" style={{ background: color }} />
              <ChevronDown className="w-3 h-3 text-fg-muted" />
            </button>
            {colorMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-50 w-44 rounded-xl border border-line bg-surface shadow-xl p-2.5 space-y-2">
                <div className="grid grid-cols-6 gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => { applyColor(c); setColorMenuOpen(false); }}
                      aria-label={`Colour ${c}`}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer ${color === c ? "border-fg scale-110" : "border-white shadow"}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-line-subtle text-[11px] font-medium text-fg-secondary cursor-pointer">
                  <span>Custom color</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => applyColor(e.target.value)}
                    className="w-7 h-6 p-0 border border-line rounded cursor-pointer bg-transparent"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Single Size (Aa) + Slim Dropdown */}
          <div ref={sizeMenuRef} className="relative shrink-0">
            <button
              type="button"
              title="Size"
              onClick={() => { setSizeMenuOpen((v) => !v); setColorMenuOpen(false); }}
              className="h-7 px-2 rounded-lg border border-line bg-surface hover:bg-surface-muted flex items-center gap-1 text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              <span className="tabular-nums">{width}px</span>
              <ChevronDown className="w-3 h-3 text-fg-muted" />
            </button>
            {sizeMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-50 w-28 rounded-xl border border-line bg-surface shadow-xl p-1">
                {[1, 2, 3, 5, 8, 12].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => { applySize(sz); setSizeMenuOpen(false); }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                      width === sz ? "bg-primary-50 text-primary-fg-700 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    <span>{sz}px</span>
                    <span className="rounded-full bg-current" style={{ width: Math.min(12, sz + 2), height: Math.min(12, sz + 2) }} />
                  </button>
                ))}
                <div className="mt-1 pt-1 border-t border-line-subtle px-1 pb-0.5 flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={width}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(72, Math.round(Number(e.target.value) || 1)));
                      applySize(val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setSizeMenuOpen(false);
                    }}
                    aria-label="Custom pixel size"
                    className="w-full h-7 px-2 text-xs rounded-md border border-line bg-surface-subtle text-fg outline-none focus:border-primary-500 tabular-nums"
                  />
                  <span className="text-[11px] text-fg-muted shrink-0">px</span>
                </div>
              </div>
            )}
          </div>

          <span className="w-px h-5 bg-line mx-0.5 shrink-0" />

          {/* Compact Zoom Number Div [- 100% +] */}
          <div className="h-7 inline-flex items-center rounded-lg border border-line bg-surface shrink-0 overflow-hidden">
            <button
              type="button"
              title="Zoom out"
              disabled={zoom <= 0.5}
              onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
              className="h-full px-1.5 text-fg-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer flex items-center"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              title="Reset zoom"
              onClick={() => setZoom(1)}
              className="h-full px-1.5 text-[11px] font-semibold text-fg-secondary hover:bg-surface-muted cursor-pointer tabular-nums min-w-[40px] text-center border-x border-line-subtle"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              title="Zoom in"
              disabled={zoom >= 3}
              onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))}
              className="h-full px-1.5 text-fg-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer flex items-center"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <span className="flex-1" />
          <div className="flex items-center gap-0.5 shrink-0">
            <button type="button" onClick={undo} disabled={!shapes.length} title="Undo" className="p-1.5 rounded-lg text-fg-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"><Undo2 className="w-4 h-4" /></button>
            <button type="button" onClick={redoFn} disabled={!redo.length} title="Redo" className="p-1.5 rounded-lg text-fg-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"><Redo2 className="w-4 h-4" /></button>
            <button type="button" onClick={resetAll} disabled={!shapes.length && zoom === 1} title="Reset all" className="p-1.5 rounded-lg text-fg-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"><RotateCcw className="w-4 h-4" /></button>
            <button type="button" onClick={() => { setHist({ shapes: [], redo: [] }); setSelectedTextId(null); }} disabled={!shapes.length} title="Clear all marks" className="p-1.5 rounded-lg text-danger-fg-600 hover:bg-danger-50 disabled:opacity-30 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
            <button type="button" onClick={download} title="Download PNG" className="p-1.5 rounded-lg text-fg-muted hover:bg-surface-muted cursor-pointer"><Download className="w-4 h-4" /></button>
          </div>
        </div>

        <div
          className="flex-1 overflow-auto p-4 bg-surface-muted/50 relative"
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            setZoom((z) => Math.max(0.5, Math.min(3, Math.round((z + delta) * 100) / 100)));
          }}
        >
          <div className="relative mx-auto" style={{ width: Math.round(size.w * zoom), height: Math.round(size.h * zoom) }}>
            <canvas
              ref={canvasRef}
              width={size.w}
              height={size.h}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              style={{ cursor: tool === "text" || tool === "eraser" ? undefined : PENCIL_CURSOR }}
              className={`w-full h-full block bg-white border border-line rounded-lg touch-none ${tool === "text" ? "cursor-text" : tool === "eraser" ? "cursor-pointer" : ""}`}
            />
            {selectedText && selectedText.points[0] && (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                  const c = canvasRef.current;
                  if (!c) return;
                  const r = c.getBoundingClientRect();
                  const px = ((e.clientX - r.left) / r.width) * c.width;
                  const py = ((e.clientY - r.top) / r.height) * c.height;
                  draggingTextRef.current = {
                    id: selectedText.id,
                    offsetX: px - selectedText.points[0].x,
                    offsetY: py - selectedText.points[0].y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!draggingTextRef.current || draggingTextRef.current.id !== selectedText.id) return;
                  const c = canvasRef.current;
                  if (!c) return;
                  const r = c.getBoundingClientRect();
                  const px = ((e.clientX - r.left) / r.width) * c.width;
                  const py = ((e.clientY - r.top) / r.height) * c.height;
                  const { offsetX, offsetY } = draggingTextRef.current;
                  setHist((h) => ({
                    ...h,
                    shapes: h.shapes.map((s) =>
                      s.id === selectedText.id ? { ...s, points: [{ x: px - offsetX, y: py - offsetY }] } : s
                    ),
                  }));
                }}
                onPointerUp={() => {
                  draggingTextRef.current = null;
                }}
                style={{
                  position: "absolute",
                  left: `${(selectedText.points[0].x / size.w) * 100}%`,
                  top: `${(selectedText.points[0].y / size.h) * 100}%`,
                  minWidth: Math.max(40, ((selectedText.text?.length || 1) * (9 + selectedText.width * 1.8)) * zoom),
                  minHeight: Math.max(24, (20 + selectedText.width * 3.5) * zoom),
                }}
                className="border-[1.5px] border-primary-500 bg-primary-500/5 cursor-move select-none"
                title="Drag to move text"
              >
                <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-primary-600 rounded-[1px]" />
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-primary-600 rounded-[1px]" />
                <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-primary-600 rounded-[1px]" />
                <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-primary-600 rounded-[1px]" />
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeShape(selectedText.id);
                    setSelectedTextId(null);
                  }}
                  title="Delete text"
                  className="absolute -top-3 -right-3 w-5 h-5 rounded-full bg-danger-600 text-white flex items-center justify-center shadow cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {textAt && (
              <input
                ref={textInputRef}
                value={textVal}
                onChange={(e) => setTextVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitText();
                  if (e.key === "Escape") setTextAt(null);
                }}
                onBlur={commitText}
                placeholder="Type, then Enter"
                style={{ position: "absolute", left: `${(textAt.x / size.w) * 100}%`, top: `${(textAt.y / size.h) * 100}%`, color }}
                className="px-1 py-0.5 text-sm font-semibold bg-white/90 border border-primary-500 rounded outline-none"
              />
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-line flex items-center justify-between">
          <p className="text-[11px] text-fg-subtle">{shapes.length} mark{shapes.length === 1 ? "" : "s"} · {base ? "image background" : "blank canvas"}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-semibold border border-line rounded-lg hover:bg-surface-muted cursor-pointer">Cancel</button>
            <button type="button" onClick={save} className="px-3 py-1.5 text-xs font-semibold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 rounded-lg cursor-pointer">Save chart</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------- field input */

export function ChartAnnotator({
  value, onChange, label = "Chart", disabled = false, chartConfig,
}: {
  value?: unknown;
  onChange: (v: ChartValue | "") => void;
  label?: string;
  disabled?: boolean;
  chartConfig?: { chartType: "blank" | "image"; imageUrl?: string };
}) {
  const [open, setOpen] = useState(false);
  const v = useMemo(() => (isChartValue(value) ? value : undefined), [value]);

  const effectiveInitial = useMemo<ChartValue | undefined>(() => {
    if (v) return v;
    if (chartConfig?.chartType === "image" && chartConfig.imageUrl) {
      return {
        image: chartConfig.imageUrl,
        base: chartConfig.imageUrl,
        shapes: [],
        width: DEFAULT_W,
        height: DEFAULT_H,
      };
    }
    return undefined;
  }, [v, chartConfig]);

  const displayImage = v?.image || (chartConfig?.chartType === "image" ? chartConfig.imageUrl : undefined);
  const marksCount = v?.shapes.length ?? 0;

  return (
    <div className="border border-line rounded-xl bg-surface overflow-hidden">
      {displayImage ? (
        <div
          onClick={() => !disabled && setOpen(true)}
          className={`bg-white flex items-center justify-center max-h-72 overflow-hidden ${disabled ? "" : "cursor-pointer"}`}
        >
          <img src={displayImage} alt={label} className="max-h-72 w-auto object-contain" />
        </div>
      ) : (
        <div
          onClick={() => !disabled && setOpen(true)}
          className={`bg-white h-40 w-full flex flex-col items-center justify-center relative border-b border-line-subtle ${disabled ? "" : "cursor-pointer hover:bg-slate-50/60 transition-colors"}`}
          style={{
            backgroundImage: "radial-gradient(#e2e8f0 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
        >
          <span className="text-[11px] font-medium text-fg-muted bg-white/90 px-2.5 py-1 rounded-full border border-line-subtle">
            Blank Chart Canvas
          </span>
        </div>
      )}
      {!disabled && (
        <div className="flex items-center justify-between px-3 py-2 border-t border-line-subtle bg-surface-subtle">
          <span className="text-[11px] text-fg-subtle">
            {v
              ? `${marksCount} mark${marksCount === 1 ? "" : "s"}`
              : chartConfig?.chartType === "image"
              ? "Chart image"
              : "Blank chart"}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <Pencil className="w-3 h-3" /> Edit
            </button>
            {v && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="text-xs font-medium text-danger-fg-600 hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      )}
      {open && (
        <ChartEditorModal
          label={label}
          initial={effectiveInitial}
          onClose={() => setOpen(false)}
          onSave={(nv) => { onChange(nv); setOpen(false); }}
        />
      )}
    </div>
  );
}

export default ChartAnnotator;
