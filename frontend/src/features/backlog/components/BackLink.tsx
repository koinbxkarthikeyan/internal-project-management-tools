"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon } from "@/components/ui/icons";

/**
 * "Back to ..." above a full-page view. With `fromHistory` it goes back to the page the person came from (a list row, a board card, a chat link), and only when there is none
 * (the page was opened on its own) does it follow `href`.
 */
export default function BackLink({ href, label, fromHistory = false }: { href: string; label: string; fromHistory?: boolean }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={fromHistory ? (e) => window.history.length > 1 && (e.preventDefault(), router.back()) : undefined}
      className="inline-flex w-fit items-center gap-1 rounded-lg text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
    >
      <ChevronLeftIcon width={16} height={16} /> {label}
    </Link>
  );
}
