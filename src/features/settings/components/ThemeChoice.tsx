"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "@/components/ui/icons";
import { useThemeStore, type ThemePreference } from "@/stores/themeStore";

const OPTIONS: { value: ThemePreference; label: string; icon: typeof SunIcon }[] = [
  { value: "light", label: "Light Mode", icon: SunIcon },
  { value: "dark", label: "Dark Mode", icon: MoonIcon },
  { value: "system", label: "System Default", icon: MonitorIcon },
];

/** APPEARANCE: a segmented control with Light Mode, Dark Mode and System Default. The chosen one is raised like a selected tab; the choice applies at once and is saved by the theme store. */
export default function ThemeChoice({ stacked = false }: { /** One option per line, each the full width (in a narrow column). */ stacked?: boolean }) {
  const preference = useThemeStore((s) => s.preference);
  return (
    <div className="flex flex-col gap-1.5">
      <p id="appearance-label" className="text-[11px] font-semibold uppercase tracking-wide text-muted">Appearance</p>
      <div role="radiogroup" aria-labelledby="appearance-label" className={`flex gap-1 rounded-xl border border-border bg-background/60 p-1 ${stacked ? "flex-col" : "flex-wrap"}`}>
        {OPTIONS.map(({ value, label, icon: Icon }) => {
          const on = preference === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => useThemeStore.getState().setPreference(value)}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                on ? "bg-surface font-medium text-foreground shadow-sm ring-1 ring-border" : "text-muted hover:text-foreground"
              }`}
            >
              <Icon width={16} height={16} className={on ? "text-accent" : ""} />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
