import type { ProblemGroup } from "../problems";
import { GuideImage } from "./GuideGallery";

/** Errors (red, nothing was saved) and warnings (yellow, something was left out), grouped by where they appear: the message as the app words it, why it appears and what to do. */
export default function ProblemsDoc({ groups }: { groups: readonly ProblemGroup[] }) {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="scroll-mt-4 [contain-intrinsic-size:auto_600px] [content-visibility:auto]">
          <h3 id={`${g.id}-title`} className="text-lg font-semibold">{g.title}</h3>
          <p className="mt-0.5 text-sm text-muted">{g.text}</p>
          <ul className="mt-3 flex flex-col gap-2.5">
            {g.items.map((p) => (
              <li key={p.message} className="grid gap-2.5 rounded-xl border border-border bg-surface p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] md:gap-4">
                <div className="min-w-0">
                  <p className="flex items-start gap-2">
                    <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide ${p.kind === "error" ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200" : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"}`}>{p.kind === "error" ? "Error" : "Warning"}</span>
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
        </section>
      ))}
    </div>
  );
}
