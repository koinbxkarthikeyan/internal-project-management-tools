import Link from "next/link";
import { ChevronRightIcon } from "@/components/ui/icons";

type Crumb = { kind: "Backlog" | "Subtask" | "Ticket"; code?: string; /** Makes the crumb a link to that level. */ href?: string };

/** Where an item sits: Backlog → Subtask → Ticket, each as its kind and code (the last one is the current item). Earlier crumbs link back up when given an `href`. */
export default function Breadcrumb({ trail }: { trail: readonly Crumb[] }) {
  const shown = trail.filter((t) => t.code);
  if (shown.length < 1) return null;
  return (
    <nav aria-label="Where this sits" className="flex flex-wrap items-center gap-1 text-xs text-muted">
      {shown.map((t, i) => {
        const last = i === shown.length - 1;
        const body = (<><span>{t.kind}</span> <span className={`font-mono ${last ? "font-semibold text-foreground" : ""}`}>{t.code}</span></>);
        return (
          <span key={`${t.kind}${t.code}`} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronRightIcon width={11} height={11} aria-hidden="true" />}
            {t.href && !last ? <Link href={t.href} className="rounded hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">{body}</Link> : <span aria-current={last ? "page" : undefined}>{body}</span>}
          </span>
        );
      })}
    </nav>
  );
}
