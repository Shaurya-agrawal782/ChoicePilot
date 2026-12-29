import type { FilterState } from "./CollegeExplorerClient";

const TYPES = [
  { value: "GOVERNMENT", label: "Government" },
  { value: "PRIVATE", label: "Private" },
  { value: "AUTONOMOUS", label: "Autonomous" },
];
const BRANCHES = [
  { value: "CSE", label: "CSE" },
  { value: "AIML", label: "AI/ML" },
  { value: "IT", label: "IT" },
  { value: "EC", label: "EC" },
  { value: "ME", label: "ME" },
  { value: "CE", label: "CE" },
];

interface Props {
  filters: FilterState;
  availableCities: string[];
  onChange: (f: FilterState) => void;
  onApply: () => void;
  onClear: () => void;
}

export default function CollegeFilters({
  filters,
  availableCities,
  onChange,
  onApply,
  onClear,
}: Props) {
  const set = (key: keyof FilterState, val: string) =>
    onChange({ ...filters, [key]: val });

  const inputClass =
    "w-full bg-surface border border-border rounded-[9px] px-3 py-2 text-[13px] text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors";
  const labelClass =
    "block text-[11px] font-semibold text-ink mb-1.5";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onApply();
      }}
      className="bg-surface border border-border rounded-[16px] p-5 lg:sticky lg:top-[84px]"
    >
      <h2 className="display-heading text-[20px] leading-tight tracking-[-0.02em] text-ink mb-4">
        Find a college
      </h2>

      <div className="flex flex-col gap-3.5">
        <div>
          <label htmlFor="filter-search" className={labelClass}>
            Search
          </label>
          <input
            id="filter-search"
            type="text"
            placeholder="College or city"
            value={filters.search}
            onChange={(e) => set("search", e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-3.5">
          <div>
            <label htmlFor="filter-city" className={labelClass}>
              City
            </label>
            <select
              id="filter-city"
              value={filters.city}
              onChange={(e) => set("city", e.target.value)}
              className={inputClass}
            >
              <option value="">All cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className={labelClass}>
              College type
            </label>
            <select
              id="filter-type"
              value={filters.type}
              onChange={(e) => set("type", e.target.value)}
              className={inputClass}
            >
              <option value="">All types</option>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-3.5">
          <div>
            <label htmlFor="filter-branch" className={labelClass}>
              Branch
            </label>
            <select
              id="filter-branch"
              value={filters.branch}
              onChange={(e) => set("branch", e.target.value)}
              className={inputClass}
            >
              <option value="">All branches</option>
              {BRANCHES.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-max-fee" className={labelClass}>
              Max annual fee
            </label>
            <input
              id="filter-max-fee"
              type="number"
              min="1"
              placeholder="No limit"
              value={filters.maxFee}
              onChange={(e) => set("maxFee", e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2.5 pt-2">
          <button
            type="submit"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[12px] font-semibold transition-colors whitespace-nowrap"
          >
            Apply Filters
          </button>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-[9px] border border-border bg-surface hover:bg-paper text-ink text-[12px] font-semibold transition-colors whitespace-nowrap"
          >
            Reset
          </button>
        </div>
      </div>
    </form>
  );
}
