// The grip is one SVG: six dots in three rows, each row one colour. Only the three colours change with the kind of task.
// Carried = the backend recorded it as carried from another task; moved = its sprint history lists more than one sprint but it was not carried; new = neither.
export const GRIP_KINDS = {
  carry: { rows: ["#6FB7F7", "#8EA2F2", "#4FD1C5"], label: "Carried task" },
  new: { rows: ["#5FD3A3", "#F2C94C", "#F6A860"], label: "New task" },
  move: { rows: ["#A98BF5", "#F29BC3", "#C4A0F0"], label: "Moved task" },
} as const;
export type GripKind = keyof typeof GRIP_KINDS;

export function TaskGrip({ kind }: { kind: GripKind }) {
  const { rows, label } = GRIP_KINDS[kind];
  return (
    <svg viewBox="0 0 12 18" width="10" height="15" role="img" aria-label={label} className="shrink-0 cursor-grab">
      <title>{label}</title>
      {rows.map((fill, row) =>
        [3, 9].map((cx) => <circle key={`${row}-${cx}`} cx={cx} cy={3 + row * 6} r="1.4" fill={fill} />),
      )}
    </svg>
  );
}
