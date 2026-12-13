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
  CalendarCheck,
  CreditCard,
  Plus,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { getStoredServices } from "../../../lib/servicesStore";
import { getStoredTeamMembers, cleanLegacyMembers } from "../../../lib/teamStore";
import { getServiceSlots } from "../../../lib/serviceAvailability";
import { useOrganization } from "../../context/OrganizationContext";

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
    ctx.strokeStyle = getComputedStyle(canvas).color || "#1e293b";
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
  customCssClass?: string;
  hiddenField?: boolean;
  readOnly?: boolean;
  appointmentPipelineId?: string;
  invoicePipelineId?: string;
  collectAdvancePayment?: boolean;
  advancePercentage?: number;
  linkedAppointmentFieldId?: number;
  paymentMode?: string;
  conditionalLogic?: {
    enabled: boolean;
    action: "show" | "hide";
    match: "all" | "any";
    rules: Array<{ id: string; fieldId: string; operator: string; value: string }>;
  };
  validationRules?: {
    match: "all" | "any";
    rules: Array<{ id: string; operator: string; value?: string; errorMessage?: string }>;
  };
}

interface FieldRendererProps {
  field: FormField;
  isSelected: boolean;
  isDropTarget: boolean;
  fieldValue: any;
  allFieldValues?: Record<number, any>;
  onFieldClick: () => void;
  onFieldChange: (value: any) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onConditionalLogic: () => void;
  isPreview?: boolean;
}

