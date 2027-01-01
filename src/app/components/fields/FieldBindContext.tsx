import { createContext } from "react";
import { isVisibleWhen, type VisibleWhen } from "../../../lib/fieldVisibility";

/** What a bound field shows under its label, and whether staff can type in it. */
export interface BindInfo {
  /** "From contact", "Entered on this claim", "Calculated" ... */
  label?: string;
  readOnly?: boolean;
  /** Opens the source record, when it has a drawer. */
  onOpen?: () => void;
}

export interface FieldBindContextValue {
  /** Values the visibleWhen rule of a child can test (field values and "@" context). */
  visibility: Record<string, any>;
  /** Per child key. A key without an entry is a normal field. */
  bind: Record<string, BindInfo | undefined>;
  /** Choices filled in from data: "field_key" for a field, "table_key.column" for a column. */
  options?: Record<string, Array<{ id: number; label: string; value: string }>>;
  /** Largest column count for groups (2 while the Activity panel is open). */
  maxColumns?: number;
  /** Optional custom UI rendered right before a specific group sub-field (e.g. Select Coupon above Additional Discount). */
  renderBeforeSubField?: (subFieldId: string) => React.ReactNode;
}

/** Only the claim drawer provides a value. Without a provider every field behaves as before. */
export const FieldBindContext = createContext<FieldBindContextValue | null>(null);

export const childVisible = (
  child: { visibleWhen?: VisibleWhen },
  data: Record<string, any> | undefined,
  ctx: FieldBindContextValue | null,
) => !child.visibleWhen || isVisibleWhen(child.visibleWhen, { ...(ctx?.visibility || {}), ...(data || {}) });

export const GRID_COLS: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };
