"use client";

import ModalClose from "@/components/ui/ModalClose";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";

/**
 * A compact create form that floats at the top of a conversation (the comment section of a task or Subtask): the conversation stays behind, dimmed, and the form is separate from the
 * message box. Save runs `onSubmit` (false keeps the form open); Cancel or Escape closes it without saving. The parent must be `relative`.
 */
export default function FloatingFormPanel({ label, subtitle, submitLabel, canSubmit, onSubmit, onClose, children }: { label: string; subtitle: string; submitLabel: string; canSubmit: boolean; onSubmit: () => Promise<unknown>; onClose: () => void; children: ReactNode }) {
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
    ref.current?.querySelector<HTMLInputElement>("input")?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <>
      {/* The conversation stays behind, dimmed, so the form stands out from it. */}
      <div aria-hidden="true" className="absolute inset-0 z-10 rounded-2xl bg-foreground/10 backdrop-blur-[1px]" />
      <form
        ref={ref}
        aria-label={label}
        onSubmit={async (e) => {
          e.preventDefault();
          if (saving || !canSubmit) return;
          setSaving(true);
          await onSubmit();
          setSaving(false);
        }}
        className="anim-menu-in absolute inset-x-3 top-3 z-20 flex max-h-[min(36rem,calc(100dvh-6rem))] flex-col overflow-hidden rounded-2xl border border-accent/40 bg-surface shadow-modal ring-4 ring-accent/10"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border bg-accent-soft/50 px-4 py-2.5">
          <p className="text-sm font-semibold">{label} <span className="font-normal text-muted">· {subtitle}</span></p>
          <ModalClose onClick={onClose} />
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">{children}</div>
        <footer className="flex justify-end gap-2 border-t border-border bg-background/60 px-4 py-2.5">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-border bg-surface px-4 text-sm hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"><CloseIcon width={14} height={14} className="mr-1.5 inline-block shrink-0 align-[-2px]" aria-hidden="true" />Cancel</button>
          <button type="submit" disabled={!canSubmit || saving} className="btn-brand h-9 rounded-lg px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60">{!saving && <CheckIcon width={14} height={14} className="mr-1.5 inline-block shrink-0 align-[-2px]" aria-hidden="true" />}{saving ? "Saving…" : submitLabel}</button>
        </footer>
      </form>
    </>
  );
}
