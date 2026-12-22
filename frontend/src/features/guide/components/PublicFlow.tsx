"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import type { GalleryItem } from "@/components/ui/ImageGallery";
import { FLOWS, type Step } from "../flows";
import { imageFor } from "../pages";
import FlowChart from "./FlowChart";
import { GuideGallery } from "./GuideGallery";
import { guideImage } from "../guideImage";

const no = () => false;
const member = FLOWS.find((f) => f.id === "member");
/** The pictures are chosen here and the page links dropped: this page is seen before signing in, so nothing on it leads into the app. */
const plain = (steps: readonly Step[]): Step[] => steps.map((s) => ({ ...s, image: s.image ?? (s.href ? imageFor("member", s.href) : undefined), href: undefined, branches: s.branches?.map((b) => ({ ...b, href: undefined })) }));
const picture = () => undefined;

/** The Team Member flow as a stand-alone page (no sign-in needed): the same staged charts as the Guide, so a new person can see how the work goes before they sign in. */
export default function PublicFlow() {
  const router = useRouter();
  // Esc goes back to the sign-in page (unless a picture is open: then Esc closes the picture, as usual).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("[role=dialog]")) return;
      router.push("/");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [router]);
  const stages = (member?.stages ?? []).map((st) => ({ ...st, steps: plain(st.steps) }));
  const items: GalleryItem[] = [];
  const seen = new Set<string>();
  for (const st of stages)
    for (const s of st.steps) {
      if (!s.image || seen.has(s.image)) continue;
      seen.add(s.image);
      items.push({ src: guideImage(s.image), name: s.title });
    }
  return (
    <div className="min-h-dvh px-4 pb-10 sm:px-5 lg:px-8">
      <header className="sticky top-0 z-30 -mx-4 border-b border-border bg-background/85 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-5 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <Logo variant="wordmark" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/" className="btn btn-sm" title="Back to sign in (press Esc)" aria-keyshortcuts="Escape">
            Back to sign in
            <kbd className="ml-1.5 hidden rounded border border-current/30 px-1.5 text-[11.5px] font-medium opacity-80 sm:inline">Esc</kbd>
          </Link>
        </div>
        </div>
      </header>
      <main className="mx-auto mt-6 flex max-w-6xl flex-col gap-8">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight">How the Team Member flow works</h1>
          <p className="mt-1 text-sm text-muted">{member?.intro} The pictures are of a demo copy with made-up people and tasks. Sign in to see your own.</p>
        </div>
        <GuideGallery items={items}>
          {stages.map((st, i) => (
            <section key={st.title} aria-label={st.title} className="flex flex-col gap-3">
              <div className="flex items-start gap-3 border-b border-border pb-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-accent text-xs font-semibold text-accent-foreground">{i + 1}</span>
                <div>
                  <h2 className="font-display text-base font-semibold leading-6">{st.title}</h2>
                  <p className="text-sm text-muted">{st.text}</p>
                </div>
              </div>
              <FlowChart steps={st.steps} label={`${st.title}: steps`} canOpen={no} imageFor={picture} />
            </section>
          ))}
        </GuideGallery>
      </main>
    </div>
  );
}
