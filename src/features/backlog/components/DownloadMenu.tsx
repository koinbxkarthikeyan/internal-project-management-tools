"use client";

import { useEffect, useId, useRef, useState } from "react";
import { UploadIcon } from "@/components/ui/icons";

export type DownloadOption = { key: string; title: string; note: string; disabled?: boolean; onSelect: () => void };

/** A "Download" button that opens a short list of what can be downloaded as Excel, each with a line saying what it holds. Esc or a click elsewhere closes it. */
export default function DownloadMenu({ options, busy }: { options: DownloadOption[]; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label="Download as Excel"
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 sm:px-4 text-sm font-semibold transition-colors hover:bg-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <UploadIcon width={16} height={16} className="rotate-180" />
        <span className="hidden sm:inline">{busy ? "Preparing…" : "Download"}</span>
      </button>
      {open && (
        <div id={id} role="menu" aria-label="Download as Excel" className="anim-fade-up absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-border bg-surface p-2 shadow-xl">
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Download as Excel</p>
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="menuitem"
              disabled={o.disabled}
              onClick={() => {
                setOpen(false);
                o.onSelect();
              }}
              className="flex w-full flex-col items-start rounded-xl px-3 py-2 text-left transition-colors hover:bg-hover focus-visible:bg-hover focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
            >
              <span className="text-sm font-semibold">{o.title}</span>
              <span className="text-xs text-muted">{o.note}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
