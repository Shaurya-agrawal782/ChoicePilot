interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Props {
  pagination: Pagination;
  onPageChange: (page: number) => void;
}

export default function CollegePagination({ pagination, onPageChange }: Props) {
  const { page, totalPages } = pagination;

  return (
    <div className="flex items-center justify-between gap-4 mt-6 pt-2">
      <span className="data-label text-[10px] font-mono uppercase tracking-[0.06em] text-muted">
        PAGE {page} OF {totalPages}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          ← Prev
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next page →
        </button>
      </div>
    </div>
  );
}
