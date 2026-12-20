import { useEffect, useState } from "react";

export type LayoutEntity = "client" | "appointment" | "invoice" | "process" | "payment" | "sidebar";
export type LayoutAudienceMode = "me" | "all" | "specific";

export interface OrgLayoutTemplate<T = any> {
  id: string;
  entity: LayoutEntity;
  orgId: string;
  name: string;
  audienceMode: LayoutAudienceMode;
  userIds: string[];
  departmentNames: string[];
  createdByUserId: string;
  createdByName: string;
  payload: T;
  updatedAt: string;
}

export interface UserLayoutPreference<T = any> {
  selectedLayoutId?: string;
  personalPayload?: T;
  updatedAt: string;
}

const LAYOUT_TEMPLATES_KEY = "ma_org_layout_templates_v1";
const USER_LAYOUT_PREFS_KEY = "ma_user_layout_prefs_v1";
export const LAYOUT_TEMPLATES_EVENT = "ma_layout_templates_updated";

export function isOrgAdminRole(role?: string): boolean {
  if (!role) return false;
  const r = role.toLowerCase().trim();
  return (
    r === "systemadmin" ||
    r === "admin" ||
    r === "orgadmin" ||
    r === "practice admin" ||
    r === "owner" ||
    r.includes("admin")
  );
}

export function getStoredOrgLayouts<T = any>(
  entity?: LayoutEntity,
  orgId?: string
): OrgLayoutTemplate<T>[] {
  try {
    const raw = localStorage.getItem(LAYOUT_TEMPLATES_KEY);
    const list: OrgLayoutTemplate<T>[] = raw ? JSON.parse(raw) : [];
    return list.filter((item) => {
      if (entity && item.entity !== entity) return false;
      if (orgId) {
        const itemOrg =
          typeof item.orgId === "object" && item.orgId !== null
            ? (item.orgId as any).id || ""
            : item.orgId;
        if (String(itemOrg) !== String(orgId)) return false;
      }
      return true;
    });
  } catch {
    return [];
  }
}

export function saveOrgLayoutTemplate<T = any>(template: OrgLayoutTemplate<T>): void {
  try {
    const all = getStoredOrgLayouts<T>();
    const idx = all.findIndex((t) => t.id === template.id);
    const next =
      idx >= 0
        ? all.map((t, i) => (i === idx ? template : t))
        : [template, ...all];
    localStorage.setItem(LAYOUT_TEMPLATES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(LAYOUT_TEMPLATES_EVENT));
  } catch {}
}

export function deleteOrgLayoutTemplate(id: string): void {
  try {
    const all = getStoredOrgLayouts();
    const next = all.filter((t) => t.id !== id);
    localStorage.setItem(LAYOUT_TEMPLATES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(LAYOUT_TEMPLATES_EVENT));
  } catch {}
}

export function doesLayoutApplyToUser(
  layout: OrgLayoutTemplate,
  userId?: string,
  userDepartment?: string
): boolean {
  if (layout.audienceMode === "all") return true;
  if (layout.audienceMode === "me") {
    return Boolean(userId && layout.createdByUserId === userId);
  }
  const matchesUser = Boolean(userId && layout.userIds.includes(String(userId)));
  const matchesDept = Boolean(
    userDepartment &&
      layout.departmentNames.some(
        (d) => d.toLowerCase() === userDepartment.toLowerCase()
      )
  );
  return matchesUser || matchesDept;
}

export function getAvailableLayoutsForUser<T = any>(
  entity: LayoutEntity,
  orgId: string,
  userId?: string,
  userDepartment?: string,
  isAdmin?: boolean
): OrgLayoutTemplate<T>[] {
  const orgLayouts = getStoredOrgLayouts<T>(entity, orgId);
  if (isAdmin) return orgLayouts;
  return orgLayouts.filter((l) => doesLayoutApplyToUser(l, userId, userDepartment));
}

