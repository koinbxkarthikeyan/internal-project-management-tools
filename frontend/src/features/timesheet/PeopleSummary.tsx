import type { PersonRow } from "./utils";

/** Each person's totals for the range: updates posted, days with an update and the updates marked Completed. */
export default function PeopleSummary({ people, tracked }: { people: readonly PersonRow[]; /** Each person's tracked time (ms) by user id, when it could be read. */ tracked?: ReadonlyMap<string, string> }) {
  const head = "px-3 py-2 text-[11.5px] font-medium uppercase tracking-wide text-muted";
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[26rem] border-collapse text-sm">
          <caption className="sr-only">Totals per person</caption>
          <thead><tr className="border-b border-border bg-background/60"><th className={`${head} text-left`}>Employee</th><th className={`${head} text-right`}>Updates</th><th className={`${head} text-right`}>Days updated</th><th className={`${head} text-right`}>Completed</th>{tracked && <th className={`${head} text-right`}>Tracked time</th>}</tr></thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="px-3 py-2 text-left font-medium">{p.name}</th>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{p.entries.length}</td>
                <td className="px-3 py-2 text-right tabular-nums">{p.days}</td>
                <td className="px-3 py-2 text-right tabular-nums">{p.completed}</td>
                {tracked && <td className="px-3 py-2 text-right tabular-nums">{tracked.get(p.id) ?? "–"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
