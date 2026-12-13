/** Applies the org/user sidebar layout once per org and user. Used by the sidebar and the phone nav. */
import { useEffect, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { useOrganization } from "../../context/OrganizationContext";
import { useSidebarMenu } from "../../context/SidebarMenuContext";
import { isOrgAdminRole, resolveEffectiveLayout } from "../../../lib/layoutTemplatesStore";

export function useApplySidebarLayout() {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const { updateConfig } = useSidebarMenu();
  const appliedRef = useRef<string>("");

  useEffect(() => {
    const orgId = activeOrganization?.id || "org-default";
    const userId = String(user?.id || user?.email || "admin-1");
    const key = `${orgId}::${userId}`;
    if (appliedRef.current === key) return;
    appliedRef.current = key;

    const resolved = resolveEffectiveLayout(
      "sidebar",
      orgId,
      userId,
      (user as any)?.department || "",
      isOrgAdminRole(user?.role)
    );
    if (resolved && resolved.payload && Array.isArray(resolved.payload.sections)) {
      updateConfig(resolved.payload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrganization, user?.id, user?.email, user?.role]);
}
