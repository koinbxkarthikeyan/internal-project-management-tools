import type { ReactNode } from "react";
import { AlertCircleIcon, CheckCircleIcon, ClockIcon, ListIcon, UsersIcon } from "@/components/ui/icons";

type Props = {
  /** An admin sees the whole team; a member sees only their own, so the cards say "My". */
  team: boolean;
  total: number;
  /** The second card: how many people posted (team), or how many days you posted on. */
  second: { title: string; value: string; note?: string };
  completed: number;
  pending: number;
  /** What "pending" counts, e.g. "3 people · 5 days". */
  pendingNote: string;
  /** Time recorded by automatic time tracking in this period (the people shown), when it could be read. */
  tracked?: { value: string; note: string };
  loading: boolean;
};

function Card({ label, value, note, Icon, tone = "" }: { label: string; value: ReactNode; note?: string; Icon: typeof ClockIcon; tone?: string }) {
  return (
    <div className="card flex min-w-0 items-center gap-3 px-3.5 py-2.5">
      <span className={`hidden size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent sm:grid ${tone}`}><Icon width={16} height={16} /></span>
      <div className="min-w-0">
        <p className="text-[11.5px] font-semibold uppercase tracking-wide text-muted sm:truncate">{label}</p>
        <p className="flex items-baseline gap-1.5"><span className="text-lg font-semibold leading-6 tabular-nums">{value}</span>{note && <span className="min-w-0 text-[11.5px] text-muted sm:truncate">{note}</span>}</p>
      </div>
    </div>
  );
}

/** The four numbers on top of the timesheet: updates posted, who posted, completed updates and the updates still missing. */
export default function TimesheetSummary({ team, total, second, completed, pending, pendingNote, tracked, loading }: Props) {
  const dash = (v: ReactNode) => (loading ? "–" : v);
  return (
    <section aria-label="Timesheet summary" aria-busy={loading} className={`grid grid-cols-2 gap-2 ${tracked ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
      <Card label={team ? "Team updates" : "My updates"} value={dash(total)} note="daily work updates" Icon={ListIcon} />
      <Card label={second.title} value={dash(second.value)} note={second.note} Icon={UsersIcon} />
      <Card label="Completed" value={dash(completed)} note="updates marked Completed" Icon={CheckCircleIcon} tone="!bg-emerald-500/15 !text-emerald-600 dark:!text-emerald-400" />
      <Card label="Pending updates" value={dash(pending)} note={loading ? undefined : pendingNote} Icon={pending > 0 ? AlertCircleIcon : ClockIcon} tone={pending > 0 ? "!bg-amber-500/15 !text-amber-600 dark:!text-amber-400" : ""} />
      {tracked && <Card label="Tracked time" value={dash(tracked.value)} note={tracked.note} Icon={ClockIcon} />}
    </section>
  );
}
