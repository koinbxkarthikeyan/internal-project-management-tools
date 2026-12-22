"use client";

import { UserIcon, UsersIcon } from "@/components/ui/icons";
import TabSwap from "@/components/ui/TabSwap";
import { useAuth } from "@/features/auth/hooks/useAuth";
import OverviewPage from "@/features/backlog/components/OverviewPage";
import { useQueryState } from "@/hooks/useQueryState";
import { useTabKeys } from "@/hooks/useTabKeys";
import PersonalOverviewPage from "./PersonalOverviewPage";

const TABS = [
  { id: "all", label: "Team" },
  { id: "mine", label: "Personal" },
] as const;

/**
 * The Overview: a Super Admin and an enabled Admin get two tabs, the whole team's backlog (Team) and their own (Personal); everyone else has only their own.
 */
export default function OverviewEntry() {
  const { restricted } = useAuth();
  const [view, setView] = useQueryState<"all" | "mine">("view", ["all", "mine"], "all");
  useTabKeys(TABS.map((t) => ({ id: t.id })), (id) => setView(id as "all" | "mine"), { enabled: !restricted });
  if (restricted) return <PersonalOverviewPage />;
  // The same pill chips as the "Pick a person" row on Team Work Details: a round badge and a name, the chosen one outlined and tinted.
  const tabs = (
    <div role="group" aria-label="Overview view" className="flex flex-wrap gap-2">
      {TABS.map((t) => {
        const on = view === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => setView(t.id)}
            className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:bg-hover hover:text-foreground"}`}
          >
            <span className={`grid size-6 place-items-center rounded-full ${on ? "bg-accent text-accent-foreground" : "bg-hover text-foreground"}`}>
              {t.id === "all" ? <UsersIcon width={14} height={14} aria-hidden="true" /> : <UserIcon width={14} height={14} aria-hidden="true" />}
            </span>
            {t.label}
          </button>
        );
      })}
    </div>
  );
  // The tabs sit in the page header, beside the "Overview" title.
  return <TabSwap id={view}>{view === "mine" ? <PersonalOverviewPage tabs={tabs} /> : <OverviewPage tabs={tabs} />}</TabSwap>;
}
