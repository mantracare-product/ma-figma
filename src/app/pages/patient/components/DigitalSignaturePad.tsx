import React, { useRef, useState, useEffect } from "react";
import { Eraser, Check, PenLine, X } from "lucide-react";

interface DigitalSignaturePadProps {
  onSave: (signatureDataUrl: string) => void;
  onCancel?: () => void;
  title?: string;
  subtitle?: string;
}

export default function DigitalSignaturePad({
  onSave,
  onCancel,
  title = "Digital Consent Signature",
  subtitle = "Please sign within the box below using your mouse, finger, or stylus.",
}: DigitalSignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);

    ctx.strokeStyle = "#2563EB";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    }
    return {
      x: (e as React.MouseEvent).clientX - rect.left,
      y: (e as React.MouseEvent).clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;
    const dataUrl = canvas.toDataURL("image/png");
    onSave(dataUrl);
  };

  return (
    <div className="bg-surface rounded-3xl p-5 sm:p-6 border border-line shadow-xl max-w-lg w-full">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="text-base font-bold text-fg">{title}</h3>
          <p className="text-xs text-fg-muted mt-0.5">{subtitle}</p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-fg-subtle hover:text-fg-tertiary hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="relative border border-dashed border-line-strong rounded-2xl bg-surface-subtle/80 overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          className="w-full h-44 touch-none cursor-crosshair block"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
        {!hasDrawn && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs text-fg-subtle font-medium gap-1.5">
            <PenLine className="w-4 h-4 text-fg-subtle" />
            <span>Sign with finger, stylus, or mouse</span>
          </div>
        )}
        <div className="absolute bottom-2 right-3 text-[10px] font-mono text-fg-subtle select-none">
          Legal Electronic Signature
        </div>
      </div>

      <div className="flex items-center justify-between mt-4">
        <button
          type="button"
          onClick={clearCanvas}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-fg-tertiary bg-surface-muted hover:bg-surface-strong rounded-xl transition-colors cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear
        </button>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-1.5 text-xs font-semibold text-fg-muted hover:text-fg-soft cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={!hasDrawn}
            onClick={handleSave}
            className={`inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl text-fg-on-emphasis transition-all shadow-xs ${
              hasDrawn
                ? "bg-primary-600 hover:bg-primary-700 active:scale-95 cursor-pointer shadow-primary-500/20"
                : "bg-surface-stronger cursor-not-allowed opacity-60"
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            Accept & Sign
          </button>
        </div>
      </div>
    </div>
  );
}
