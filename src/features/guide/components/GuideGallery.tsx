"use client";

import { useEffect, useRef } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import CloseButton from "@/components/ui/CloseButton";

export type GalleryItem = { src: string; alt: string };

/**
 * The guide's screenshots, one at a time in a window over the page. Previous / Next wrap round, the arrow keys and Esc work, a swipe
 * moves on touch screens, and focus goes back to the picture that was clicked.
 */
export default function GuideGallery({ items, index, onIndex, onClose }: { items: GalleryItem[]; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const back = useRef<Element | null>(null);
  const touch = useRef<number | null>(null);
  const open = index !== null && items.length > 0;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      back.current = document.activeElement;
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const step = (by: number) => index !== null && onIndex((index + by + items.length) % items.length);
  const item = index !== null ? items[index] : undefined;

  return (
    <dialog
      ref={ref}
      aria-label="Screenshot"
      onClose={() => {
        onClose();
        if (back.current instanceof HTMLElement) back.current.focus();
      }}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowLeft") step(-1);
      }}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      }}
      className="fixed m-auto max-h-[92dvh] open:flex w-[min(72rem,calc(100vw-1rem))] max-w-none flex-col overflow-hidden rounded-2xl border border-border bg-surface p-0 text-foreground shadow-modal backdrop:bg-black/60"
    >
      {item && (
        <>
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2">
            <p className="min-w-0 truncate text-sm font-medium">{item.alt}</p>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-xs tabular-nums text-muted">{(index ?? 0) + 1} / {items.length}</span>
              <CloseButton onClick={() => ref.current?.close()} />
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-auto bg-background/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.src} alt={item.alt} className="mx-auto block h-auto max-w-full" />
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-border px-4 py-2">
            <button type="button" onClick={() => step(-1)} className="btn btn-secondary btn-sm"><ChevronLeftIcon width={14} height={14} /> Previous</button>
            <span className="hidden text-xs text-muted sm:inline">Use the arrow keys, or swipe</span>
            <button type="button" onClick={() => step(1)} className="btn btn-secondary btn-sm">Next <ChevronRightIcon width={14} height={14} /></button>
          </footer>
        </>
      )}
    </dialog>
  );
}
