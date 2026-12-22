"use client";

import { useEffect } from "react";

/**
 * Makes every scrolling table or list (`.table-scroll`) end at the bottom of the screen, so its own scroll bar uses all the height there is instead of stopping short of it.
 * It measures each one from its top to the bottom of the window and sets `--fit-h` on it; globals.css uses that as the table's maximum height (with at least 10 rows).
 * Measured again when the window is resized and when the page's content changes.
 */
export default function TableFit() {
  useEffect(() => {
    const fit = () => {
      for (const el of document.querySelectorAll<HTMLElement>(".table-scroll")) {
        const top = el.getBoundingClientRect().top + window.scrollY;
        el.style.setProperty("--fit-h", `${Math.max(160, Math.floor(window.innerHeight - top - 24))}px`);
      }
    };
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    fit();
    window.addEventListener("resize", later);
    const watch = new MutationObserver(later);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", later); watch.disconnect(); };
  }, []);
  return null;
}
