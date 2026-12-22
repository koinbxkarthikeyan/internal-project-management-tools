import type { Metadata } from "next";
import Link from "next/link";
import ScrollNav from "@/components/layout/ScrollNav";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { LOGIN_PATH } from "@/constants/auth";
import GuidePage from "@/features/guide/components/GuidePage";

export const metadata: Metadata = { title: "How it works · Team Member flow" };

// Public, no sign-in needed: the Team Member workflow guide, reached from the sign-in page.
export default function Page() {
  return (
    <>
      {/* The bar stays at the top, so a heading the contents jump to must stop below it. */}
      <style>{"html{scroll-padding-top:5rem}"}</style>
    <div className="min-h-screen [--guide-top:5rem]">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6 lg:px-8">
        <Link href={LOGIN_PATH} aria-label="KoinBX sign in"><Logo variant="wordmark" /></Link>
        <div className="flex items-center gap-3">
          <Link href={LOGIN_PATH} className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">
            <ChevronLeftIcon width={14} height={14} />
            Back to sign in
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="px-4 pb-8 pt-5 sm:px-6 lg:px-8">
        <GuidePage publicView />
      </main>
      <ScrollNav />
    </div>
    </>
  );
}
