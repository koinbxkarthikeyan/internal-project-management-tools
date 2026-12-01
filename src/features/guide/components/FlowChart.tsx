import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import type { Step } from "../flows";
import { GuideImage } from "./GuideGallery";

/**
 * A flow chart of numbered boxes, each with a picture of its page, joined by arrows. It wraps down the page (one box per row on a phone, two, then three as the chart gets wider)
 * so it never scrolls sideways; the arrow of the last box in a row is left out, the numbers carry on in the next row. A box can have side steps under it, joined to it by a short line.
 */
export default function FlowChart({ steps, label, canOpen, imageFor }: { steps: readonly Step[]; label: string; /** Whether the signed-in person may open a page; when not, the box says so instead of linking. */ canOpen: (href: string) => boolean; /** The picture for a page. */ imageFor: (href: string) => string | undefined }) {
  // Every box has a picture: its own, else its page's, else the one of the step before it (a step on the same screen, such as pressing Save).
  const pictures: (string | undefined)[] = [];
  steps.forEach((s, i) => pictures.push(s.image ?? (s.href ? imageFor(s.href) : undefined) ?? pictures[i - 1]));
  return (
    <div className="@container">
      <ol aria-label={label} className="grid grid-cols-1 gap-x-10 gap-y-7 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className="flex min-w-0 flex-col items-stretch gap-2 last:[&_.arrow]:hidden @xl:@max-4xl:[&:nth-child(2n)_.arrow]:hidden @4xl:@max-6xl:[&:nth-child(3n)_.arrow]:hidden @6xl:[&:nth-child(4n)_.arrow]:hidden"
          >
            <div className="relative">
              <Box step={s} n={i + 1} canOpen={canOpen} image={pictures[i]} />
              <ArrowRightIcon
                width={22}
                height={22}
                aria-hidden="true"
                className="arrow pointer-events-none absolute -bottom-[27px] left-1/2 -translate-x-1/2 rotate-90 text-muted @xl:-right-[31px] @xl:bottom-auto @xl:left-auto @xl:top-1/2 @xl:translate-x-0 @xl:-translate-y-1/2 @xl:rotate-0"
              />
            </div>
            {s.branches?.map((b) => (
              <div key={b.title} className="flex flex-col items-center gap-1">
                <span aria-hidden="true" className="h-3 w-px bg-border" />
                <div className="w-full rounded-xl border border-dashed border-border bg-surface p-3">
                  <p className="text-xs font-semibold">{b.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{b.text}</p>
                  {b.href && <Open href={b.href} canOpen={canOpen} />}
                </div>
              </div>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Box({ step, n, canOpen, image }: { step: Step; n: number; canOpen: (href: string) => boolean; image?: string }) {
  return (
    <div className="card flex h-full flex-col overflow-hidden">
      {image && (
        <GuideImage file={image} title={step.title} className="border-b border-border bg-background" />
      )}
      <div className="flex flex-1 flex-col p-3">
        <p className="flex items-center gap-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{n}</span>
          <span className="text-sm font-semibold">{step.title}</span>
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{step.text}</p>
        {step.href && <Open href={step.href} canOpen={canOpen} />}
      </div>
    </div>
  );
}

function Open({ href, canOpen }: { href: string; canOpen: (href: string) => boolean }) {
  if (!canOpen(href)) return <p className="mt-2 text-xs text-muted">Done by an Admin</p>;
  return (
    <Link href={href} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">
      Open page <ArrowRightIcon width={12} height={12} aria-hidden="true" />
    </Link>
  );
}
