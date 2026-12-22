"use client";

import { useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import FilterBar, { FilterPill } from "@/components/ui/FilterBar";
import { useBacklog } from "../context/BacklogContext";
import { GROUP_OPTIONS, type GroupMode } from "../teamGroups";
import BacklogList from "./BacklogList";

export default function CompletedPage() {
  const { items } = useBacklog();
  const [group, setGroup] = useState<GroupMode>("");
  const completed = items.filter((i) => i.status === "Completed");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Done" description="Items that have been delivered." />
      <FilterBar activeCount={group ? 1 : 0} onClear={() => setGroup("")} label="Group delivered tasks">
        <FilterPill label="Group" value={group} onChange={(v) => setGroup(v as GroupMode)} options={GROUP_OPTIONS} />
      </FilterBar>
      <BacklogList items={completed} total={completed.length} groupBy={group} emptyTitle="No done items yet" emptyMessage="Items marked as Done will show up here." />
    </div>
  );
}
