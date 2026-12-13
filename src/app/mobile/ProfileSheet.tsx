/** Organization switcher and account actions. */
import { useState } from "react";
import { Check, Download, HelpCircle, LogOut, Palette, Share, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { useOrganization } from "../context/OrganizationContext";
import { OPEN_APPEARANCE_EVENT } from "../../theme/events";
import { OPEN_USER_PROFILE_DRAWER_EVENT } from "../components/TeamMemberDrawer";
import BottomSheet from "./BottomSheet";
import { promptInstall, useInstallKind } from "./install";
import { useMobilePage } from "./pageStore";
import { useSheetRoute } from "./useSheetRoute";

export default function ProfileSheet() {
  const { user, logout } = useAuth();
  const { organizations, activeOrganization, setActiveOrganization } = useOrganization();
  const { closeSheet, goFromSheet } = useSheetRoute();
  const install = useInstallKind();
  const page = useMobilePage();
  const [iosHelp, setIosHelp] = useState(false);

  // Closing first lets the drawer that opens next take focus and scroll lock cleanly.
  const later = (fn: () => void) => () => {
    closeSheet();
    setTimeout(fn, 50);
  };
  const dispatch = (name: string) => later(() => window.dispatchEvent(new CustomEvent(name)));

  const row = "m-row flex w-full items-center gap-3 px-1 text-left text-[15px] font-medium";

  return (
    <BottomSheet open onClose={closeSheet} title={user?.name || "Account"}>
      <p className="m-overline mb-1">ORGANIZATION</p>
      <ul>
        {organizations.map((org) => {
          const current = activeOrganization?.id === org.id;
          return (
            <li key={org.id}>
              <button
                type="button"
                className={row}
                aria-pressed={current}
                onClick={() => {
                  setActiveOrganization(org);
                  closeSheet();
                  toast.success(`Switched to ${org.name}`);
                }}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emphasis text-xs font-bold text-fg-on-emphasis">{org.name.charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1 truncate">{org.name}</span>
                {current && <Check className="h-5 w-5 text-brand-fg" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="m-overline mb-1 mt-4">ACCOUNT</p>
      <button type="button" className={row} onClick={dispatch(OPEN_USER_PROFILE_DRAWER_EVENT)}><User className="h-5 w-5 text-fg-muted" aria-hidden="true" />Profile</button>
      <button type="button" className={row} onClick={dispatch(OPEN_APPEARANCE_EVENT)}><Palette className="h-5 w-5 text-fg-muted" aria-hidden="true" />Appearance</button>
      {page?.onHelp && (
        <button type="button" className={row} onClick={later(page.onHelp)}><HelpCircle className="h-5 w-5 text-fg-muted" aria-hidden="true" />{page.helpLabel}</button>
      )}
      {install && (
        <button type="button" className={row} aria-expanded={install === "ios" ? iosHelp : undefined} onClick={() => (install === "prompt" ? void promptInstall() : setIosHelp((v) => !v))}>
          <Download className="h-5 w-5 text-fg-muted" aria-hidden="true" />Install app
        </button>
      )}
      {install === "ios" && iosHelp && (
        <p className="m-tile mb-2 p-3 text-sm text-fg-secondary">
          Tap <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" /> Share in Safari, then choose <strong>Add to Home Screen</strong>.
        </p>
      )}
      <button
        type="button"
        className={`${row} text-danger-fg-600`}
        onClick={() => {
          logout();
          toast.success("Logged out successfully");
          goFromSheet("/login");
        }}
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />Log out
      </button>
    </BottomSheet>
  );
}