function getUserPrefKey(entity: LayoutEntity, orgId: string, userId: string): string {
  return `${orgId}::${userId}::${entity}`;
}

export function getUserLayoutPreference<T = any>(
  entity: LayoutEntity,
  orgId: string,
  userId: string
): UserLayoutPreference<T> | null {
  try {
    const raw = localStorage.getItem(USER_LAYOUT_PREFS_KEY);
    if (!raw) return null;
    const map: Record<string, UserLayoutPreference<T>> = JSON.parse(raw);
    return map[getUserPrefKey(entity, orgId, userId)] || null;
  } catch {
    return null;
  }
}

export function saveUserLayoutPreference<T = any>(
  entity: LayoutEntity,
  orgId: string,
  userId: string,
  pref: UserLayoutPreference<T>
): void {
  try {
    const raw = localStorage.getItem(USER_LAYOUT_PREFS_KEY);
    const map: Record<string, UserLayoutPreference<T>> = raw ? JSON.parse(raw) : {};
    map[getUserPrefKey(entity, orgId, userId)] = pref;
    localStorage.setItem(USER_LAYOUT_PREFS_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(LAYOUT_TEMPLATES_EVENT));
  } catch {}
}

export function resolveEffectiveLayout<T = any>(
  entity: LayoutEntity,
  orgId: string,
  userId?: string,
  userDepartment?: string,
  isAdmin?: boolean
): {
  source: "personal" | "admin";
  layout?: OrgLayoutTemplate<T>;
  payload: T;
} | null {
  const uid = String(userId || "anon");
  const pref = getUserLayoutPreference<T>(entity, orgId, uid);
  if (pref?.personalPayload) {
    return { source: "personal", payload: pref.personalPayload };
  }

  const available = getAvailableLayoutsForUser<T>(
    entity,
    orgId,
    uid,
    userDepartment,
    isAdmin
  );

  if (pref?.selectedLayoutId === "__standard__") {
    return null;
  }

  if (pref?.selectedLayoutId) {
    const chosen = available.find((l) => l.id === pref.selectedLayoutId);
    if (chosen) {
      return { source: "admin", layout: chosen, payload: chosen.payload };
    }
  }

  // Priority: specific user/dept match > all users > me
  const specificMatch = available.find((l) => l.audienceMode === "specific");
  if (specificMatch) {
    return { source: "admin", layout: specificMatch, payload: specificMatch.payload };
  }
  const allMatch = available.find((l) => l.audienceMode === "all");
  if (allMatch) {
    return { source: "admin", layout: allMatch, payload: allMatch.payload };
  }
  const meMatch = available.find(
    (l) => l.audienceMode === "me" && l.createdByUserId === uid
  );
  if (meMatch) {
    return { source: "admin", layout: meMatch, payload: meMatch.payload };
  }
  return null;
}

export function useOrgLayouts<T = any>(
  entity: LayoutEntity,
  orgId: string,
  userId?: string,
  userDepartment?: string,
  isAdmin?: boolean
) {
  const [layouts, setLayouts] = useState<OrgLayoutTemplate<T>[]>(() =>
    getAvailableLayoutsForUser<T>(entity, orgId, userId, userDepartment, isAdmin)
  );
  const [userPref, setUserPref] = useState<UserLayoutPreference<T> | null>(() =>
    userId ? getUserLayoutPreference<T>(entity, orgId, userId) : null
  );

  useEffect(() => {
    const sync = () => {
      setLayouts(
        getAvailableLayoutsForUser<T>(entity, orgId, userId, userDepartment, isAdmin)
      );
      setUserPref(
        userId ? getUserLayoutPreference<T>(entity, orgId, userId) : null
      );
    };
    sync();
    window.addEventListener(LAYOUT_TEMPLATES_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LAYOUT_TEMPLATES_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [entity, orgId, userId, userDepartment, isAdmin]);

  return { layouts, userPref };
}