export default function FieldRenderer({
  field,
  isSelected,
  isDropTarget,
  fieldValue,
  allFieldValues,
  onFieldClick,
  onFieldChange,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  onConditionalLogic,
  isPreview = false,
}: FieldRendererProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { activeOrganization } = useOrganization();
  const services = getStoredServices();
  const teamMembers = cleanLegacyMembers(getStoredTeamMembers()).filter((m) => m && m.name && m.status !== false);
  const orgLocations = (activeOrganization?.locations?.length ? activeOrganization.locations : ["California", "New York"]);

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

      case "book_appointment": {
        const val = (typeof fieldValue === "object" && fieldValue) || {};
        const selectedServiceId = val.serviceId || (services[0] ? String(services[0].id) : "");
        const selectedServiceObj = services.find((s) => String(s.id) === selectedServiceId) || services[0];
        const selectedLocation = val.location || orgLocations[0] || "California";
        const selectedProvider = val.provider || "__any__";
        const selectedDate = val.date || new Date().toISOString().slice(0, 10);

        const locationWithHours = {
          name: selectedLocation,
          workingHours: {
            Monday: { open: "09:00", close: "17:00", closed: false },
            Tuesday: { open: "09:00", close: "17:00", closed: false },
            Wednesday: { open: "09:00", close: "17:00", closed: false },
            Thursday: { open: "09:00", close: "17:00", closed: false },
            Friday: { open: "09:00", close: "17:00", closed: false },
            Saturday: { open: "10:00", close: "14:00", closed: false },
            Sunday: { open: "09:00", close: "17:00", closed: true },
          },
        };
        const computedSlots = getServiceSlots(selectedServiceObj as any, locationWithHours as any, selectedDate, []);
        const rawSlots =
          computedSlots.length > 0
            ? computedSlots.map((s) => ({ label: s.label12, full: s.isFull }))
            : ["09:00 AM", "10:30 AM", "11:15 AM", "02:00 PM", "03:30 PM", "04:45 PM"].map((t) => ({
                label: t,
                full: false,
              }));
        const displaySlots =
          selectedProvider && selectedProvider !== "__any__"
            ? rawSlots.filter((_, idx) => (selectedProvider.length + idx) % 3 !== 0)
            : rawSlots;

        return (
          <div className="w-full p-3.5 rounded-xl border border-line bg-surface-subtle/50 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
                <CalendarCheck className="w-3.5 h-3.5 text-brand-fg" />
                Appointment Booking
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">Service / Type</label>
                <Select
                  value={selectedServiceId}
                  disabled={field.readOnly}
                  onValueChange={(nextId) => {
                    const svc = services.find((s) => String(s.id) === nextId);
                    onFieldChange({
                      ...val,
                      serviceId: nextId,
                      service: svc?.name || "",
                      servicePrice: svc?.price || 0,
                      slot: "",
                    });
                  }}
                >
                  <SelectTrigger className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface">
                    <SelectValue placeholder="Select service..." />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    {services.map((svc) => (
                      <SelectItem key={svc.id} value={String(svc.id)}>
                        {svc.name} (${svc.price})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">Location</label>
                <Select
                  value={selectedLocation}
                  disabled={field.readOnly}
                  onValueChange={(nextLoc) => onFieldChange({ ...val, location: nextLoc, slot: "" })}
                >
                  <SelectTrigger className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface">
                    <SelectValue placeholder="Select location..." />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    {orgLocations.map((loc) => (
                      <SelectItem key={loc} value={loc}>
                        {loc}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">Provider (Optional)</label>
                <Select
                  value={selectedProvider}
                  disabled={field.readOnly}
                  onValueChange={(nextProv) => onFieldChange({ ...val, provider: nextProv, slot: "" })}
                >
                  <SelectTrigger className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface">
                    <SelectValue placeholder="Any available provider" />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="__any__">Any Available Provider</SelectItem>
                    {teamMembers.map((m) => (
                      <SelectItem key={m.id} value={m.name}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">Preferred Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  disabled={field.readOnly}
                  onChange={(e) => onFieldChange({ ...val, date: e.target.value, slot: "" })}
                  className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-fg-muted mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Reason for visit..."
                  value={val.notes || ""}
                  readOnly={field.readOnly}
                  onChange={(e) => onFieldChange({ ...val, notes: e.target.value })}
                  className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1.5">
                Available Slots ({selectedLocation})
              </label>
              <div className="flex flex-wrap gap-1.5">
                {displaySlots.map((slot) => (
                  <button
                    key={slot.label}
                    type="button"
                    disabled={field.readOnly || slot.full}
                    onClick={(e) => {
                      e.stopPropagation();
                      onFieldChange({ ...val, slot: slot.label });
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                      val.slot === slot.label
                        ? "border-brand bg-primary-50 text-brand-fg"
                        : slot.full
                        ? "border-line bg-surface-muted text-fg-subtle line-through cursor-not-allowed"
                        : "border-line bg-surface text-fg-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      }

      case "record_payment": {
        const val = (typeof fieldValue === "object" && fieldValue) || {};
        const linkedAptVal =
          field.linkedAppointmentFieldId && allFieldValues
            ? allFieldValues[field.linkedAppointmentFieldId]
            : null;
        const linkedService = linkedAptVal?.serviceId
          ? services.find((s) => String(s.id) === String(linkedAptVal.serviceId))
          : services[0];
        const isLockedByAppointment = Boolean(field.linkedAppointmentFieldId) || Boolean(field.readOnly);
        const advPct = field.advancePercentage ?? 100;
        const basePrice = linkedService?.price ?? 120;
        const effectivePrice = field.linkedAppointmentFieldId
          ? Number(((basePrice * advPct) / 100).toFixed(2))
          : basePrice;

        const defaultItems = [
          {
            id: "item-1",
            serviceId: linkedService ? String(linkedService.id) : services[0] ? String(services[0].id) : "",
            product: linkedService?.name || "Clinical Consultation",
            qty: 1,
            unitPrice: effectivePrice,
            taxRate: 10,
          },
        ];
        const items: Array<{
          id: string;
          serviceId: string;
          product: string;
          qty: number;
          unitPrice: number;
          taxRate: number;
        }> =
          field.linkedAppointmentFieldId
            ? defaultItems
            : Array.isArray(val.items) && val.items.length > 0
            ? val.items
            : defaultItems;

        const subtotal = items.reduce((sum, it) => sum + Number(it.qty || 1) * Number(it.unitPrice || 0), 0);
        const tax = items.reduce(
          (sum, it) => sum + (Number(it.qty || 1) * Number(it.unitPrice || 0) * Number(it.taxRate || 0)) / 100,
          0
        );
        const total = subtotal + tax;

        const updateItem = (itemId: string, patch: Record<string, any>) => {
          const next = items.map((it) => (it.id === itemId ? { ...it, ...patch } : it));
          onFieldChange({ ...val, items: next });
        };

        return (
          <div className="w-full p-3.5 rounded-xl border border-line bg-surface-subtle/50 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
                <CreditCard className="w-3.5 h-3.5 text-brand-fg" />
                {field.linkedAppointmentFieldId
                  ? `Advance Payment (${advPct}% of Appointment Service)`
                  : "Invoice & Payment Collection"}
              </span>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div key={item.id} className="p-2.5 rounded-lg border border-line bg-surface space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-fg-muted">Item {idx + 1}</span>
                    {!isLockedByAppointment && items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onFieldChange({ ...val, items: items.filter((i) => i.id !== item.id) })}
                        className="text-danger-fg-600 hover:bg-danger-50 p-1 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">Product / Service</label>
                      <Select
                        value={item.serviceId}
                        disabled={isLockedByAppointment}
                        onValueChange={(nextId) => {
                          const svc = services.find((s) => String(s.id) === nextId);
                          updateItem(item.id, {
                            serviceId: nextId,
                            product: svc?.name || "",
                            unitPrice: svc?.price ?? 0,
                          });
                        }}
                      >
                        <SelectTrigger className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface">
                          <SelectValue placeholder="Select product or service..." />
                        </SelectTrigger>
                        <SelectContent className="z-[700]">
                          {services.map((svc) => (
                            <SelectItem key={svc.id} value={String(svc.id)}>
                              {svc.name} (${svc.price})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">Quantity</label>
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        readOnly={isLockedByAppointment}
                        onChange={(e) => updateItem(item.id, { qty: Number(e.target.value) || 1 })}
                        className={`w-full h-9 px-2.5 border border-line rounded-lg text-xs ${
                          isLockedByAppointment ? "bg-surface-muted text-fg-muted" : "bg-surface"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">Unit Price ($)</label>
                      <input
                        type="number"
                        min={0}
                        value={item.unitPrice}
                        readOnly={isLockedByAppointment}
                        onChange={(e) => updateItem(item.id, { unitPrice: Number(e.target.value) || 0 })}
                        className={`w-full h-9 px-2.5 border border-line rounded-lg text-xs ${
                          isLockedByAppointment ? "bg-surface-muted text-fg-muted" : "bg-surface"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">Tax (%)</label>
                      <input
                        type="number"
                        min={0}
                        value={item.taxRate}
                        readOnly={isLockedByAppointment}
                        onChange={(e) => updateItem(item.id, { taxRate: Number(e.target.value) || 0 })}
                        className={`w-full h-9 px-2.5 border border-line rounded-lg text-xs ${
                          isLockedByAppointment ? "bg-surface-muted text-fg-muted" : "bg-surface"
                        }`}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {!isLockedByAppointment && (
              <button
                type="button"
                onClick={() => {
                  const firstSvc = services[0];
                  onFieldChange({
                    ...val,
                    items: [
                      ...items,
                      {
                        id: `item-${Date.now()}`,
                        serviceId: firstSvc ? String(firstSvc.id) : "",
                        product: firstSvc?.name || "Clinical Consultation",
                        qty: 1,
                        unitPrice: firstSvc?.price ?? 120,
                        taxRate: 10,
                      },
                    ],
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface border border-line text-[11px] font-semibold text-brand-fg hover:bg-primary-50/40 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add Item
              </button>
            )}

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Payment Mode</label>
              <Select
                value={val.paymentMode || (field.paymentMode && field.paymentMode !== "all" ? field.paymentMode : "card")}
                disabled={Boolean(field.readOnly)}
                onValueChange={(pm) => onFieldChange({ ...val, paymentMode: pm })}
              >
                <SelectTrigger className="w-full h-9 px-2.5 border border-line rounded-lg text-xs bg-surface">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[700]">
                  <SelectItem value="card">Card / Online</SelectItem>
                  <SelectItem value="upi_bank">UPI / Bank Transfer</SelectItem>
                  <SelectItem value="cash">Cash / In-Clinic</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-line-subtle text-xs">
              <span className="text-fg-muted">
                {field.linkedAppointmentFieldId
                  ? `Advance (${advPct}% of $${basePrice.toFixed(2)}) · Subtotal: $${subtotal.toFixed(2)} · Tax: $${tax.toFixed(2)}`
                  : `Subtotal: $${subtotal.toFixed(2)} · Tax: $${tax.toFixed(2)}`}
              </span>
              <span className="font-bold text-fg">Total: ${total.toFixed(2)}</span>
            </div>
          </div>
        );
      }

      default:
        return (
          <input
            type={field.type}
            placeholder={field.placeholder}
            value={fieldValue || ""}
            readOnly={field.readOnly}
            onChange={(e) => onFieldChange(e.target.value)}
            className={`w-full px-3 py-2 border border-line-strong-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${
              field.readOnly ? "bg-surface-muted text-fg-muted cursor-not-allowed" : ""
            }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
        );
    }
  };

  return (
    <div
      draggable
      draggable={!isPreview}
      onDragStart={isPreview ? undefined : onDragStart}
      onDragOver={isPreview ? undefined : onDragOver}
      onDrop={isPreview ? undefined : onDrop}
      onMouseEnter={() => !isPreview && setIsHovered(true)}
      onMouseLeave={() => !isPreview && setIsHovered(false)}
      className={`group relative border rounded-xl p-4 transition-all ${
        isPreview
          ? "border-line bg-surface shadow-2xs"
          : isSelected
          ? "border-primary bg-primary-50 shadow-sm cursor-move"
          : isDropTarget
          ? "border-primary border-2 bg-primary-50 cursor-move"
          : "border-line-alt hover:border-primary hover:bg-surface-subtle hover:shadow-md cursor-move"
      } ${field.hiddenField ? "opacity-60 border-dashed" : ""} ${field.customCssClass || ""}`}
      onClick={onFieldClick}
    >
      {/* Drop indicator line */}
      {isDropTarget && (
        <div className="absolute -top-1 left-0 right-0 h-0.5 bg-primary"></div>
      )}

      <div className="flex items-start gap-2.5 w-full">
        {!isPreview && (
          <GripVertical className="w-4 h-4 text-fg-subtle-alt flex-shrink-0 mt-1 cursor-grab active:cursor-grabbing" />
        )}

        <div className={`flex-1 min-w-0 w-full ${field.readOnly ? "opacity-80" : ""}`}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              className="block text-sm font-medium truncate"
              style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-max-alt)" }}
            >
              {field.label || field.name} {field.required && <span className="text-danger-fg-500">*</span>}{" "}
              {field.essential && (
                <span className="text-xs px-2 py-0.5 bg-primary-100 text-primary-fg-700 rounded-full font-medium">
                  Essential
                </span>
              )}
              {field.hiddenField && (
                <span className="ml-1.5 text-[10px] px-2 py-0.5 bg-surface-muted text-fg-muted rounded-full font-semibold">
                  Hidden
                </span>
              )}
              {field.readOnly && (
                <span className="ml-1.5 text-[10px] px-2 py-0.5 bg-surface-muted text-fg-muted rounded-full font-semibold">
                  Read-only
                </span>
              )}
            </label>

            {/* Hover Toolbar (inline top-right so body uses 100% width; hidden in preview) */}
            {!isPreview && (
            <div
              className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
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
                <SettingsIcon className="w-3.5 h-3.5 text-fg-muted-alt group-hover/btn:text-primary" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate();
                }}
                className="p-1.5 hover:bg-primary-100 rounded transition-colors group/btn"
                title="Duplicate"
              >
                <Copy className="w-3.5 h-3.5 text-fg-muted-alt group-hover/btn:text-primary" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onConditionalLogic();
                }}
                className="p-1.5 hover:bg-primary-100 rounded transition-colors group/btn"
                title="Conditional Logic"
              >
                <Zap className="w-3.5 h-3.5 text-fg-muted-alt group-hover/btn:text-warning-fg-500" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 hover:bg-danger-100 rounded transition-colors group/btn"
                title="Delete"
              >
                <Trash2 className="w-3.5 h-3.5 text-fg-muted-alt group-hover/btn:text-danger-fg-600" />
              </button>
            </div>
            )}
          </div>

          {renderFieldInput()}

          {field.helpText && (
            <p className="text-xs text-fg-muted-alt mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>
              {field.helpText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
