"use client";

import { useState, type ReactNode } from "react";
import TabSwap from "@/components/ui/TabSwap";

/** The tabs of a level's page: the children first, then the item's own details. */
export default function LevelTabs({ tabs }: { tabs: readonly { key: string; label: string; content: ReactNode }[] }) {
  const [tab, setTab] = useState(tabs[0].key);
  const shown = tabs.find((t) => t.key === tab) ?? tabs[0];
  return (
    <section className="card flex flex-col gap-3 p-4 sm:p-5">
      <div role="tablist" className="flex gap-1 border-b border-border pb-1">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={t.key === shown.key} onClick={() => setTab(t.key)} className={`rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${t.key === shown.key ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-hover"}`}>{t.label}</button>
        ))}
      </div>
      <TabSwap id={shown.key}>{shown.content}</TabSwap>
    </section>
  );
}
