import { Suspense } from "react";
import TicketLevelPage from "@/features/backlog/components/TicketLevelPage";

import type { Metadata } from "next";
export const metadata: Metadata = { title: "Ticket · Backlog items" };

export default function Page() {
  // Which item is open is kept in the address (?id=), which needs a Suspense boundary.
  return (
    <Suspense>
      <TicketLevelPage />
    </Suspense>
  );
}
