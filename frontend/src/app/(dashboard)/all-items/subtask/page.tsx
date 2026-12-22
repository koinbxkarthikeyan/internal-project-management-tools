import { Suspense } from "react";
import SubtaskLevelPage from "@/features/backlog/components/SubtaskLevelPage";

import type { Metadata } from "next";
export const metadata: Metadata = { title: "Subtask · Backlog items" };

export default function Page() {
  // Which item is open is kept in the address (?id=), which needs a Suspense boundary.
  return (
    <Suspense>
      <SubtaskLevelPage />
    </Suspense>
  );
}
