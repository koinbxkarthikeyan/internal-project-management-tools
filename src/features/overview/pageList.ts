"use client";

import { useMemo } from "react";
import { BACKLOG_NAV_ITEMS } from "@/constants/backlog-sidebar";
import { MY_TASK_HREF, OVERVIEW_HREF, WORK_HREF, WORK_LOGGED_HREF, WORK_TEAM_HREF } from "@/constants/work";
import { useAuth } from "@/features/auth/hooks/useAuth";

export type PageLink = { href: string; label: string; group: "Backlog" | "Work" | "Workspace" | "Account" };

/** Every page this person can open (the same ones the sidebar offers them), for the page search, Pinned and Recent. */
export function usePageList(): PageLink[] {
  const { isAdmin, restricted } = useAuth();
  return useMemo(
    () => [
      ...(restricted ? [{ href: OVERVIEW_HREF, label: "My Overview", group: "Work" as const }] : BACKLOG_NAV_ITEMS.map((n) => ({ href: n.href, label: n.label, group: "Backlog" as const }))),
      { href: WORK_HREF, label: "Log Work Sprint", group: "Work" as const },
      ...(isAdmin ? [{ href: WORK_TEAM_HREF, label: "Team Work Details", group: "Work" as const }] : []),
      { href: WORK_LOGGED_HREF, label: "Your Logged Work", group: "Work" as const },
      { href: MY_TASK_HREF, label: "My Task", group: "Work" as const },
      ...(isAdmin ? [{ href: "/users", label: "Users", group: "Workspace" as const }, { href: "/bulk-upload", label: "Bulk upload", group: "Workspace" as const }] : []),
      { href: "/guide", label: "Workflow Guide", group: "Account" as const },
      { href: "/settings", label: "Settings", group: "Account" as const },
    ],
    [isAdmin, restricted],
  );
}

/** The page a path belongs to: the longest href that is the path or a parent of it. */
export const pageFor = (pages: readonly PageLink[], path: string) =>
  pages.filter((p) => path === p.href || path.startsWith(`${p.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
