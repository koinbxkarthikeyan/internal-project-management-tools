"use client";

import { useState } from "react";
import { TextAreaField } from "@/components/ui/FormControls";
import { CloseIcon } from "@/components/ui/icons";

/** The header button that starts sending work back (QA's way of returning it); the box it opens is `SendBackForm`, shown under the header. */
export function SendBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-500/50 px-3 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/10 focus-visible:outline-2 focus-visible:outline-accent dark:text-amber-300">
      <ReturnIcon /> Send back to developer
    </button>
  );
}

function ReturnIcon() {
  return <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0"><path d="M6 3L2.5 6.5 6 10M3 6.5h6.5a4 4 0 0 1 0 8H7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** A short box asking what needs fixing (required), then "Send back to developer". */
export function SendBackForm({ onSend, onClose }: { onSend: (reason: string) => Promise<void> | void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!reason.trim() || busy) return;
    setBusy(true);
    try {
      await onSend(reason.trim());
      onClose();
    } catch {
      // It was refused (the page already said why): the box stays open with what was typed.
    } finally {
      setBusy(false);
    }
  }
  return (
    <div role="group" aria-label="Send back to developer" className="flex w-full flex-col gap-3 card-inset p-3">
      <TextAreaField label="What needs fixing?" required value={reason} onChange={setReason} placeholder="What failed, and what to check again" />
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="h-8 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover disabled:opacity-60"><CloseIcon width={14} height={14} className="mr-1.5 inline-block shrink-0 align-[-2px]" aria-hidden="true" />Cancel</button>
        <button type="button" onClick={() => void send()} disabled={busy || !reason.trim()} title={!reason.trim() ? "Say what needs fixing first." : undefined} className="btn-brand h-8 rounded-lg px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Sending…" : "Send back to developer"}</button>
      </div>
    </div>
  );
}

/** Button and box together, for a panel with no header row to put the button in. */
export default function SendBack({ onSend }: { onSend: (reason: string) => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  return open ? <SendBackForm onSend={onSend} onClose={() => setOpen(false)} /> : <SendBackButton onClick={() => setOpen(true)} />;
}
