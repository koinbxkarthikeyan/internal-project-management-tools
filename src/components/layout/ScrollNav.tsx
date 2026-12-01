"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronUpIcon } from "@/components/ui/icons";

const SHOW_AFTER_PX = 240; // the button appears once the page is scrolled down this far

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

  useEffect(() => {
    const update = () => {
      frame.current = 0;
      setShown(window.scrollY > SHOW_AFTER_PX && !modalOpen());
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
      className={`group fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 grid size-10 place-items-center rounded-full bg-accent text-accent-foreground shadow-menu ring-1 ring-black/10 transition-[opacity,transform,filter] duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:size-11 ${shown ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
    >
      {/* A soft, slow blink of a ring round the button, so it is easy to find; it stops on hover and for people who asked for less motion. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-accent/40 motion-safe:[animation:ping_2s_cubic-bezier(0,0,0.2,1)_infinite] motion-safe:group-hover:[animation-play-state:paused] motion-reduce:hidden" />
      <ChevronUpIcon width={22} height={22} strokeWidth={2.75} className="relative" />
    </button>
  );
}
