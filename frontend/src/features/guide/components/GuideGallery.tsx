"use client";

import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import ImageGallery, { type GalleryItem } from "@/components/ui/ImageGallery";
import { guideImage } from "../guideImage";

const OpenImage = createContext<(src: string, set?: readonly GalleryItem[]) => void>(() => undefined);

/** The pictures of what is on the Guide now, in reading order; a picture opens in the gallery at its place in that list, and the others are one step away. */
export function GuideGallery({ items, children }: { items: readonly GalleryItem[]; children: ReactNode }) {
  // A picture may name its own set (the steps of one workflow): the gallery then steps through only that set, else through every picture on the page.
  const [shown, setShown] = useState<{ list: readonly GalleryItem[]; at: number } | null>(null);
  const open = useCallback((src: string, set?: readonly GalleryItem[]) => {
    const list = set?.length ? set : items;
    setShown({ list, at: Math.max(0, list.findIndex((i) => i.src === src)) });
  }, [items]);
  return (
    <OpenImage.Provider value={open}>
      {children}
      {shown && shown.list.length > 0 && <ImageGallery items={shown.list} index={shown.at} onIndex={(at) => setShown({ ...shown, at })} onClose={() => setShown(null)} />}
    </OpenImage.Provider>
  );
}

/** The width below which the app uses its phone layout (the menu folds into a button). */
const PHONE = "(max-width: 1023px)";
const onPhone = (notify: () => void) => {
  const q = window.matchMedia(PHONE);
  q.addEventListener("change", notify);
  return () => q.removeEventListener("change", notify);
};
/** True on a screen narrow enough for the phone layout; false on the server and on a computer. */
export const useOnPhone = () => useSyncExternalStore(onPhone, () => window.matchMedia(PHONE).matches, () => false);

/** A guide picture that opens in the gallery when clicked (a button, so the keyboard reaches it). `file` is the name in /public/guide; the page shows its small copy (`-s`, 640px wide, about a third of the bytes) and the gallery opens the full one. */
export function GuideImage({ file, title, className = "", natural = false, set, phone = false }: { file: string; title: string; className?: string; /** The pictures the gallery steps through from this one (a workflow's steps); all the pictures of the page when left out. */ set?: readonly GalleryItem[]; /** Show the whole picture at its own proportions (the page cards) instead of a 2:1 strip. */ natural?: boolean; /** A picture of the phone screen: the only kind shown on a phone (the others are of the computer screen and are hidden there). */ phone?: boolean }) {
  const open = useContext(OpenImage);
  const onPhone = useOnPhone();
  if (onPhone && !phone) return null;
  return (
    <button type="button" onClick={() => open(guideImage(file), set)} aria-label={`${title}: view the picture larger`} className={`block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-accent ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={guideImage(file.replace(/\.webp$/, "-s.webp"))} alt={`${title}: the page`} loading="lazy" decoding="async" width={1360} height={820} className={`block w-full ${natural ? "h-auto" : "aspect-[2/1] object-cover object-top"}`} />
    </button>
  );
}
