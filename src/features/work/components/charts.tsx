import type { ReactNode } from "react";

/** The small charts of Team Work Details, drawn as plain SVG / HTML (no chart library). Each has a text label for screen readers. */
export type Slice = { label: string; value: number; color: string };

export function Legend({ items }: { items: { label: string; color: string; note?: string }[] }) {
  return (
    <ul className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: i.color }} />
          <span className="min-w-0 flex-1 truncate">{i.label}</span>
          {i.note && <span className="font-mono font-semibold tabular-nums">{i.note}</span>}
        </li>
      ))}
    </ul>
  );
}

const TRACK = "var(--hover)";

/** A ring with `value` (0 to 1) filled, and an optional tick at `mark` (e.g. what is expected so far). */
export function Ring({ value, mark, color, label, children }: { value: number; mark?: number; color: string; label: string; children?: ReactNode }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  const angle = mark === undefined ? null : Math.min(1, Math.max(0, mark)) * 2 * Math.PI - Math.PI / 2;
  return (
    <div className="relative h-28 w-28 shrink-0" role="img" aria-label={label}>
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="64" cy="64" r={r} fill="none" stroke={TRACK} strokeWidth="12" />
        <circle cx="64" cy="64" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${c * v} ${c}`} />
      </svg>
      {angle !== null && (
        <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <line x1={64 + (r - 9) * Math.cos(angle)} y1={64 + (r - 9) * Math.sin(angle)} x2={64 + (r + 9) * Math.cos(angle)} y2={64 + (r + 9) * Math.sin(angle)} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Parts of a whole as a donut. */
export function Donut({ data, label, children }: { data: Slice[]; label: string; children?: ReactNode }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + d.value, 0);
  let offset = 0;
  return (
    <div className="relative h-28 w-28 shrink-0" role="img" aria-label={label}>
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="64" cy="64" r={r} fill="none" stroke={TRACK} strokeWidth="18" />
        {total > 0 &&
          data.filter((d) => d.value > 0).map((d) => {
            const len = (d.value / total) * c;
            const el = <circle key={d.label} cx="64" cy="64" r={r} fill="none" stroke={d.color} strokeWidth="18" strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`} strokeDashoffset={-offset} />;
            offset += len;
            return el;
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Hours per day: a line with a dashed reference line (a planned day). */
export function LineChart({ points, reference, referenceLabel, label, color = "var(--accent)" }: { points: { x: string; y: number }[]; reference: number; referenceLabel: string; label: string; color?: string }) {
  const W = 320;
  const H = 150;
  const pad = { l: 24, r: 8, t: 10, b: 20 };
  const max = Math.max(reference, ...points.map((p) => p.y), 1) * 1.15;
  const x = (i: number) => pad.l + (points.length <= 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`).join(" ");
  const step = Math.max(1, Math.ceil(points.length / 6));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
      <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="var(--border)" />
      <line x1={pad.l} x2={W - pad.r} y1={y(reference / 2)} y2={y(reference / 2)} stroke="var(--border)" />
      <text x={pad.l - 4} y={y(reference / 2) + 3} textAnchor="end" fontSize="8" fill="currentColor" opacity="0.6">{reference / 2}h</text>
      <line x1={pad.l} x2={W - pad.r} y1={y(reference)} y2={y(reference)} stroke="var(--success)" strokeDasharray="4 4" />
      <text x={pad.l - 4} y={y(reference) + 3} textAnchor="end" fontSize="8" fill="var(--success)">{referenceLabel}</text>
      {points.length > 1 && <path d={`${path} L${x(points.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} fill={color} opacity="0.12" />}
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.x}>
          {p.y > 0 && <circle cx={x(i)} cy={y(p.y)} r="2.5" fill={color} />}
          {i % step === 0 && <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.6">{p.x}</text>}
        </g>
      ))}
      <text x={pad.l - 4} y={y(0) + 3} textAnchor="end" fontSize="8" fill="currentColor" opacity="0.6">0h</text>
    </svg>
  );
}

/** Horizontal bars with a label and the value at the end. */
export function HBars({ rows, label, format }: { rows: { label: string; value: number; color: string }[]; label: string; format: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 0.0001);
  return (
    <ul className="flex flex-col gap-2.5" aria-label={label}>
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3 text-xs">
          <span className="truncate" title={r.label}>{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full" style={{ background: TRACK }} aria-hidden="true">
            <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
          </span>
          <span className="font-mono font-semibold tabular-nums">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** One bar per group, split into coloured parts (e.g. this person and everyone else, per sprint). */
export function StackBars({ rows, label, format }: { rows: { label: string; parts: Slice[] }[]; label: string; format: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => r.parts.reduce((s, p) => s + p.value, 0)), 0.0001);
  return (
    <ul className="flex flex-col gap-2" aria-label={label}>
      {rows.map((r) => {
        const total = r.parts.reduce((s, p) => s + p.value, 0);
        return (
          <li key={r.label} className="text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate">{r.label}</span>
              <span className="shrink-0 tabular-nums text-muted">{format(total)}</span>
            </div>
            <div className="mt-0.5 flex h-2 overflow-hidden rounded-full" style={{ background: TRACK, width: `${(total / max) * 100}%`, minWidth: total > 0 ? "0.5rem" : 0 }} aria-hidden="true">
              {r.parts.map((p) => (
                <span key={p.label} className="h-full" title={`${p.label}: ${format(p.value)}`} style={{ width: `${total > 0 ? (p.value / total) * 100 : 0}%`, background: p.color }} />
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
