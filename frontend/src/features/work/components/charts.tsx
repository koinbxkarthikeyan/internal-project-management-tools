import type { ReactNode } from "react";

/**
 * The small chart pieces the work pages draw with (no chart library: plain SVG and bars). Every one reads its numbers from what it is given, names each value in a tooltip (`title`) and
 * prints the values it shows, so a chart can be read without hovering.
 */

export type Slice = { label: string; value: number; color: string };

/** A doughnut: each slice is an arc of a ring; the centre holds a short text. Nothing is drawn for a total of 0 except the empty ring. */
export function Donut({ slices, centre, sub, label }: { slices: readonly Slice[]; centre: string; sub?: string; label: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  let at = 0;
  return (
    <svg viewBox="0 0 42 42" role="img" aria-label={label} className="block size-28 shrink-0">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--border)" strokeWidth="6" />
      {total > 0 &&
        slices
          .filter((s) => s.value > 0)
          .map((s) => {
            const pct = (s.value / total) * 100;
            const arc = (
              <circle key={s.label} cx="21" cy="21" r="15.9155" fill="none" stroke={s.color} strokeWidth="6" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - at} className="transition-[stroke-dasharray] duration-300">
                <title>{`${s.label}: ${Math.round(s.value * 10) / 10} (${Math.round(pct)}%)`}</title>
              </circle>
            );
            at += pct;
            return arc;
          })}
      <text x="21" y="21.5" textAnchor="middle" className="fill-foreground text-[6.5px] font-semibold">
        {centre}
      </text>
      {sub && (
        <text x="21" y="27.2" textAnchor="middle" className="fill-muted text-[3.4px]">
          {sub}
        </text>
      )}
    </svg>
  );
}

/** A ring that fills as `value` reaches `max` (a progress indicator); `mark` draws a small tick at that point of the ring (where the person should be by now). */
export function Ring({ value, max, mark, color, centre, sub, label }: { value: number; max: number; mark?: number; color: string; centre: string; sub: string; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const tick = max > 0 && mark !== undefined ? Math.min(100, (mark / max) * 100) : undefined;
  const angle = tick === undefined ? 0 : (tick / 100) * 2 * Math.PI - Math.PI / 2;
  return (
    <svg viewBox="0 0 42 42" role="img" aria-label={label} className="block size-28 shrink-0">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--border)" strokeWidth="6" />
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset="25" className="transition-[stroke-dasharray] duration-300">
        <title>{label}</title>
      </circle>
      {tick !== undefined && (
        <line x1={21 + 12.5 * Math.cos(angle)} y1={21 + 12.5 * Math.sin(angle)} x2={21 + 19.5 * Math.cos(angle)} y2={21 + 19.5 * Math.sin(angle)} stroke="var(--foreground)" strokeWidth="0.9">
          <title>{`Expected so far: ${Math.round(mark! * 10) / 10}h`}</title>
        </line>
      )}
      <text x="21" y="21.5" textAnchor="middle" className="fill-foreground text-[7.5px] font-semibold">
        {centre}
      </text>
      <text x="21" y="27.4" textAnchor="middle" className="fill-muted text-[3.4px]">
        {sub}
      </text>
    </svg>
  );
}

/** The legend of a doughnut: a colour square, the name and the value. */
export function Legend({ slices, format }: { slices: readonly Slice[]; format: (n: number) => string }) {
  return (
    <ul className="flex min-w-0 flex-col gap-1 text-[13px]">
      {slices.map((s) => (
        <li key={s.label} className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
          <span className="min-w-0 flex-1 truncate">{s.label}</span>
          <span className="font-mono text-xs font-semibold tabular-nums">{format(s.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bars: a name, a bar as long as its value against the biggest, and the value. */
export function HBars({ rows, format }: { rows: readonly { label: string; value: number; color: string }[]; format: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-2.5 text-[13px]" title={`${r.label}: ${format(r.value)}`}>
          <span className="truncate">{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-hover">
            <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${max > 0 ? (r.value / max) * 100 : 0}%`, backgroundColor: r.color }} />
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Stacked bars: for each row the first part (the chosen person) and the second (everyone else), each against the biggest total, with both values written. */
export function StackBars({ rows, aLabel, bLabel, aColor, format }: { rows: readonly { label: string; a: number; b: number }[]; aLabel: string; bLabel: string; aColor: string; format: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.a + r.b), 0);
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)] items-center gap-2.5 text-[13px]" title={`${r.label}: ${aLabel} ${format(r.a)}, ${bLabel} ${format(r.b)}`}>
            <span className="truncate">{r.label}</span>
            <span className="flex flex-col gap-1">
              <span className="flex h-2 overflow-hidden rounded-full bg-hover">
                <span className="h-full transition-[width] duration-300" style={{ width: `${max > 0 ? (r.a / max) * 100 : 0}%`, backgroundColor: aColor }} />
                <span className="h-full bg-muted/40 transition-[width] duration-300" style={{ width: `${max > 0 ? (r.b / max) * 100 : 0}%` }} />
              </span>
              <span className="font-mono text-[11.5px] tabular-nums text-muted">
                {format(r.a)} · {format(r.b)}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ backgroundColor: aColor }} />
          {aLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-muted/40" />
          {bLabel}
        </span>
      </p>
    </div>
  );
}

/** A line over days: one point per day, an area under it, a dashed line for a reference value (the planned hours of a day), and the first, middle and last day written under it. */
export function LineChart({ points, reference, referenceLabel, format, label, color }: { points: readonly { key: string; text: string; value: number }[]; reference?: number; referenceLabel?: string; format: (n: number) => string; label: string; color: string }): ReactNode {
  const W = 340;
  const H = 128;
  const L = 30;
  const R = 8;
  const T = 10;
  const B = 20;
  const top = Math.max(1, ...points.map((p) => p.value), reference ?? 0);
  const x = (i: number) => (points.length <= 1 ? L + (W - L - R) / 2 : L + (i / (points.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const ticks = [0, top / 2, top];
  const named = new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto max-h-40 w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" />
          <text x={L - 5} y={y(t) + 3} textAnchor="end" className="fill-muted text-[11.5px]">
            {format(t)}
          </text>
        </g>
      ))}
      {reference !== undefined && reference > 0 && (
        <g>
          <line x1={L} x2={W - R} y1={y(reference)} y2={y(reference)} stroke="var(--foreground)" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="4 3">
            <title>{`${referenceLabel ?? "Planned"}: ${format(reference)}`}</title>
          </line>
        </g>
      )}
      {points.length > 1 && <path d={`${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={color} fillOpacity="0.12" />}
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={p.key} cx={x(i)} cy={y(p.value)} r={p.value > 0 ? 3.2 : 2} fill={p.value > 0 ? color : "var(--surface)"} stroke={color} strokeWidth="1.5">
          <title>{`${p.text}: ${format(p.value)}`}</title>
        </circle>
      ))}
      {points.map((p, i) =>
        named.has(i) ? (
          <text key={`l${p.key}`} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} className="fill-muted text-[11.5px]">
            {p.text}
          </text>
        ) : null,
      )}
    </svg>
  );
}
