import type { Popup } from "../problems";
import { GuideImage } from "./GuideGallery";

const CELL = "min-w-0 text-[11.5px] leading-snug";
const LABEL = "font-semibold text-muted @2xl:hidden";

/**
 * The windows that open over a page, as one compact table-like list: a small picture and the name, then when it opens, what it asks and its buttons side by side (one row each on a wide
 * page; on a narrow one each is a short card with the three labelled lines). A picture opens in the gallery.
 */
export default function PopupsDoc({ popups }: { popups: readonly Popup[] }) {
  return (
    <div className="@container">
      <div role="list" className="overflow-hidden rounded-xl border border-border bg-surface">
        <div aria-hidden="true" className="hidden grid-cols-[11rem_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.1fr)] gap-x-4 border-b border-border bg-hover px-3 py-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted @2xl:grid">
          <span>Window</span>
          <span>Opens when</span>
          <span>It asks</span>
          <span>Buttons</span>
        </div>
        {popups.map((p) => (
          <article key={p.id} role="listitem" className="grid gap-x-4 gap-y-1 border-b border-border/70 px-3 py-2 [contain-intrinsic-size:auto_96px] [content-visibility:auto] last:border-b-0 @2xl:grid-cols-[11rem_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex min-w-0 items-start gap-2.5">
              {p.image && (
                <div className="w-16 shrink-0 overflow-hidden rounded-md border border-border">
                  <GuideImage file={p.image} title={p.title} className="bg-background" />
                </div>
              )}
              <h3 className="text-[13px] font-semibold leading-snug">{p.title}</h3>
            </div>
            <p className={CELL}>
              <span className={LABEL}>Opens: </span>
              {p.when}
            </p>
            <p className={CELL}>
              <span className={LABEL}>Asks: </span>
              {p.asks}
            </p>
            <p className={CELL}>
              <span className={LABEL}>Buttons: </span>
              {p.buttons}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
