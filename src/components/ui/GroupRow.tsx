import type { CSSProperties } from "react";

// Each team keeps one colour (from its name), so a team looks the same on every page. Light tint, a solid edge and a dot: readable in the light and the dark theme.
const hueOf = (team: string) => (team === "No team" ? 45 : [...team.toLowerCase()].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 360);
const tint = (team: string) => {
  const h = hueOf(team);
  return { backgroundColor: `hsl(${h} 60% 50% / 0.09)`, boxShadow: `inset 3px 0 0 hsl(${h} 55% 48%)`, "--dot": `hsl(${h} 55% 48%)` } as CSSProperties;
};

function Label({ team, count }: { team: string; count: number }) {
  return (
    <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: "var(--dot)" }} />
      {team}
      <span className="rounded-full border border-border bg-surface px-2 text-[11px] font-medium normal-case tracking-normal tabular-nums text-muted">{count}</span>
    </span>
  );
}

/** The team's heading row inside a grouped table (a full-width row with the team's colour, its name and how many tasks it holds). */
export default function GroupRow({ team, count, colSpan }: { team: string; count: number; colSpan: number }) {
  return (
    <tr data-group-row style={tint(team)}>
      <td colSpan={colSpan} className="px-4 py-2">
        <Label team={team} count={count} />
      </td>
    </tr>
  );
}

/** The same heading for a list made of `<li>` rows. */
export function GroupItem({ team, count }: { team: string; count: number }) {
  return (
    <li data-group-row className="px-4 py-2" style={tint(team)}>
      <Label team={team} count={count} />
    </li>
  );
}
