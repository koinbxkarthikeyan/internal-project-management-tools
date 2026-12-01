"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { usePagesStore } from "@/stores/pagesStore";
import { pageFor, usePageList } from "../pageList";

/** Mounted once in the app shell: loads the saved Pinned / Recent lists and records each page that is opened. */
export default function RecentPageTracker() {
  const pathname = usePathname();
  const pages = usePageList();
  useEffect(() => usePagesStore.getState().load(), []);
  useEffect(() => {
    const page = pageFor(pages, pathname);
    if (page) usePagesStore.getState().visit(page.href);
  }, [pathname, pages]);
  return null;
}
