"use client";

import * as React from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { SOCIAL_PLATFORMS, type SocialPlatform } from "@/lib/zod/content";
import { SOCIAL_LABELS, SocialIcon } from "@/templates/shared/SocialIcon";
import { cn } from "@/lib/utils";

const POPULAR: SocialPlatform[] = ["instagram", "facebook", "linkedin", "youtube", "x", "whatsapp", "threads", "google_business"];
const MORE = SOCIAL_PLATFORMS.filter((p) => !POPULAR.includes(p));

/**
 * Picks the app for a social link: a button that opens a searchable list with icons.
 * Rendered in place with fixed positioning (no portal) so it stays inside the section
 * dialog's focus trap, and so Escape closes only the list, not the dialog.
 */
export function AppPicker({ id, value, onChange }: { id: string; value: SocialPlatform; onChange: (value: SocialPlatform) => void }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [pos, setPos] = React.useState<React.CSSProperties>({});
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listId = `${id}-list`;

  const q = query.trim().toLowerCase();
  const groups: { label: string; items: SocialPlatform[] }[] = q
    ? [{ label: "Results", items: SOCIAL_PLATFORMS.filter((p) => SOCIAL_LABELS[p].toLowerCase().includes(q)) }]
    : [
        { label: "Popular", items: POPULAR },
        { label: "All apps", items: MORE },
      ];
  const flat = groups.flatMap((g) => g.items);

  // Place the list under the button, or above it when there is more room there.
  const place = React.useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 24);
    const left = Math.min(rect.left, window.innerWidth - width - 12);
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const up = below < 320 && above > below;
    const maxHeight = Math.min(380, up ? above : below) - 6;
    setPos(up ? { left, width, bottom: window.innerHeight - rect.top + 6, maxHeight } : { left, width, top: rect.bottom + 6, maxHeight });
  }, []);

  const openList = () => {
    place();
    setQuery("");
    setActive(Math.max(0, POPULAR.concat(MORE).indexOf(value)));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  const choose = (p: SocialPlatform) => {
    onChange(p);
    close();
  };

  React.useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!popRef.current?.contains(t) && !triggerRef.current?.contains(t)) close(false);
    };
    const onScroll = (e: Event) => {
      if (!popRef.current?.contains(e.target as Node)) place();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, place]);

  // Keep the highlighted option in view while using the arrow keys.
  React.useEffect(() => {
    if (open) popRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // close the list, not the dialog
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(flat.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flat[active]) choose(flat[active]);
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  let index = -1;
  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openList();
          }
        }}
        className={cn(
          "flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm font-semibold text-foreground transition-colors hover:border-[#A1A1AA] focus-visible:border-[#5B3FE4] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5B3FE4]/15",
          open && "border-[#5B3FE4] ring-4 ring-[#5B3FE4]/15"
        )}
      >
        <span className="truncate">{SOCIAL_LABELS[value]}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popRef}
          onKeyDown={onKeyDown}
          style={pos}
          className="fixed z-[70] flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_16px_40px_rgba(16,24,40,0.18)] animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="relative border-b border-border p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              placeholder="Search apps"
              aria-label="Search apps"
              aria-controls={listId}
              aria-activedescendant={flat[active] ? `${listId}-${flat[active]}` : undefined}
              className="h-9 w-full rounded-lg bg-muted/60 pl-8 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:bg-muted"
            />
          </div>
          <div id={listId} role="listbox" aria-label="App" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            {flat.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-muted-foreground">No app matches “{query}”. Try “Link” for any other site.</p>}
            {groups.map(
              (group) =>
                group.items.length > 0 && (
                  <div key={group.label} role="group" aria-label={group.label} className="py-1">
                    <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
                    {group.items.map((p) => {
                      index += 1;
                      const i = index;
                      const selected = p === value;
                      return (
                        <div
                          key={p}
                          id={`${listId}-${p}`}
                          role="option"
                          aria-selected={selected}
                          data-index={i}
                          onMouseEnter={() => setActive(i)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => choose(p)}
                          className={cn(
                            "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground",
                            i === active && "bg-muted",
                            selected && "font-semibold"
                          )}
                        >
                          <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background", selected && "border-[#18181B] bg-[#18181B] text-white")}>
                            <SocialIcon platform={p} className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{SOCIAL_LABELS[p]}</span>
                          {selected && <Check className="h-4 w-4 shrink-0 text-[#18181B]" aria-hidden="true" />}
                        </div>
                      );
                    })}
                  </div>
                )
            )}
          </div>
        </div>
      )}
    </>
  );
}
