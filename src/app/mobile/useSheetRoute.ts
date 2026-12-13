/** Sheets backed by a history entry, so Android back and the browser back button close them. */
import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";

export function useSheetRoute() {
  const location = useLocation();
  const navigate = useNavigate();
  const sheet: string | null = (location.state as { sheet?: string } | null)?.sheet ?? null;
  const here = location.pathname + location.search + location.hash;

  /** Opens a sheet; switching sheets replaces the entry so only one level exists. */
  const openSheet = useCallback(
    (name: string) => navigate(here, { state: { sheet: name }, replace: sheet !== null, preventScrollReset: true }),
    [navigate, here, sheet],
  );
  const closeSheet = useCallback(() => {
    if (sheet !== null) navigate(-1);
  }, [navigate, sheet]);
  /** Leaves the sheet for another screen without keeping the sheet in history. */
  const goFromSheet = useCallback((path: string) => navigate(path, { replace: sheet !== null }), [navigate, sheet]);

  return { sheet, openSheet, closeSheet, goFromSheet };
}
