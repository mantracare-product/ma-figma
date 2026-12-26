import { useEffect, useState } from "react";
import { useOrganization } from "../../app/context/OrganizationContext";
import { abdm, isAbdmOn, isIndia } from "./index";
import type { AbdmOrgSettings } from "./types";

/**
 * The active organization's ABDM state. `on` is false until settings have
 * loaded, so a screen never flashes ABDM controls for an organization without it.
 */
export function useAbdm() {
  const { activeOrganization } = useOrganization();
  const orgId = activeOrganization.id;
  const [state, setState] = useState<{ orgId: string; settings: AbdmOrgSettings } | null>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      abdm.getSettings(orgId).then((settings) => {
        if (live) setState({ orgId, settings });
      });
    load();
    const unsubscribe = abdm.subscribe(load);
    // Another tab (the platform admin) may change the mock.
    window.addEventListener("storage", load);
    return () => {
      live = false;
      unsubscribe();
      window.removeEventListener("storage", load);
    };
  }, [orgId]);

  const settings = state?.orgId === orgId ? state.settings : null;
  return {
    orgId,
    settings,
    loading: settings === null,
    india: isIndia(activeOrganization.country),
    allowed: isIndia(activeOrganization.country) && !!settings?.allowedByPlatform,
    on: isAbdmOn(activeOrganization.country, settings),
  };
}
