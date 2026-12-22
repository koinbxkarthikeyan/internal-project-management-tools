"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDownIcon, ListIcon } from "@/components/ui/icons";

export type TocGroup = { id: string; label: string; items: { id: string; label: string }[] };

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Smooth scroll to a section (instant with reduced motion); it lands 16px from the top, and the address gets #section. */
export function goTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16, behavior: reduced() ? "auto" : "smooth" });
  history.replaceState(null, "", `#${id}`);
}

/**
 * The guide's contents: groups with a count pill and a chevron, the one being read open (a line marks the section in view), one Expand all / Collapse all switch. Beside the content on a wide screen (sticky),
 * behind an "On this page" button below 1024px.
 */
export default function GuideToc({ groups }: { groups: TocGroup[] }) {
  const ids = useMemo(() => groups.flatMap((g) => [g.id, ...g.items.map((i) => i.id)]), [groups]);
  const [current, setCurrent] = useState(ids[0]);
  const [shut, setShut] = useState<ReadonlySet<string>>(new Set());
  const [sheet, setSheet] = useState(false);

  // Scroll-spy: the last section whose top has passed the upper part of the window is the one being read.
  useEffect(() => {
    let frame = 0;
    const run = () => {
      frame = 0;
      let now = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 120) now = id;
      }
      setCurrent(now);
    };
    // At most once per frame, however many scroll events arrive.
    const on = () => {
      if (!frame) frame = requestAnimationFrame(run);
    };
    run();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      cancelAnimationFrame(frame);
    };
  }, [ids]);

  const groupOf = (id: string) => groups.find((g) => g.id === id || g.items.some((i) => i.id === id))?.id;
  const reading = groupOf(current);
  const isOpen = (g: string) => g === reading || !shut.has(g);
  const toggle = (g: string) => setShut((s) => { const n = new Set(s); if (!n.delete(g)) n.add(g); return n; });

  const list = (
    <nav aria-label="Contents" className="flex flex-col gap-2 text-sm">
      <div className="flex justify-end px-1">
        {/* One switch: "Collapse all" while any group is open, "Expand all" once all are shut (the group being read stays open). */}
        {groups.some((g) => g.items.length > 0 && g.id !== reading && !shut.has(g.id)) ? (
          <button type="button" onClick={() => setShut(new Set(groups.filter((g) => g.id !== reading).map((g) => g.id)))} className="text-xs font-medium text-muted transition-colors hover:text-accent">Collapse all</button>
        ) : (
          <button type="button" onClick={() => setShut(new Set())} className="text-xs font-medium text-muted transition-colors hover:text-accent">Expand all</button>
        )}
      </div>
      <ul className="flex flex-col gap-1">
        {groups.map((g) => (
          <li key={g.id}>
            <div className="flex items-center rounded-lg transition-colors hover:bg-hover">
              <button
                type="button"
                onClick={() => { goTo(g.id); setSheet(false); }}
                aria-current={current === g.id ? "location" : undefined}
                className={`min-w-0 flex-1 truncate px-2 py-2 text-left text-[13px] font-semibold uppercase tracking-wide transition-colors ${reading === g.id ? "text-accent" : "text-foreground/70"}`}
              >
                {g.label}
              </button>
              {g.items.length > 0 && (
                <button type="button" onClick={() => toggle(g.id)} aria-expanded={isOpen(g.id)} aria-label={`${isOpen(g.id) ? "Fold" : "Open"} ${g.label}`} className="flex items-center gap-1.5 px-2 py-2 text-xs text-muted">
                  <span className="rounded-full bg-hover px-2 py-0.5 tabular-nums">{g.items.length}</span>
                  <ChevronDownIcon width={12} height={12} className={`transition-transform duration-150 ${isOpen(g.id) ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>
            {isOpen(g.id) && g.items.length > 0 && (
              <ul className="ml-3 mt-0.5 flex flex-col border-l border-border">
                {g.items.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => { goTo(i.id); setSheet(false); }}
                      aria-current={current === i.id ? "location" : undefined}
                      className={`-ml-px w-full border-l-2 py-1.5 pl-3 pr-2 text-left text-[13px] transition-colors ${current === i.id ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:border-border hover:text-foreground"}`}
                    >
                      {i.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <>
      <aside className="sticky top-[var(--guide-top,1rem)] hidden max-h-[calc(100dvh-var(--guide-top,1rem)-1rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-3 lg:block">{list}</aside>
      <div className="lg:hidden">
        <button type="button" onClick={() => setSheet((s) => !s)} aria-expanded={sheet} className="btn btn-secondary">
          <ListIcon width={16} height={16} /> On this page
          <ChevronDownIcon width={14} height={14} className={`transition-transform duration-150 ${sheet ? "rotate-180" : ""}`} />
        </button>
        {sheet && <div className="mt-2 rounded-2xl border border-border bg-surface p-3">{list}</div>}
      </div>
    </>
  );
}
