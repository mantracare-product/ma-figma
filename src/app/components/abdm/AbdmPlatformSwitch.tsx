import { useEffect, useState } from "react";
import { Switch } from "../ui/switch";
import { abdm, isIndia } from "../../../lib/abdm";

/** "Allow ABDM" in the platform organization drawer. Renders nothing outside India. */
export default function AbdmPlatformSwitch({ orgId, country }: { orgId: string; country?: string }) {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let live = true;
    const load = () =>
      abdm.getSettings(orgId).then((s) => {
        if (live) setAllowed(s.allowedByPlatform);
      });
    load();
    const unsubscribe = abdm.subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [orgId]);

  if (!isIndia(country)) return null;

  return (
    <div className="bg-surface rounded-xl border border-line shadow-xs p-4 flex items-center justify-between gap-4">
      <div>
        <p className="text-xs font-bold text-fg-secondary uppercase tracking-wider">Allow ABDM</p>
        <p className="text-xs text-fg-subtle mt-1">
          Lets this organization's admin switch on ABHA features. Off by default.
        </p>
      </div>
      <Switch aria-label="Allow ABDM" checked={allowed} onCheckedChange={(v) => abdm.setPlatformAllowed(orgId, v)} />
    </div>
  );
}
