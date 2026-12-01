import type { Metadata } from "next";
import PublicFlow from "@/features/guide/components/PublicFlow";

export const metadata: Metadata = { title: "How it works" };

// Open to everyone (no sign-in): the Team Member flow, linked from the sign-in page.
export default function Page() {
  return <PublicFlow />;
}
