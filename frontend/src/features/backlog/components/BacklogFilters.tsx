import FilterBar, { DateRangeFilter, FilterPill } from "@/components/ui/FilterBar";
import BacklogSearch from "./BacklogSearch";
import GroupPill from "./GroupPill";
import type { TicketGroupBy } from "../ticketFilters";

export type FilterState = {
  query: string;
  status: string;
  priority: string;
  owner: string;
  /** A person assigned to the task: its Lead or one of its Team Members. */
  assignee: string;
  sprint: string;
  /** Deadline range, ISO dates (inclusive); empty = unbounded. */
  deadlineFrom: string;
  deadlineTo: string;
};

export const EMPTY_FILTERS: FilterState = {
  query: "",
  status: "",
  priority: "",
  owner: "",
  assignee: "",
  sprint: "",
  deadlineFrom: "",
  deadlineTo: "",
};

type BacklogFiltersProps = {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  /** Show the list in one section per team: the "Group" filter. */
  groupBy?: TicketGroupBy;
  onGroupBy?: (by: TicketGroupBy) => void;
  /** Status is chosen on the status cards above the list, so it is not repeated here. */
  options: {
    priority: readonly string[];
    owner: readonly string[];
    assignee: readonly string[];
    sprint: readonly (string | { value: string; label: string })[];
  };
};

const SELECTS = [
  { key: "priority", label: "Priority" },
  { key: "owner", label: "Owner" },
  { key: "assignee", label: "Assigned To" },
  { key: "sprint", label: "Sprint" },
] as const;

export default function BacklogFilters({ filters, onChange, groupBy = "", onGroupBy, options }: BacklogFiltersProps) {
  return (
    <FilterBar
      search={<BacklogSearch value={filters.query} onChange={(query) => onChange({ ...filters, query })} />}
      activeCount={Object.values(filters).filter(Boolean).length}
      onClear={() => onChange(EMPTY_FILTERS)}
      advancedCount={filters.deadlineFrom || filters.deadlineTo ? 1 : 0}
      advanced={<DateRangeFilter label="Expected ETA" from={filters.deadlineFrom} to={filters.deadlineTo} onChange={({ from, to }) => onChange({ ...filters, deadlineFrom: from, deadlineTo: to })} />}
    >
      {onGroupBy && <GroupPill value={groupBy} onChange={onGroupBy} />}
      {SELECTS.map(({ key, label }) => (
        <FilterPill key={key} label={label} value={filters[key]} onChange={(v) => onChange({ ...filters, [key]: v })} options={options[key]} />
      ))}
    </FilterBar>
  );
}
