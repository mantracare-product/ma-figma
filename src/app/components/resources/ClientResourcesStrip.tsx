import React from "react";
import { Link } from "react-router";
import { BookOpen, ChevronRight } from "lucide-react";
import { useResources, isResourceVisibleToClient } from "../../../lib/resourcesStore";
import { useClientPortalSettings } from "../../../lib/clientPortalSettingsStore";
import { useOrganization } from "../../context/OrganizationContext";

/** Contextual "Helpful resources" strip for the portal (Today, Visits). Hidden when the Resources feature is off. */
export default function ClientResourcesStrip({ client, title = "Helpful resources", limit = 3 }: { client: { id: string; contactType?: string }; title?: string; limit?: number }) {
  const { activeOrganization } = useOrganization();
  const { settings } = useClientPortalSettings(activeOrganization?.id);
  const { resources } = useResources();
  if (!settings.features.resources) return null;
  const list = resources.filter((r) => isResourceVisibleToClient(r, client)).slice(0, limit);
  if (list.length === 0) return null;
  return (
    <section aria-label={title} className="rounded-2xl border border-line bg-surface p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="m-0 inline-flex items-center gap-1.5 text-sm font-bold text-fg"><BookOpen className="w-4 h-4 text-fg-muted" aria-hidden="true" />{title}</h3>
        <Link to="/patient/resources" className="text-xs font-semibold text-primary-fg-600 no-underline">See all</Link>
      </div>
      <ul className="m-0 p-0 list-none divide-y divide-line-subtle">
        {list.map((r) => (
          <li key={r.id}>
            <Link to={`/patient/resources?open=${encodeURIComponent(r.id)}`} className="flex items-center justify-between gap-3 py-2 no-underline text-fg hover:text-brand-fg">
              <span className="text-sm font-medium truncate">{r.title}</span>
              <ChevronRight className="w-4 h-4 text-fg-subtle shrink-0" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
