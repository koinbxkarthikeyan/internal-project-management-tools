/** 3725000 -> "1h 02m"; under a minute "45s"; with `seconds` "1:02:05" (the running clock). */
export function duration(ms: number, clock = false): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (clock) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m`;
  return `${s}s`;
}
