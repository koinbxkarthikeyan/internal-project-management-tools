"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode, SVGProps } from "react";
import {
  CheckCircleIcon,
  EyeIcon,
  ListIcon,
  OverviewIcon,
  OwnerIcon,
  SettingsIcon,
  SprintIcon,
  UploadIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { DisabledTip } from "@/components/ui/DisabledTip";
import RailTip from "@/components/ui/RailTip";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useBacklog } from "../context/BacklogContext";
import { BACKLOG_NAV_ITEMS, OWNERS_NAV_ITEM, type BacklogNavId } from "@/constants/backlog-sidebar";
import { NAV_ITEMS } from "@/constants/navigation";

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

const BACKLOG_ICONS: Record<BacklogNavId, IconType> = {
  overview: OverviewIcon,
  "all-items": ListIcon,
  "sprint-plan": SprintIcon,
  "ready-for-qa": EyeIcon,
  completed: CheckCircleIcon,
  "owners-sprints": OwnerIcon,
};

const WORKSPACE_ICONS: Record<string, IconType> = {
  "/owners-sprints": OwnerIcon,
  "/users": UsersIcon,
  "/bulk-upload": UploadIcon,
  "/settings": SettingsIcon,
};

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const itemClass = (active: boolean) =>
  `sb-item group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent ${
    active
      ? "bg-accent-soft font-medium text-accent"
      : "text-muted hover:bg-hover hover:text-foreground"
  }`;

function ActiveIndicator() {
  return (
    <span
      aria-hidden="true"
      className="anim-indicator absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent"
    />
  );
}

type BacklogNavigationProps = {
  /** Rendered between the Backlog group and the Manage group (Owners, Team Members, Bulk Upload). */
  between?: ReactNode;
};

export default function BacklogNavigation({ between }: BacklogNavigationProps) {
  const pathname = usePathname();
  const { status, items, itemsPaging, activeSprint } = useBacklog();
  const { isAdmin, restricted } = useAuth();
  // Manage: Owners (whoever sees the Backlog pages), then Team Members and Bulk Upload (admins).
  const workspaceItems = [...(restricted ? [] : [OWNERS_NAV_ITEM]), ...NAV_ITEMS.filter((item) => (item.href === "/users" || item.href === "/bulk-upload") && isAdmin)];
  const completed = items.filter((i) => i.status === "Done").length;
  const inQa = items.filter((i) => i.status === "Ready for QA" || i.status === "Testing").length;
  // The numbers in the menu are for the running sprint's tasks and the Backlog tasks (no planned, paused, closed or earlier sprints). Whether a list is empty (and so can't be opened)
  // is judged on every task, as before. Counts appear once the data has loaded; while only the first pages of All Items are loaded they wait for the full list.
  const mine = items.filter((i) => i.sprint === "Unplanned" || (!!activeSprint && i.sprint === activeSprint.name));
  const mineInQa = mine.filter((i) => i.status === "Ready for QA" || i.status === "Testing").length;
  const mineCompleted = mine.filter((i) => i.status === "Done").length;
  const mineActive = mine.length - mineCompleted; // finished tasks are not active work
  const everything: Partial<Record<BacklogNavId, number>> =
    status !== "ready" ? {} : itemsPaging.complete ? { overview: items.length - completed, "all-items": items.length, "ready-for-qa": inQa, completed } : { "all-items": itemsPaging.totalShown };
  const counts: Partial<Record<BacklogNavId, number>> =
    status === "ready" && itemsPaging.complete ? { overview: mineActive, "all-items": mineActive, "ready-for-qa": mineInQa, completed: mineCompleted } : {};

  return (
    <nav aria-label="Main" className="flex flex-col gap-2">
      <div className="sb-group">
        <p id="sidebar-backlog-nav" className="sb-label mb-2 px-3 font-display text-xs font-medium uppercase tracking-wide text-muted">
          Planning
        </p>
        <ul aria-labelledby="sidebar-backlog-nav" className="flex flex-col gap-1">
          {BACKLOG_NAV_ITEMS.map(({ id, label, href }) => {
            const count = counts[id];
            const Icon = BACKLOG_ICONS[id];
            const active = isActive(pathname, href);
            // An empty list can't be opened (the page you are on stays reachable).
            const disabled = !active && everything[id] === 0;
            const content = (
              <>
                <Icon className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span className="sb-label flex-1 truncate">{label}</span>
                {count !== undefined && (
                  <span
                    className={`sb-label rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      active ? "bg-accent font-semibold text-accent-foreground" : "bg-hover text-muted"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </>
            );
            return (
              <li key={id}>
                <RailTip label={label} off={disabled}>
                <DisabledTip reason={disabled && `There are no ${label.toLowerCase()} to show yet.`} className="block">
                {disabled ? (
                  <span aria-disabled="true" className={`${itemClass(false)} cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted`}>
                    {content}
                  </span>
                ) : (
                  <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} className={itemClass(active)}>
                    {active && <ActiveIndicator />}
                    {content}
                  </Link>
                )}
                </DisabledTip>
                </RailTip>
              </li>
            );
          })}
        </ul>
      </div>

      {between}

      {/* Only Users is listed here (Admins only); Dashboard, Projects and Settings keep their pages but have no menu item. */}
      {workspaceItems.length > 0 && (
      <div className="sb-group">
        <p className="sb-label mb-2 px-3 font-display text-xs font-medium uppercase tracking-wide text-muted">
          Manage
        </p>
        <ul className="flex flex-col gap-1">
          {workspaceItems.map(({ href, label }) => {
            const Icon = WORKSPACE_ICONS[href];
            const active = isActive(pathname, href);
            return (
              // Bulk Upload is a wide spreadsheet: it is left out of the menu on a phone and a tablet.
              <li key={href} className={href === "/bulk-upload" ? "max-lg:hidden" : undefined}>
                <RailTip label={label}>
                <Link
                  href={href}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={itemClass(active)}
                >
                  {active && <ActiveIndicator />}
                <Icon className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span className="sb-label truncate">{label}</span>
                </Link>
                </RailTip>
              </li>
            );
          })}
        </ul>
      </div>
      )}
    </nav>
  );
}
