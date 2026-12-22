import { ChevronRightIcon } from "@/components/ui/icons";
import type { ProblemGroup } from "../problems";
import { GuideImage } from "./GuideGallery";

/** Errors (red, nothing was saved) and warnings (yellow, something was left out), grouped by where they appear: the message as the app words it, why it appears and what to do. Each group is closed until the reader opens it, and opening one closes the one that was open (a shared `name`, so the browser does it); nothing (a contents link, a search, an address) opens one for them. */
export default function ProblemsDoc({ groups }: { groups: readonly ProblemGroup[] }) {
  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <details key={g.id} id={g.id} name="problems" className="group scroll-mt-4 rounded-xl border border-border">
          <summary className="flex cursor-pointer list-none items-start gap-2 rounded-xl px-3 py-2.5 hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon width={16} height={16} aria-hidden="true" className="mt-1 shrink-0 text-muted transition-transform group-open:rotate-90" />
            <span className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold leading-snug">{g.title}</h3>
              <p className="mt-0.5 text-sm text-muted">{g.text}</p>
            </span>
            <span className="mt-1 shrink-0 rounded-full bg-hover px-2 text-xs font-medium tabular-nums text-muted">{g.items.length}</span>
          </summary>
          <ul className="flex flex-col gap-2.5 border-t border-border p-3">
            {g.items.map((p) => (
              <li key={p.message} className="grid gap-2.5 rounded-xl border border-border bg-surface p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] md:gap-4">
                <div className="min-w-0">
                  <p className="flex items-start gap-2">
                    <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-px text-[11.5px] font-semibold uppercase tracking-wide ${p.kind === "error" ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200" : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"}`}>{p.kind === "error" ? "Error" : "Warning"}</span>
                    <span className="text-sm font-semibold leading-snug">&ldquo;{p.message}&rdquo;</span>
                  </p>
                  <dl className="mt-1.5 grid gap-x-3 gap-y-0.5 text-[13px] sm:grid-cols-[5.5rem_minmax(0,1fr)]">
                    <dt className="font-medium text-muted">Why</dt>
                    <dd>{p.why}</dd>
                    <dt className="font-medium text-muted">What to do</dt>
                    <dd>{p.fix}</dd>
                  </dl>
                </div>
                {p.image && <GuideImage natural file={p.image} title={p.message} className="self-start overflow-hidden rounded-lg border border-border bg-background" />}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
