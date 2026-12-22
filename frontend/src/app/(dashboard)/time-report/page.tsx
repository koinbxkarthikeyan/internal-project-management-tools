import type { Metadata } from "next";
import TimeReportPage from "@/features/timetracking/TimeReportPage";

export const metadata: Metadata = { title: "Time Report" };

export default function Page() {
  return <TimeReportPage />;
}
