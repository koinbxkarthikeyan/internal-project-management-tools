"use client";

import { UserIcon, UsersIcon } from "@/components/ui/icons";
import { useAuth } from "@/features/auth/hooks/useAuth";
import OverviewPage from "@/features/backlog/components/OverviewPage";
import { useQueryState } from "@/hooks/useQueryState";
import { useTabKeys } from "@/hooks/useTabKeys";
import PersonalOverviewPage from "./PersonalOverviewPage";

const TABS = [
  { id: "all", label: "Team", Icon: UsersIcon },
  { id: "mine", label: "Personal", Icon: UserIcon },
] as const;

/**
 * The Overview: a Super Admin and an enabled Admin get two tabs, the whole team's backlog (Team) and their own (Personal); everyone else has only their own.
 */
export default function OverviewEntry() {
  const { restricted } = useAuth();
  const [view, setView] = useQueryState<"all" | "mine">("view", ["all", "mine"], "all");
  useTabKeys(TABS.map((t) => ({ id: t.id })), (id) => setView(id as "all" | "mine"), { enabled: !restricted });
  if (restricted) return <PersonalOverviewPage />;
  const tabs = (
    <div role="group" aria-label="Overview view" className="inline-flex w-fit gap-2">
      {TABS.map((t) => {
        const on = view === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => setView(t.id)}
            className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              on ? "border-accent bg-accent-soft text-accent" : "border-border bg-surface text-muted hover:bg-hover hover:text-foreground"
            }`}
          >
            <span aria-hidden className={`flex size-7 items-center justify-center rounded-full transition-colors ${on ? "bg-accent text-white" : "bg-hover text-foreground"}`}>
              <t.Icon width={14} height={14} />
            </span>
            {t.label}
          </button>
        );
      })}
    </div>
  );
  // The tabs sit in the page header, beside the "Overview" title.
  return view === "mine" ? <PersonalOverviewPage tabs={tabs} /> : <OverviewPage tabs={tabs} />;
}
