"use client";

/**
 * The team filter above a list of people: "All teams" and one small chip per team; picking one narrows the list to that team ("" = every team). The chips are compact so the
 * row takes two lines at most in a dropdown; `scroll` keeps them on one line that scrolls sideways (for a narrow list in a table cell).
 */
export default function TeamChips({ teams, value, onChange, scroll = false }: { teams: readonly string[]; value: string; onChange: (team: string) => void; scroll?: boolean }) {
  if (teams.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Team"
      onWheel={scroll ? (e) => void (e.deltaY && (e.currentTarget.scrollLeft += e.deltaY)) : undefined}
      className={`flex shrink-0 gap-[3px] border-b border-border p-1 ${scroll ? "overflow-x-auto" : "flex-wrap"}`}
    >
      {["", ...teams].map((t) => (
        <button
          key={t || "all"}
          type="button"
          aria-pressed={value === t}
          title={t || "All teams"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(t)}
          className={`btn-inline shrink-0 whitespace-nowrap rounded-full border px-1.5 text-[11.5px] leading-[18px] [@media(pointer:coarse)]:min-h-7 [@media(pointer:coarse)]:px-2 focus-visible:outline-2 focus-visible:outline-accent ${value === t ? "border-accent bg-accent/10 font-medium text-accent" : "border-border text-muted hover:bg-hover"}`}
        >
          {t || "All"}
        </button>
      ))}
    </div>
  );
}
