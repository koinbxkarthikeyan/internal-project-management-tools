"use client";

import { useCallback, useEffect, useRef, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import ModalClose from "@/components/ui/ModalClose";

/** One picture of a gallery: where it is, its name, and a short line under the name (a size, a step). */
export type GalleryItem = { src: string; name: string; caption?: string };

const SWIPE_PX = 50;

/**
 * A picture over the page, centred and uncropped (`object-contain`), with its name and "2 / 8" on top, a Previous and a Next button on the two sides (outside the picture) and a Close
 * button. ← and → step through the pictures (the last goes on to the first and the first back to the last), Esc closes it, and so does a click or tap outside the picture; a swipe left or
 * right steps on a phone. The page behind does not scroll while it is open, and the focus returns to what opened it. The list and the shown position belong to the caller (`index`, `onIndex`).
 */
export default function ImageGallery({ items, index, onIndex, onClose }: { items: readonly GalleryItem[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const n = items.length;
  const at = Math.min(Math.max(index, 0), Math.max(n - 1, 0));
  const item = items[at];
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(0); // when a finger last moved across the screen: a swipe is never a click outside
  const go = useCallback((step: number) => n > 1 && onIndex((at + step + n) % n), [at, n, onIndex]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [go, onClose]);

  // The page behind stays still while the gallery is open, and the focus goes back where it was.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  // The two pictures next to this one are loaded ahead, so a step shows at once.
  useEffect(() => {
    if (n < 2) return;
    for (const step of [1, -1]) new Image().src = items[(at + step + n) % n].src;
  }, [at, n, items]);

  if (!item || typeof document === "undefined") return null;

  const start = (e: TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const end = (e: TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) dragged.current = Date.now();
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };
  const outside = (e: { target: EventTarget; currentTarget: EventTarget }) => e.target === e.currentTarget && Date.now() - dragged.current > 600 && onClose();
  const arrow = "grid size-9 shrink-0 place-items-center self-center rounded-full bg-white/10 text-white transition-[background-color,transform] duration-150 hover:bg-white/25 active:scale-95 focus-visible:outline-2 focus-visible:outline-white sm:size-12";

  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${item.name}${n > 1 ? `, picture ${at + 1} of ${n}` : ""}`} className="fixed inset-0 z-[90] flex flex-col overscroll-contain bg-black/85 outline-none backdrop-blur-sm [touch-action:pan-y]" onMouseDown={outside}>
      <header className="flex items-center gap-3 px-3 py-2.5 text-white sm:px-5" onMouseDown={outside}>
        <p className="min-w-0 flex-1 truncate text-sm font-medium">
          {item.name}
          {item.caption && <span className="ml-2 font-normal text-white/60">{item.caption}</span>}
        </p>
        {n > 1 && (
          <span aria-live="polite" className="text-sm tabular-nums text-white/70">
            {at + 1} / {n}
          </span>
        )}
        <span className="[&_button]:text-white/80 [&_button:hover]:bg-white/15 [&_button:hover]:text-white">
          <ModalClose onClick={onClose} />
        </span>
      </header>
      <div className="flex min-h-0 flex-1 gap-1.5 px-1.5 pb-3 sm:gap-4 sm:px-4 sm:pb-5" onMouseDown={outside} onTouchStart={start} onTouchEnd={end}>
        {n > 1 ? (
          <button type="button" onClick={() => go(-1)} aria-label="Previous picture" className={arrow}>
            <ChevronLeftIcon width={20} height={20} />
          </button>
        ) : (
          <span className="w-0 sm:w-12" aria-hidden="true" />
        )}
        <div className="flex min-w-0 flex-1 items-center justify-center" onMouseDown={outside}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={item.src} src={item.src} alt={item.name} draggable={false} className="max-h-full max-w-full select-none rounded-lg bg-white object-contain shadow-2xl" style={{ animation: "fade-in 160ms var(--ease-standard)" }} />
        </div>
        {n > 1 ? (
          <button type="button" onClick={() => go(1)} aria-label="Next picture" className={arrow}>
            <ChevronRightIcon width={20} height={20} />
          </button>
        ) : (
          <span className="w-0 sm:w-12" aria-hidden="true" />
        )}
      </div>
    </div>,
    document.body,
  );
}
