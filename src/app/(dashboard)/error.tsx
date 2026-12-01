"use client";

/** Shown when a page in the dashboard crashes while it renders: the same card as the "couldn't load" states, with a retry. */
export default function DashboardError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <section role="alert" className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-border bg-surface p-8 text-center">
      <h2 className="text-base font-semibold">Something went wrong</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">This page couldn&apos;t be shown. Your data is safe. Try again, and if it keeps happening, reload the page.</p>
      <button type="button" onClick={() => retry()} className="mt-4 rounded-xl btn-brand px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Try again
      </button>
    </section>
  );
}
