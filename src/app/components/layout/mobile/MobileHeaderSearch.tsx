import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Search, X } from "lucide-react";
import { searchQuickJump } from "../TopBarGlobalSearch";

/**
 * Mobile-only (<md) search entry for the global header: an icon button that
 * opens a full-screen overlay. It reuses TopBarGlobalSearch's matching and
 * result set; no new result types or behavior.
 */
export default function MobileHeaderSearch() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Search"
          className="md:hidden mtb-hit-seg inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fg-secondary-alt hover:bg-surface-muted-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-surface outline-none md:hidden pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
          style={{ fontFamily: "Outfit, sans-serif" }}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).querySelector<HTMLInputElement>("input")?.focus();
          }}
        >
          <SearchPanel onClose={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchQuickJump(query), [query]);
  const hasQuery = query.trim().length > 0;

  const select = (index: number) => {
    const item = results[index];
    if (!item) return;
    onClose();
    navigate(item.path);
  };

  return (
    <>
      <Dialog.Title className="sr-only">Search pages and tabs</Dialog.Title>
      <div className="flex h-[52px] shrink-0 items-center gap-1 border-b border-line-alt/90 px-1.5">
        <Dialog.Close asChild>
          <button
            type="button"
            aria-label="Close search"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-fg-secondary-alt hover:bg-surface-muted-alt"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        </Dialog.Close>
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            enterKeyHint="go"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((p) => (results.length ? (p + 1) % results.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((p) => (results.length ? (p - 1 + results.length) % results.length : 0));
              } else if (e.key === "Enter" && results[activeIndex]) {
                e.preventDefault();
                select(activeIndex);
              }
            }}
            placeholder="Search pages, tabs..."
            aria-label="Search pages and tabs"
            className="h-10 w-full rounded-xl bg-muted pl-3 pr-10 text-[16px] text-fg-soft placeholder:text-fg-subtle outline-none focus:ring-2 focus:ring-primary-500/20"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center text-fg-subtle"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {hasQuery && results.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-fg-subtle">
            No matching pages or tabs for &ldquo;{query}&rdquo;
          </p>
        )}
        {results.map((item, idx) => {
          const Icon = item.icon;
          const selected = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => select(idx)}
              className={`flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left ${
                selected ? "bg-primary-50/80 text-brand-fg" : "text-fg-secondary active:bg-muted"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  selected ? "bg-brand text-fg-on-emphasis" : "bg-surface-muted text-fg-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{item.label}</span>
                <span className="block truncate text-[12px] text-fg-subtle">{item.path}</span>
              </span>
              <span className="shrink-0 rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-fg-muted">
                {item.category}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
