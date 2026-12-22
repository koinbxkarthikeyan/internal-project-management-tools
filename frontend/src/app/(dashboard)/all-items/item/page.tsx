import { Suspense } from "react";
import BacklogLevelPage from "@/features/backlog/components/BacklogLevelPage";

import type { Metadata } from "next";
export const metadata: Metadata = { title: "Backlog item · Backlog items" };

export default function Page() {
  // Which item is open is kept in the address (?id=), which needs a Suspense boundary.
  return (
    <Suspense>
      <BacklogLevelPage />
    </Suspense>
  );
}
