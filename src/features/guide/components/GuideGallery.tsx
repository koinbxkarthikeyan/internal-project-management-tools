"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import ImageGallery, { type GalleryItem } from "@/components/ui/ImageGallery";

const OpenImage = createContext<(src: string) => void>(() => undefined);

/** The pictures of what is on the Guide now, in reading order; a picture opens in the gallery at its place in that list, and the others are one step away. */
export function GuideGallery({ items, children }: { items: readonly GalleryItem[]; children: ReactNode }) {
  const [at, setAt] = useState<number | null>(null);
  const open = useCallback((src: string) => setAt(Math.max(0, items.findIndex((i) => i.src === src))), [items]);
  return (
    <OpenImage.Provider value={open}>
      {children}
      {at !== null && items.length > 0 && <ImageGallery items={items} index={at} onIndex={setAt} onClose={() => setAt(null)} />}
    </OpenImage.Provider>
  );
}

/** A guide picture that opens in the gallery when clicked (a button, so the keyboard reaches it). `file` is the name in /public/guide; the page shows its small copy (`-s`, 640px wide, about a third of the bytes) and the gallery opens the full one. */
export function GuideImage({ file, title, className = "", natural = false }: { file: string; title: string; className?: string; /** Show the whole picture at its own proportions (the page cards) instead of a 2:1 strip. */ natural?: boolean }) {
  const open = useContext(OpenImage);
  return (
    <button type="button" onClick={() => open(`/guide/${file}`)} aria-label={`${title}: view the picture larger`} className={`block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-accent ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/guide/${file.replace(/\.webp$/, "-s.webp")}`} alt={`${title}: the page`} loading="lazy" decoding="async" width={1360} height={820} className={`block w-full ${natural ? "h-auto" : "aspect-[2/1] object-cover object-top"}`} />
    </button>
  );
}
