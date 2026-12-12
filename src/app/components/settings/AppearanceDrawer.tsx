import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetClose } from "../ui/sheet";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import AppearanceSettings from "./AppearanceSettings";
import ThemeTransferDrawer, { type TransferTab } from "./ThemeTransferDrawer";
import { OPEN_APPEARANCE_EVENT } from "../../../theme/events";

/** Appearance for every role, opened from the profile menu. A side drawer; a bottom sheet on phones. */
export default function AppearanceDrawer() {
  const [open, setOpen] = useState(false);
  const [transfer, setTransfer] = useState<TransferTab | null>(null);
  const phone = useMediaQuery("(max-width: 639px)");
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_APPEARANCE_EVENT, show);
    return () => window.removeEventListener(OPEN_APPEARANCE_EVENT, show);
  }, []);
  return (
    <>
    <ThemeTransferDrawer tab={transfer} onTab={setTransfer} onClose={() => setTransfer(null)} />
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        className={`[&>button:last-child]:hidden ${phone ? "max-h-[88dvh] gap-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)]" : "w-full gap-0 sm:max-w-[540px]"}`}
      >
        <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
          <div className="min-w-0 flex-1">
          <SheetTitle className="text-sm font-bold text-fg">Appearance</SheetTitle>
          <SheetDescription className="text-xs text-fg-muted">Saved on this device. Changes apply immediately.</SheetDescription>
          </div>
          <SheetClose aria-label="Close" className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-fg-muted hover:bg-surface-muted">
            <X className="size-4" aria-hidden="true" />
          </SheetClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <AppearanceSettings compact onTransfer={(t) => { setOpen(false); setTransfer(t); }} />
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
}
