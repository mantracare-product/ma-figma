import { useMediaQuery } from "../../../../hooks/useMediaQuery";

/** True below the Tailwind `md` breakpoint (<768px). */
export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 767px)", false);
}
