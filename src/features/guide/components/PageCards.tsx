"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, ChevronRightIcon } from "@/components/ui/icons";
import { FUNCTIONS } from "../functions";
import type { Variant } from "../pages";
import FlowChart from "./FlowChart";
import { GuideImage } from "./GuideGallery";

/** A "How it works" panel whose charts are built only once it is opened (closed, it costs almost nothing: there are many of them on the page). */
function Panel({ summary, children }: { summary: React.ReactNode; children: React.ReactNode }) {
  const [seen, setSeen] = useState(false);
  return (
    <details className="group border-t border-border" onToggle={(e) => e.currentTarget.open && setSeen(true)}>
      {summary}
      {seen && children}
    </details>
  );
}

const none = () => undefined;
const never = () => false;

/**
 * The pages as picture cards, one under another: the page's screen next to what it is for and the things to do on it, and under them a "How it works" part that opens to the
 * page's small functions, each as a short chart of pictured steps. The first picture opens full size in a new tab.
 */
export default function PageCards({ pages }: { pages: readonly { href: string; v: Variant }[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {pages.map(({ href, v }) => {
        const fns = FUNCTIONS[href] ?? [];
        return (
          <li key={href} className="card overflow-hidden [contain-intrinsic-size:auto_420px] [content-visibility:auto]">
            <div className="grid md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
              <GuideImage natural file={v.image} title={v.title} className="border-b border-border bg-background md:border-b-0 md:border-r md:self-start" />
              <div className="flex flex-col gap-1.5 p-4">
                <h3 className="text-base font-semibold">{v.title}</h3>
                <p className="text-[13px] text-muted">{v.text}</p>
                <ul className="flex list-disc flex-col gap-0.5 pl-5 text-[13px] marker:text-muted">
                  {v.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <Link href={href} className="mt-auto inline-flex items-center gap-1 pt-1 text-[13px] font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">
                  Open {v.title} <ArrowRightIcon width={14} height={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
            {fns.length > 0 && (
              <Panel
                summary={
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 text-[13px] font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                    <ChevronRightIcon width={16} height={16} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open:rotate-90" />
                    How it works
                    <span className="text-xs font-normal text-muted">
                      {fns.length} {fns.length === 1 ? "thing" : "things"} you can do here
                    </span>
                  </summary>
                }
              >
                <div className="flex flex-col gap-6 border-t border-border bg-background/50 p-4">
                  {fns.map((f) => (
                    <section key={f.title} aria-label={f.title} className="flex flex-col gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">{f.title}</h3>
                        <p className="text-sm text-muted">{f.text}</p>
                      </div>
                      <FlowChart steps={f.steps} label={`${f.title}: steps`} canOpen={never} imageFor={none} />
                    </section>
                  ))}
                </div>
              </Panel>
            )}
          </li>
        );
      })}
    </ul>
  );
}
