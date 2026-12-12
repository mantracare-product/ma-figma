import { useState, useRef, useEffect, useCallback } from "react";
import {
  GripVertical,
  Settings as SettingsIcon,
  Copy,
  Trash2,
  Zap,
  Upload,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  Star,
  X,
  ListChecks,
  PenTool,
  Mail,
  Phone,
  Scissors,
  Code,
  Minus,
} from "lucide-react";

// ---------------------------------------------------------------------------
// SignaturePad — interactive canvas for drawing / signing
// ---------------------------------------------------------------------------
function SignaturePad({ onChange }: { onChange?: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);

  const getPos = (e: MouseEvent | TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    if (e instanceof TouchEvent) {
      const t = e.touches[0];
      return { x: t.clientX - rect.left, y: t.clientY - rect.top };
    }
    return { x: (e as MouseEvent).clientX - rect.left, y: (e as MouseEvent).clientY - rect.top };
  };

  const startDraw = useCallback((e: MouseEvent | TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    drawing.current = true;
    const ctx = canvas.getContext("2d")!;
    const { x, y } = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }, []);

  const draw = useCallback((e: MouseEvent | TouchEvent) => {
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    const ctx = canvas.getContext("2d")!;
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const { x, y } = getPos(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  }, []);

  const stopDraw = useCallback(() => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas && onChange) onChange(canvas.toDataURL());
  }, [onChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener("mousedown", startDraw);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDraw);
    canvas.addEventListener("mouseleave", stopDraw);
    canvas.addEventListener("touchstart", startDraw, { passive: false });
    canvas.addEventListener("touchmove", draw, { passive: false });
    canvas.addEventListener("touchend", stopDraw);
    return () => {
      canvas.removeEventListener("mousedown", startDraw);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stopDraw);
      canvas.removeEventListener("mouseleave", stopDraw);
      canvas.removeEventListener("touchstart", startDraw);
      canvas.removeEventListener("touchmove", draw);
      canvas.removeEventListener("touchend", stopDraw);
    };
  }, [startDraw, draw, stopDraw]);

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    if (onChange) onChange("");
  };

  return (
    <div className="rounded-xl border-2 border-dashed border-line-strong-alt bg-surface overflow-hidden" style={{ cursor: "crosshair" }}>
      <canvas
        ref={canvasRef}
        width={480}
        height={120}
        className="w-full h-[120px] block"
      />
      <div className="flex items-center justify-between px-3 py-1.5 bg-surface-subtle border-t border-line-alt">
        <span className="flex items-center gap-1 text-xs text-fg-subtle-alt">
          <PenTool size={11} />
          Draw your signature above
        </span>
        {hasSignature && (
          <button
            type="button"
            onClick={clear}
            className="text-xs text-danger-fg-400 hover:text-danger-fg-600 font-medium flex items-center gap-1 transition-colors"
          >
            <X size={11} /> Clear
          </button>
        )}
      </div>
    </div>
  );
}

interface FieldOption {
  id: number;
  label: string;
  value: string;
}

interface FormField {
  id: number;
  name: string;
  type: string;
  placeholder: string;
  required: boolean;
  essential: boolean;
  label?: string;
  helpText?: string;
  validation?: string;
  options?: FieldOption[];
  allowOther?: boolean;
  defaultValue?: string;
}

interface FieldRendererProps {
  field: FormField;
  isSelected: boolean;
  isDropTarget: boolean;
  fieldValue: any;
  onFieldClick: () => void;
  onFieldChange: (value: any) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onConditionalLogic: () => void;
}

