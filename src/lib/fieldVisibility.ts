/**
 * "Field settings" visibility rule: show a field or section only when conditions on the record hold.
 * Conditions are ANDed. A condition tests another field's value, or a context value whose key starts
 * with "@" (for example "@region", "@claimForm", "@stage"). Pure, no UI.
 */
export type VisibleWhenOp = "eq" | "neq" | "in" | "notIn" | "truthy" | "falsy";
export interface VisibleWhenCondition { key: string; op: VisibleWhenOp; value?: any }
export type VisibleWhen = VisibleWhenCondition[];

const isEmpty = (v: any) => v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && v.length === 0);

export function isVisibleWhen(rule: VisibleWhen | undefined, ctx: Record<string, any>): boolean {
  if (!rule || rule.length === 0) return true;
  return rule.every((c) => {
    const v = ctx[c.key];
    switch (c.op) {
      case "eq": return v === c.value;
      case "neq": return v !== c.value;
      case "in": return Array.isArray(c.value) && c.value.includes(v);
      case "notIn": return !(Array.isArray(c.value) && c.value.includes(v));
      case "truthy": return !isEmpty(v);
      case "falsy": return isEmpty(v);
      default: return true;
    }
  });
}
