import { useEffect, useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "../ui/sheet";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import AppearanceSettings from "./AppearanceSettings";
import { OPEN_APPEARANCE_EVENT } from "../../../theme/events";

/** Appearance for every role, opened from the profile menu. A side drawer; a bottom sheet on phones. */
export default function AppearanceDrawer() {
  const [open, setOpen] = useState(false);
  const phone = useMediaQuery("(max-width: 639px)");
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_APPEARANCE_EVENT, show);
    return () => window.removeEventListener(OPEN_APPEARANCE_EVENT, show);
  }, []);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        className={phone ? "max-h-[88dvh] gap-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)]" : "w-full gap-0 sm:max-w-[540px]"}
      >
        <div className="border-b border-line bg-surface px-4 py-3">
          <SheetTitle className="text-sm font-bold text-fg">Appearance</SheetTitle>
          <SheetDescription className="text-xs text-fg-muted">Saved on this device. Changes apply immediately.</SheetDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <AppearanceSettings compact />
        </div>
      </SheetContent>
    </Sheet>
  );
}
