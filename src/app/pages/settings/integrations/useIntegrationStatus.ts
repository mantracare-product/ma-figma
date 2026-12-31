import { useEffect, useMemo, useState } from "react";
import { isVideoProviderId, isVideoProviderConnected, VIDEO_MEETINGS_EVENT } from "../../../../lib/videoMeetingsStore";
import { AD_LEAD_SOURCES_EVENT, getAdLeadStateForOrg } from "../../../../lib/adLeadSourcesStore";
import { abdm } from "../../../../lib/abdm";
import {
  INTEGRATIONS_REGISTRY,
  getStoredIntegrationConfig,
  type IntegrationSyncConfig,
} from "../../../../lib/integrationsRegistry";

export interface IntegrationListItem {
  id: string;
  name: string;
  description: string;
  category: "ehr" | "crm" | "telephony" | "video-meetings" | "mailbox" | "sms" | "marketing" | "ad-marketing" | "medical-compliances";
  connected: boolean;
  credentials?: Record<string, any>;
}

export function useIntegrationStatus(integrations: IntegrationListItem[]) {
  const [revision, setRevision] = useState(0);

  const [abdmConnected, setAbdmConnected] = useState(false);

  useEffect(() => {
    const checkAbdm = () => {
      const orgId = localStorage.getItem("mantra_active_org_id_v1") || "demo";
      abdm.getSettings(orgId).then((s) => setAbdmConnected(Boolean(s?.enabled))).catch(() => {});
    };
    checkAbdm();
    const unsubAbdm = abdm.subscribe(checkAbdm);
    const onUpdated = () => {
      setRevision((r) => r + 1);
      checkAbdm();
    };
    window.addEventListener("mantra:integration_updated", onUpdated);
    window.addEventListener("storage", onUpdated);
    window.addEventListener(VIDEO_MEETINGS_EVENT, onUpdated);
    window.addEventListener(AD_LEAD_SOURCES_EVENT, onUpdated);
    return () => {
      unsubAbdm();
      window.removeEventListener(AD_LEAD_SOURCES_EVENT, onUpdated);
      window.removeEventListener(VIDEO_MEETINGS_EVENT, onUpdated);
      window.removeEventListener("mantra:integration_updated", onUpdated);
      window.removeEventListener("storage", onUpdated);
    };
  }, []);

  const statusMap = useMemo(() => {
    const map: Record<string, { connected: boolean; storedConfig: IntegrationSyncConfig | null }> = {};
    const registryIds = new Set(INTEGRATIONS_REGISTRY.map((d) => d.id));

    const adState = getAdLeadStateForOrg();
    const hasMetaConnected = adState.accounts.some((a) => a.status === "connected");
    const hasGoogleConnected = (adState.googleAccounts || []).some((a) => a.status === "connected");

    for (const item of integrations) {
      if (item.id === "abdm") {
        map[item.id] = { connected: abdmConnected, storedConfig: null };
        continue;
      }
      if (item.id === "facebook-leads" || item.id === "instagram-leads") {
        const hasSource = adState.sources.some((s) => s.platform === "facebook" || s.platform === "instagram");
        map[item.id] = { connected: hasMetaConnected || hasSource, storedConfig: null };
        continue;
      }
      if (item.id === "google-ads-leads") {
        const hasGoogle = adState.sources.some((s) => s.platform === "google");
        map[item.id] = { connected: hasGoogleConnected || hasGoogle, storedConfig: null };
        continue;
      }
      if (isVideoProviderId(item.id)) {
        map[item.id] = { connected: isVideoProviderConnected(item.id), storedConfig: null };
        continue;
      }
      if (registryIds.has(item.id)) {
        const stored = getStoredIntegrationConfig(item.id);
        let connected = stored.connected;
        if (item.id === "phorest" && !connected) {
          try {
            const legacy = localStorage.getItem("phorestIntegration");
            if (legacy && JSON.parse(legacy).connected) connected = true;
          } catch {
            // ignore
          }
        }
        if (item.id === "salesforce" && !localStorage.getItem("mantra_integration_config_salesforce")) {
          connected = item.connected;
        }
        map[item.id] = { connected, storedConfig: stored };
      } else {
        map[item.id] = { connected: Boolean(item.connected), storedConfig: null };
      }
    }
    return map;
  }, [integrations, revision, abdmConnected]);

  return { statusMap, revision };
}
