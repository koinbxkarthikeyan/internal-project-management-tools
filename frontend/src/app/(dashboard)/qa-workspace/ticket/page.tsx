import { Suspense } from "react";
import QaTicketPage from "@/features/backlog/components/QaTicketPage";

import type { Metadata } from "next";
export const metadata: Metadata = { title: "Subtask · QA Workspace" };

export default function Page() {
  return (
    <Suspense>
      <QaTicketPage />
    </Suspense>
  );
}
