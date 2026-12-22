"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon } from "@/components/ui/icons";

const SHOW_AFTER_PX = 240; // the button appears once the page is scrolled down this far
const RING_R = 20; // radius of the progress ring (in a 44-unit box)
const RING_LEN = 2 * Math.PI * RING_R;

/** Whether a modal (a native dialog, or a custom one marked aria-modal) is open: the button steps aside for it. */
const modalOpen = () => !!document.querySelector("dialog[open], [role=dialog][aria-modal=true]");

/**
 * One floating "back to top" button for every page, in the bottom-right corner. It appears after the page is scrolled down a little and is hidden at the top (and while a modal is open).
 * The page scrolls on the window here (tables and lists scroll inside their own boxes, which this does not touch). The position is read once per frame at most, and the state only
 * changes when it flips, so scrolling does not re-render anything.
 */
export default function ScrollNav() {
  const [shown, setShown] = useState(false);
  const frame = useRef(0);
  const ring = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const update = () => {
      frame.current = 0;
      setShown(window.scrollY > SHOW_AFTER_PX && !modalOpen());
      // The ring fills as the page is read: written straight to the element, so scrolling re-renders nothing.
      const room = document.documentElement.scrollHeight - window.innerHeight;
      const done = room > 0 ? Math.min(1, Math.max(0, window.scrollY / room)) : 0;
      ring.current?.setAttribute("stroke-dashoffset", String(RING_LEN * (1 - done)));
    };
    const schedule = () => {
      if (!frame.current) frame.current = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    // Dialogs open and close: noticed here.
    const watch = new MutationObserver(schedule);
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "aria-modal"] });
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = 0; // (a run that is started again, as React does in development, must be able to schedule)
      window.removeEventListener("scroll", schedule);
      watch.disconnect();
    };
  }, []);

  const top = () => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      onClick={top}
      aria-label="Scroll to top"
      title="Scroll to top"
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      className={`group fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 grid size-11 place-items-center rounded-full bg-surface text-foreground shadow-menu transition-[opacity,transform] duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${shown ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
    >
      {/* The track and the progress ring; the ring starts at the top and fills clockwise. */}
      <svg aria-hidden="true" viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle cx="22" cy="22" r={RING_R} fill="none" strokeWidth="2.5" className="stroke-border" />
        <circle ref={ring} cx="22" cy="22" r={RING_R} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={RING_LEN} strokeDashoffset={RING_LEN} className="stroke-accent" />
      </svg>
      <ArrowUpIcon width={20} height={20} strokeWidth={2.5} className="relative" />
    </button>
  );
}
