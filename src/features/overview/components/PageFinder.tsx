"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SearchIcon, StarIcon } from "@/components/ui/icons";
import { usePagesStore } from "@/stores/pagesStore";
import { usePageList, type PageLink } from "../pageList";

/** The top of the Overview: a search for any page (Ctrl+K), the pages pinned with the star, and the ones opened last. `before` (the greeting banner) and the whole card (search, Pinned, Recent) stay at the top of the page together while the rest scrolls; below the phone top bar on small screens. */
export default function PageFinder({ before }: { before?: ReactNode } = {}) {
  const router = useRouter();
  const pages = usePageList();
  const pinned = usePagesStore((s) => s.pinned);
  const recent = usePagesStore((s) => s.recent);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const byHref = useMemo(() => new Map(pages.map((p) => [p.href, p])), [pages]);
  const pick = (hrefs: string[]) => hrefs.flatMap((h) => byHref.get(h) ?? []);
  const results = query.trim() ? pages.filter((p) => `${p.label} ${p.group}`.toLowerCase().includes(query.trim().toLowerCase())) : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (p: PageLink) => {
    setQuery("");
    router.push(p.href);
  };

  return (
    <div className="sticky top-14 z-20 flex flex-col gap-3 bg-background pb-2 lg:top-0">
    {before}
    <section aria-label="Find a page" className="rounded-2xl border border-border bg-surface">
      <div className="relative p-3">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-background/60 px-4 py-2.5 focus-within:border-accent">
          <SearchIcon width={18} height={18} className="shrink-0 text-accent" />
          <input
            ref={input}
            value={query}
            onChange={(e) => (setQuery(e.target.value), setActive(0))}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (e.key === "ArrowDown" ? Math.min(a + 1, results.length - 1) : Math.max(a - 1, 0)));
              }
              else if (e.key === "Enter" && results[active]) go(results[active]);
              else if (e.key === "Escape") setQuery("");
            }}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="page-finder-results"
            aria-label="Search for any page"
            placeholder="Search for any page"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none! placeholder:text-muted"
          />
          <span className="hidden shrink-0 items-center gap-1 text-[11px] text-muted sm:flex" aria-hidden="true">
            <kbd className="rounded border border-border bg-surface px-1.5 py-0.5">Ctrl</kbd>
            <kbd className="rounded border border-border bg-surface px-1.5 py-0.5">K</kbd>
          </span>
        </div>
        {query.trim() && (
          <ul id="page-finder-results" role="listbox" className="absolute inset-x-3 top-full z-20 -mt-1 overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-xl">
            {results.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted">No page matches “{query.trim()}”.</li>
            ) : (
              results.map((p, i) => (
                <li key={p.href} role="option" aria-selected={i === active} className={`flex items-center rounded-lg ${i === active ? "bg-hover" : ""}`}>
                  <button type="button" onClick={() => go(p)} onMouseEnter={() => setActive(i)} className="flex min-w-0 flex-1 items-center justify-between rounded-lg px-3 py-2 text-left text-sm">
                    {p.label}
                    <span className="text-xs text-muted">{p.group}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => usePagesStore.getState().togglePin(p.href)}
                    aria-pressed={pinned.includes(p.href)}
                    aria-label={pinned.includes(p.href) ? `Unpin ${p.label}` : `Pin ${p.label}`}
                    className={`mr-1 rounded-md p-1.5 focus-visible:outline-2 focus-visible:outline-accent ${pinned.includes(p.href) ? "text-amber-500" : "text-muted hover:text-amber-500"}`}
                  >
                    <StarIcon width={14} height={14} fill={pinned.includes(p.href) ? "currentColor" : "none"} />
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <div className="grid gap-4 border-t border-border p-4 md:grid-cols-2 md:divide-x md:divide-border">
        <div className="flex flex-col gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-muted">Pinned</h2>
          {pinned.length === 0 ? (
            <p className="text-xs text-muted">Search for a page and click its star to pin it here.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {pick(pinned).map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-400/20 dark:text-amber-300">
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-2 md:pl-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-muted">Recent</h2>
          {recent.length === 0 ? (
            <p className="text-xs text-muted">Pages you open show up here.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {pick(recent).map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="rounded-full border border-dashed border-orange-400/50 bg-orange-400/10 px-3 py-1 text-xs font-medium text-orange-600 transition-colors hover:bg-orange-400/20 dark:text-orange-300">
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

    </section>
    </div>
  );
}
