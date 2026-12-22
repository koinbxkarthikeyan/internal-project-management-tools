"use client";

import { useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/lib/apiClient";
import { CloseIcon } from "@/components/ui/icons";

/** Asks before permanently deleting the ticked hidden tasks with its child Subtasks, comments and images. Nothing is removed until the red button is pressed. */
export default function RemoveHiddenDialog({ selected, onConfirm, onClose }: { selected: number; onConfirm: () => Promise<void>; onClose: () => void }) {
  const what = selected === 1 ? "the selected hidden task" : `the ${selected} selected hidden tasks`;
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function go() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      ref.current?.close();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.target === ref.current && !busy && ref.current?.close()}
      aria-label="Delete selected hidden tasks"
      className="modal-confirm p-4"
    >
      <h2 className="text-base font-semibold">Delete selected hidden tasks?</h2>
      <p className="mt-2 text-sm text-muted">
        This permanently deletes {what} together with their child Subtasks, comments and images. It can&apos;t be undone. Tasks in a closed sprint stay, as they can&apos;t be changed. To keep a task, use Unhide instead.
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={() => ref.current?.close()} disabled={busy} className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60"><CloseIcon width={14} height={14} className="mr-1.5 inline-block shrink-0 align-[-2px]" aria-hidden="true" />Cancel</button>
        <button type="button" onClick={() => void go()} disabled={busy} className="h-9 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-60">
          {busy ? "Deleting…" : `Delete selected (${selected})`}
        </button>
      </div>
    </dialog>
  );
}
