/** Full-screen version of the top bar's page search; same ranking. */
import { useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { searchQuickJump } from "../components/layout/TopBarGlobalSearch";
import BottomSheet from "./BottomSheet";
import { useSheetRoute } from "./useSheetRoute";

export default function SearchOverlay() {
  const { closeSheet, goFromSheet } = useSheetRoute();
  const [query, setQuery] = useState("");
  const results = searchQuickJump(query);

  return (
    <BottomSheet open onClose={closeSheet} title="Search" size="full">
      <form
        role="search"
        className="m-field sticky top-0 flex items-center gap-2 rounded-xl px-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0]) goFromSheet(results[0].path);
        }}
      >
        <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
        <input autoFocus type="search" enterKeyHint="go" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pages, tabs..." aria-label="Search pages and tabs" className="h-11 min-w-0 flex-1 bg-transparent outline-none" />
      </form>
      {!query.trim() && <p className="py-10 text-center text-sm text-fg-muted">Type to jump to any page or tab.</p>}
      {query.trim() && results.length === 0 && <p className="py-10 text-center text-sm text-fg-muted">No matching pages for "{query}".</p>}
      <ul className="mt-2">
        {results.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => goFromSheet(item.path)} className="m-row flex w-full items-center gap-3 text-left">
              <span className="m-tile-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"><item.icon className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{item.label}</span>
                <span className="block truncate text-xs text-fg-muted">{item.category}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
