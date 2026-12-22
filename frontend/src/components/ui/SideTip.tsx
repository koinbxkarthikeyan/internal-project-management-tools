"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { modalHost } from "@/lib/modalHost";

/**
 * A tooltip for a small icon: it opens at the right side of the element, centred on it (at its left side when there is no room on the right, so it never covers the element), so it never lands away from it as a tip that follows the pointer can. `props` go on the element
 * (hover and keyboard focus), `bubble` is rendered next to it.
 */
export function useSideTip(text: ReactNode) {
  const [at, setAt] = useState<{ left: number; right: number; y: number } | null>(null);
  const show = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ left: r.left, right: r.right, y: r.top + r.height / 2 });
  };
  const hide = () => setAt(null);
  const bubble =
    at && typeof document !== "undefined"
      ? createPortal(
          <div role="tooltip" style={{ ...(at.right + 8 + 160 <= window.innerWidth ? { left: at.right + 8 } : { right: window.innerWidth - at.left + 8 }), top: at.y }} className="pointer-events-none fixed z-[70] -translate-y-1/2 whitespace-nowrap rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs leading-snug text-foreground shadow-tip">
            {text}
          </div>,
          modalHost(),
        )
      : null;
  return { props: { onMouseEnter: show, onFocus: show, onMouseLeave: hide, onBlur: hide }, bubble };
}
