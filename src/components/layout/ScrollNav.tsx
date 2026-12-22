"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon } from "@/components/ui/icons";

const R = 20;
const C = 2 * Math.PI * R;

/**
 * The floating "back to top" button (bottom right): a round button with an up arrow inside a ring that fills as you scroll down the page. It appears after 240px of scroll
 * and is hidden while a window is open (rule in globals.css). Scrolling is smooth unless reduced motion is on.
 */
export default function ScrollNav() {
  const [progress, setProgress] = useState<number | null>(null);
  const frame = useRef(0);

  useEffect(() => {
    const read = () => {
      frame.current = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(window.scrollY > 240 && max > 0 ? Math.min(1, window.scrollY / max) : null);
    };
    const on = () => {
      if (!frame.current) frame.current = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  if (progress === null) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      aria-label="Scroll to top"
      title="Scroll to top"
      className="scroll-nav fixed bottom-5 right-5 z-40 flex size-11 items-center justify-center rounded-full bg-surface text-foreground shadow-menu transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 sm:size-12"
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="24" cy="24" r={R} fill="none" strokeWidth="3" className="stroke-border" />
        <circle cx="24" cy="24" r={R} fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-accent" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
      </svg>
      <ArrowUpIcon width={18} height={18} strokeWidth={2.5} />
    </button>
  );
}
