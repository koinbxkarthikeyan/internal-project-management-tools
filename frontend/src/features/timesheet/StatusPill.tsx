import type { TimesheetStatus } from "@/types/timesheet";
import { STATUS_TONE } from "./utils";

/** A work status as a small coloured pill. */
export default function StatusPill({ status }: { status: TimesheetStatus }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[status]}`}>{status}</span>;
}
