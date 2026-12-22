import { ACCESS, type Kind } from "../roles";

/** What the signed-in person's own account can do: only the things they can, in their own words. Nothing about other roles is here. */
export default function AccessList({ kind }: { kind: Kind }) {
  const rows = ACCESS.flatMap((r) => (r.by[kind] ? [{ what: r.what, how: r.by[kind] }] : []));
  return (
    <dl className="overflow-hidden rounded-xl border border-border text-[13px]">
      {rows.map((r) => (
        <div key={r.what} className="grid gap-x-6 border-b border-border/70 px-3 py-2 last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <dt className="font-medium">{r.what}</dt>
          <dd className={r.how === "✓" ? "font-semibold text-emerald-600 dark:text-emerald-300" : "text-muted"}>{r.how === "✓" ? <><span aria-hidden="true">✓</span><span className="sr-only">Yes</span></> : r.how}</dd>
        </div>
      ))}
    </dl>
  );
}