export default function FieldRenderer({
  field,
  isSelected,
  isDropTarget,
  fieldValue,
  onFieldClick,
  onFieldChange,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  onConditionalLogic,
}: FieldRendererProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const renderFieldInput = () => {
    switch (field.type) {
      case "email":
        return (
          <div className="relative">
            <input
              type="email"
              placeholder={field.placeholder || "Enter your email address"}
              value={fieldValue || ""}
              onChange={(e) => onFieldChange(e.target.value)}
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary pr-9"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle-alt pointer-events-none" />
          </div>
        );

      case "textarea":
        return (
          <textarea
            placeholder={field.placeholder}
            value={fieldValue || ""}
            onChange={(e) => onFieldChange(e.target.value)}
            className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm resize-y h-20 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
        );

      case "select":
        return (
          <select
            value={fieldValue || ""}
            onChange={(e) => onFieldChange(e.target.value)}
            className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary appearance-none bg-surface"
            style={{
              fontFamily: "Outfit, sans-serif",
              backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
              backgroundPosition: "right 0.5rem center",
              backgroundRepeat: "no-repeat",
              backgroundSize: "1.5em 1.5em",
              paddingRight: "2.5rem",
            }}
          >
            <option value="">{field.placeholder || "Select an option..."}</option>
            {field.options?.map((option) => (
              <option key={option.id} value={option.value}>
                {option.label}
              </option>
            ))}
            {field.allowOther && <option value="other">Other</option>}
          </select>
        );

      case "multiselect": {
        const selectedValues: string[] = Array.isArray(fieldValue)
          ? fieldValue
          : fieldValue ? [String(fieldValue)] : [];

        const toggleOption = (val: string) => {
          if (selectedValues.includes(val)) {
            onFieldChange(selectedValues.filter((v) => v !== val));
          } else {
            onFieldChange([...selectedValues, val]);
          }
        };

        return (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5 p-2 border border-line-strong-alt rounded-lg min-h-[42px] bg-surface items-center">
              {selectedValues.length === 0 ? (
                <span className="text-sm text-fg-subtle-alt font-normal px-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                  {field.placeholder || "Select multiple options..."}
                </span>
              ) : (
                selectedValues.map((val) => {
                  const opt = field.options?.find((o) => o.value === val);
                  const label = opt ? opt.label : val;
                  return (
                    <span
                      key={val}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded-md text-xs font-medium"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {label}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleOption(val);
                        }}
                        className="hover:bg-primary/20 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
              {field.options?.map((option) => {
                const checked = selectedValues.includes(option.value);
                return (
                  <label
                    key={option.id}
                    className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-all ${
                      checked
                        ? "border-primary bg-primary/5 text-primary font-semibold"
                        : "border-line-alt bg-surface hover:bg-surface-subtle text-fg-secondary-alt font-medium"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOption(option.value)}
                      className="w-4 h-4 text-primary border-line-strong-alt rounded focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    />
                    <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {option.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      }

      case "checkbox":
        return (
          <div className="space-y-2">
            {field.options?.map((option) => (
              <label
                key={option.id}
                className="flex items-center gap-2 cursor-pointer hover:bg-surface-subtle p-1.5 rounded transition-colors"
              >
                <input
                  type="checkbox"
                  value={option.value}
                  className="w-4 h-4 text-primary border-line-strong-alt rounded focus:ring-2 focus:ring-primary/20 cursor-pointer"
                />
                <span className="text-sm text-fg-secondary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  {option.label}
                </span>
              </label>
            ))}
            {field.allowOther && (
              <label className="flex items-center gap-2 cursor-pointer hover:bg-surface-subtle p-1.5 rounded transition-colors">
                <input
                  type="checkbox"
                  value="other"
                  className="w-4 h-4 text-primary border-line-strong-alt rounded focus:ring-2 focus:ring-primary/20 cursor-pointer"
                />
                <span className="text-sm text-fg-secondary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Other
                </span>
              </label>
            )}
          </div>
        );

      case "radio":
        return (
          <div className="space-y-2">
            {field.options?.map((option) => (
              <label
                key={option.id}
                className="flex items-center gap-2 cursor-pointer hover:bg-surface-subtle p-1.5 rounded transition-colors"
              >
                <input
                  type="radio"
                  name={`radio-${field.id}`}
                  value={option.value}
                  className="w-4 h-4 text-primary border-line-strong-alt focus:ring-2 focus:ring-primary/20 cursor-pointer"
                />
                <span className="text-sm text-fg-secondary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  {option.label}
                </span>
              </label>
            ))}
            {field.allowOther && (
              <label className="flex items-center gap-2 cursor-pointer hover:bg-surface-subtle p-1.5 rounded transition-colors">
                <input
                  type="radio"
                  name={`radio-${field.id}`}
                  value="other"
                  className="w-4 h-4 text-primary border-line-strong-alt focus:ring-2 focus:ring-primary/20 cursor-pointer"
                />
                <span className="text-sm text-fg-secondary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Other
                </span>
              </label>
            )}
          </div>
        );

      case "file":
        return (
          <div className="border-2 border-dashed border-line-strong-alt rounded-lg p-6 text-center hover:border-primary hover:bg-primary-50/50 transition-all cursor-pointer">
            <Upload className="w-8 h-8 text-fg-subtle-alt mx-auto mb-2" />
            <p className="text-sm text-fg-tertiary-alt font-medium mb-1" style={{ fontFamily: "Outfit, sans-serif" }}>
              Click to upload or drag and drop
            </p>
            <p className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
              PDF, DOC, JPG, PNG (max 10MB)
            </p>
          </div>
        );

      case "date":
        return (
          <div className="relative">
            <input
              type="date"
              value={fieldValue || ""}
              onChange={(e) => onFieldChange(e.target.value)}
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary pr-10"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle-alt pointer-events-none" />
          </div>
        );

      case "time":
        return (
          <div className="relative">
            <input
              type="time"
              value={fieldValue || ""}
              onChange={(e) => onFieldChange(e.target.value)}
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary pr-10"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <Clock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle-alt pointer-events-none" />
          </div>
        );

      case "phone":
      case "tel":
        return (
          <div className="flex gap-2">
            <select
              className="px-2 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary w-20"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <option>🇺🇸 +1</option>
              <option>🇬🇧 +44</option>
              <option>🇨🇦 +1</option>
            </select>
            <input
              type="tel"
              placeholder="(555) 123-4567"
              value={fieldValue || ""}
              onChange={(e) => onFieldChange(e.target.value)}
              className="flex-1 px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
          </div>
        );

      case "address":
        return (
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Street Address"
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <input
              type="text"
              placeholder="Apartment, suite, etc. (optional)"
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="City"
                className="px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: "Outfit, sans-serif" }}
              />
              <input
                type="text"
                placeholder="State"
                className="px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: "Outfit, sans-serif" }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="ZIP Code"
                className="px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: "Outfit, sans-serif" }}
              />
              <select
                className="px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <option>United States</option>
                <option>Canada</option>
                <option>United Kingdom</option>
              </select>
            </div>
          </div>
        );

      case "signature":
        return <SignaturePad onChange={(dataUrl) => onFieldChange(dataUrl)} />;

      case "rating":
        return (
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={() => onFieldChange(star)}
                className="p-1 hover:scale-110 transition-transform"
              >
                <Star
                  className={`w-6 h-6 ${
                    star <= (fieldValue || 0) ? "fill-accent-yellow-fg-400 text-accent-yellow-fg-400" : "text-fg-faint-alt"
                  }`}
                />
              </button>
            ))}
          </div>
        );

      case "toggle":
        return (
          <button
            onClick={() => onFieldChange(!fieldValue)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              fieldValue ? "bg-primary" : "bg-surface-strong-alt"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                fieldValue ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        );

      case "color":
        return (
          <div className="flex gap-2 items-center">
            <input
              type="color"
              value={fieldValue || "#3B82F6"}
              onChange={(e) => onFieldChange(e.target.value)}
              className="w-12 h-10 border border-line-strong-alt rounded cursor-pointer"
            />
            <input
              type="text"
              value={fieldValue || "#3B82F6"}
              onChange={(e) => onFieldChange(e.target.value)}
              className="flex-1 px-3 py-2 border border-line-strong-alt rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
        );

      case "password":
        return (
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              placeholder={field.placeholder}
              value={fieldValue || ""}
              onChange={(e) => onFieldChange(e.target.value)}
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary pr-10"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <button
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle-alt hover:text-fg-tertiary-alt"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        );

      case "section-break":
      case "divider":
        return <div className="border-t-2 border-line-strong-alt my-4"></div>;

      case "page-break":
      case "pagebreak":
        return (
          <div className="border-2 border-dashed border-primary rounded-lg p-4 bg-primary-50">
            <div className="flex items-center justify-center gap-2 text-primary font-medium text-sm">
              <span>Page Break</span>
              <span className="text-xs bg-primary/10 px-2 py-1 rounded">Step 1 of 3</span>
            </div>
          </div>
        );

      case "html":
      case "html-block":
        return (
          <div
            className="p-3 bg-surface-subtle border border-line-alt rounded-lg text-sm text-fg-secondary-alt prose prose-sm max-w-none"
            dangerouslySetInnerHTML={{
              __html: field.defaultValue || field.placeholder || "<p class='text-fg-subtle-alt italic'>HTML Block content</p>",
            }}
          />
        );

      case "number":
        return (
          <div className="relative">
            <input
              type="number"
              placeholder={field.placeholder}
              value={fieldValue || ""}
              onChange={(e) => onFieldChange(e.target.value)}
              className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex flex-col">
              <button className="px-2 py-0.5 hover:bg-surface-muted-alt rounded text-fg-muted-alt text-xs">▲</button>
              <button className="px-2 py-0.5 hover:bg-surface-muted-alt rounded text-fg-muted-alt text-xs">▼</button>
            </div>
          </div>
        );

      default:
        return (
          <input
            type={field.type}
            placeholder={field.placeholder}
            value={fieldValue || ""}
            onChange={(e) => onFieldChange(e.target.value)}
            className="w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
        );
    }
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`group relative border rounded-lg p-4 cursor-move transition-all ${
        isSelected
          ? "border-primary bg-primary-50 shadow-sm"
          : isDropTarget
          ? "border-primary border-2 bg-primary-50"
          : "border-line-alt hover:border-primary hover:bg-surface-subtle hover:shadow-md"
      }`}
      onClick={onFieldClick}
    >
      {/* Drop indicator line */}
      {isDropTarget && (
        <div className="absolute -top-1 left-0 right-0 h-0.5 bg-primary"></div>
      )}

      <div className="flex items-start gap-3">
        <GripVertical className="w-5 h-5 text-fg-subtle-alt flex-shrink-0 mt-1 cursor-grab active:cursor-grabbing" />

        <div className="flex-1 min-w-0">
          <label
            className="block text-sm font-medium mb-2"
            style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}
          >
            {field.label || field.name} {field.required && <span className="text-danger-fg-500">*</span>}{" "}
            {field.essential && (
              <span className="text-xs px-2 py-0.5 bg-primary-100 text-primary-fg-700 rounded-full font-medium">
                Essential
              </span>
            )}
          </label>

          {renderFieldInput()}

          {field.helpText && (
            <p className="text-xs text-fg-muted-alt mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>
              {field.helpText}
            </p>
          )}
        </div>

        {/* Hover Toolbar */}
        <div
          className={`flex items-center gap-1 transition-opacity ${
            isHovered || isSelected ? "opacity-100" : "opacity-0"
          }`}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onFieldClick();
            }}
            className="p-1.5 hover:bg-primary-100 rounded transition-colors group/btn"
            title="Settings"
          >
            <SettingsIcon className="w-4 h-4 text-fg-muted-alt group-hover/btn:text-primary" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate();
            }}
            className="p-1.5 hover:bg-primary-100 rounded transition-colors group/btn"
            title="Duplicate"
          >
            <Copy className="w-4 h-4 text-fg-muted-alt group-hover/btn:text-primary" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onConditionalLogic();
            }}
            className="p-1.5 hover:bg-primary-100 rounded transition-colors group/btn"
            title="Conditional Logic"
          >
            <Zap className="w-4 h-4 text-fg-muted-alt group-hover/btn:text-warning-fg-500" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1.5 hover:bg-danger-100 rounded transition-colors group/btn"
            title="Delete"
          >
            <Trash2 className="w-4 h-4 text-fg-muted-alt group-hover/btn:text-danger-fg-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
