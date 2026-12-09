import { useEffect, useMemo, useState } from "react";
import {
  INTEGRATIONS_REGISTRY,
  getStoredIntegrationConfig,
  type IntegrationSyncConfig,
} from "../../../../lib/integrationsRegistry";

export interface IntegrationListItem {
  id: string;
  name: string;
  description: string;
  category: "ehr" | "crm" | "telephony" | "mailbox" | "sms" | "marketing";
  connected: boolean;
  credentials?: Record<string, any>;
}

export function useIntegrationStatus(integrations: IntegrationListItem[]) {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const onUpdated = () => setRevision((r) => r + 1);
    window.addEventListener("mantra:integration_updated", onUpdated);
    window.addEventListener("storage", onUpdated);
    return () => {
      window.removeEventListener("mantra:integration_updated", onUpdated);
      window.removeEventListener("storage", onUpdated);
    };
  }, []);

  const statusMap = useMemo(() => {
    const map: Record<string, { connected: boolean; storedConfig: IntegrationSyncConfig | null }> = {};
    const registryIds = new Set(INTEGRATIONS_REGISTRY.map((d) => d.id));

    for (const item of integrations) {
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
  }, [integrations, revision]);

  return { statusMap, revision };
}
