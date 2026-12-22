import type { GalleryItem } from "@/components/ui/ImageGallery";
import { guideImage } from "../guideImage";
import { MOBILE_INTRO, type MobileStep } from "../mobile";
import { GuideImage } from "./GuideGallery";

/** The phone view of the app: a row of phone-shaped pictures, each with what it shows. Pressing a picture opens it larger in the gallery. */
export default function MobileDoc({ steps }: { steps: readonly MobileStep[] }) {
  const set: GalleryItem[] = steps.map((s) => ({ src: guideImage(s.image), name: `On a phone: ${s.title}` }));
  return (
    <>
      <p className="-mt-3 max-w-prose text-sm text-muted">{MOBILE_INTRO}</p>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-4">
        {steps.map((s, i) => (
          <li key={s.id} id={s.id} className="flex scroll-mt-4 flex-col gap-2.5">
            <GuideImage natural phone set={set} file={s.image} title={`On a phone: ${s.title}`} className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm" />
            <div className="flex gap-2.5">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{i + 1}</span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold leading-6">{s.title}</h3>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{s.text}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
