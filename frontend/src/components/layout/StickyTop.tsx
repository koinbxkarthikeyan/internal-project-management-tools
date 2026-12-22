import type { ReactNode } from "react";

/** Keeps what is inside at the top of the screen while the page scrolls (the Overview's banner, view tabs and page finder). On a phone it sticks just below the fixed top bar. It has the page's background so what scrolls under it does not show through. */
export default function StickyTop({ children }: { children: ReactNode }) {
  return <div className="sticky top-14 z-20 -mx-1 flex flex-col gap-3 bg-background px-1 pb-2 pt-1 lg:top-0">{children}</div>;
}
