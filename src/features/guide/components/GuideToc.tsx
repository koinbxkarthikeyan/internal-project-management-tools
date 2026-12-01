"use client";

import { useEffect, useState } from "react";

export type TocGroup = { title: string; items: readonly { id: string; label: string }[] };

/** The id of the section being read: the last one whose top has scrolled above a line near the top of the screen. */
function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState(ids[0] ?? "");
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const pick = () => {
      const first = ids.filter((id) => seen.get(id));
      // The visible section that comes first in the page; when none is in the band, the last one scrolled past stays.
      if (first.length) setActive(first[0]);
    };
    const watcher = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        pick();
      },
      { rootMargin: "-10% 0px -75% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) watcher.observe(el);
    });
    return () => watcher.disconnect();
  }, [ids]);
  return [active, setActive] as const;
}

/**
 * The guide's contents: grouped links to every section, the one being read marked as you scroll (and kept in view in a long list). A link scrolls smoothly to its section and puts it in the
 * address (#section), so a section can be shared. On a screen without room for a side column the contents fold into a button above the page.
 */
export default function GuideToc({ groups }: { groups: readonly TocGroup[] }) {
  const ids = groups.flatMap((g) => g.items.map((i) => i.id));
  const [active, setActive] = useActiveSection(ids);
  const [open, setOpen] = useState(false);

  // The current entry stays visible when the list is longer than the screen.
  useEffect(() => {
    document.querySelectorAll(`[data-toc="${active}"]`).forEach((el) => el.scrollIntoView({ block: "nearest" }));
  }, [active]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
    setActive(id);
    // The folded list closes first (the page above the section gets shorter), then the page scrolls, so it lands where the section is.
    if (open) {
      setOpen(false);
      requestAnimationFrame(() => requestAnimationFrame(scroll));
    } else scroll();
  };

  // The group being read is open. A group the person opens stays open; one they close stays closed until the reading moves to another group.
  const activeGroup = groups.find((g) => g.items.some((i) => i.id === active))?.title;
  const [picks, setPicks] = useState<Record<string, { open: boolean; at?: string }>>({});
  const isOpen = (title: string) => {
    const k = picks[title];
    return k && (k.open || k.at === activeGroup) ? k.open : title === activeGroup;
  };
  const setAll = (open: boolean) => setPicks(Object.fromEntries(groups.map((g) => [g.title, { open, at: activeGroup }])));
  const allOpen = groups.every((g) => isOpen(g.title));

  const list = (
    <div>
    <div className="mb-1 flex justify-end px-1">
      <button type="button" onClick={() => setAll(!allOpen)} className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
        {allOpen ? "Collapse all" : "Expand all"}
      </button>
    </div>
    <ul className="flex flex-col gap-1 text-[13px]">
      {groups.map((g) => {
        const open = isOpen(g.title);
        return (
          <li key={g.title}>
            <button
              type="button"
              onClick={() => setPicks((k) => ({ ...k, [g.title]: { open: !open, at: activeGroup } }))}
              aria-expanded={open}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[11px] font-semibold uppercase tracking-wide text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="truncate">{g.title}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-full bg-hover px-1.5 text-[10px] font-medium normal-case tabular-nums">{g.items.length}</span>
                <span aria-hidden="true" className={`text-[10px] transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
              </span>
            </button>
            {open && (
              <ul className="mb-1 ml-2 mt-0.5 flex flex-col border-l border-border">
                {g.items.map((i) => {
                  const on = i.id === active;
                  return (
                    <li key={i.id}>
                      <a
                        href={`#${i.id}`}
                        data-toc={i.id}
                        title={i.label}
                        onClick={go(i.id)}
                        aria-current={on ? "location" : undefined}
                        className={`-ml-px block line-clamp-2 border-l-2 py-0.5 pl-2.5 pr-1 leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:border-border hover:text-foreground"}`}
                      >
                        {i.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
    </div>
  );

  return (
    <>
      <nav aria-label="Guide contents" className="hidden max-h-[calc(100dvh-2rem)] w-52 shrink-0 self-start overflow-y-auto overscroll-contain pb-6 pr-2 lg:sticky lg:top-4 lg:block">
        {list}
      </nav>
      <div className="lg:hidden">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="guide-toc-small" className="flex h-10 w-full items-center justify-between rounded-lg border border-border bg-surface px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-accent">
          On this page
          <span aria-hidden="true" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
        </button>
        {open && (
          <nav id="guide-toc-small" aria-label="Guide contents" className="mt-2 max-h-[60dvh] overflow-y-auto rounded-lg border border-border bg-surface p-3">
            {list}
          </nav>
        )}
      </div>
    </>
  );
}
