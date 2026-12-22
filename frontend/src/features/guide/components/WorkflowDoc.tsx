import type { GalleryItem } from "@/components/ui/ImageGallery";
import { guideImage } from "../guideImage";
import type { Audience, Workflow } from "../workflows";
import { GuideImage } from "./GuideGallery";

/**
 * One workflow written out: where to go and who can do it, the numbered steps (each with its screenshot beside it, the buttons and fields numbered in red), then what happens,
 * what to do next and the notes for the viewer. Clicking a screenshot opens it in the gallery.
 */
export default function WorkflowDoc({ w, viewer }: { w: Workflow; viewer: Audience }) {
  const steps = w.steps.filter((s) => !s.for || s.for.includes(viewer));
  // Opening a step's picture lets the viewer move left and right through this workflow's step pictures only.
  const set: GalleryItem[] = steps.filter((s) => s.image).map((s) => ({ src: guideImage(s.image!), name: `${w.title}: ${s.title}` }));
  const notes = w.notes.filter((n) => n.for.includes(viewer));
  const where = typeof w.where === "string" ? w.where : w.where[viewer];
  return (
    <article id={w.id} aria-labelledby={`${w.id}-title`} className="scroll-mt-4 border-t border-border pt-5 [contain-intrinsic-size:auto_700px] [content-visibility:auto]">
      <h3 id={`${w.id}-title`} className="text-lg font-semibold leading-snug">{w.title}</h3>
      <p className="mt-2 text-sm">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">Where </span>
        {where}
      </p>

      <ol className="mt-4 flex flex-col gap-4">
        {steps.map((s, i) => (
          <li key={s.title} className={s.image ? "grid gap-2.5 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] md:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]" : ""}>
            <div className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-6">{s.title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{s.text}</p>
              </div>
            </div>
            {s.image && <GuideImage natural set={set} file={s.image} title={`${w.title}: ${s.title}`} className="overflow-hidden rounded-lg border border-border bg-background md:self-start" />}
          </li>
        ))}
      </ol>

      <div className="mt-4 grid gap-2.5 md:grid-cols-2">
        <section aria-label="What happens" className="rounded-lg border border-border bg-surface px-3 py-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">What happens</h4>
          <p className="mt-0.5 text-[13px] leading-relaxed">{w.result}</p>
        </section>
        {w.next && (
          <section aria-label="Next step" className="rounded-lg border border-border bg-surface px-3 py-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Next step</h4>
            <p className="mt-0.5 text-[13px] leading-relaxed">{w.next}</p>
          </section>
        )}
      </div>

      {notes.length > 0 && (
        <section aria-label="For you" className="mt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">For you</h4>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-muted">
            {notes.map((n) => (
              <li key={n.text}>{n.text}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
