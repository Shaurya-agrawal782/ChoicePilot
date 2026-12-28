"use client";

import { useState, useEffect } from "react";
import CollegeFilters from "@/components/colleges/CollegeFilters";
import CollegeCard from "@/components/colleges/CollegeCard";
import CollegePagination from "@/components/colleges/CollegePagination";

interface Program {
  id: string;
  branchCode: string;
  branchName: string;
  annualFee: number | null;
  averagePackage: number | null;
}

interface College {
  id: string;
  name: string;
  slug: string;
  city: string;
  type: string;
  programs: Program[];
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ApiResponse {
  colleges: College[];
  pagination: Pagination;
  dataNotice: string;
}

export interface FilterState {
  search: string;
  city: string;
  type: string;
  branch: string;
  maxFee: string;
}

const EMPTY_FILTERS: FilterState = {
  search: "",
  city: "",
  type: "",
  branch: "",
  maxFee: "",
};

async function fetchColleges(
  filters: FilterState,
  page: number,
  signal?: AbortSignal
): Promise<ApiResponse> {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.city) params.set("city", filters.city);
  if (filters.type) params.set("type", filters.type);
  if (filters.branch) params.set("branch", filters.branch);
  if (filters.maxFee) params.set("maxFee", filters.maxFee);
  params.set("page", String(page));
  params.set("limit", "10");

  const res = await fetch(`/api/colleges?${params.toString()}`, { signal });
  if (!res.ok) throw new Error("Failed to fetch colleges");
  return res.json();
}

export default function CollegeExplorerClient({
  availableCities,
}: {
  availableCities: string[];
}) {
  const [pendingFilters, setPendingFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [query, setQuery] = useState<{
    filters: FilterState;
    page: number;
    requestId: number;
  }>({
    filters: EMPTY_FILTERS,
    page: 1,
    requestId: 0,
  });
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchColleges(
          query.filters,
          query.page,
          controller.signal
        );
        if (active) {
          setData(result);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (active) {
          setError("Unable to load colleges. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [query]);

  const handleApply = () => {
    setQuery((prev) => ({
      filters: pendingFilters,
      page: 1,
      requestId: prev.requestId + 1,
    }));
  };

  const handleClear = () => {
    setPendingFilters(EMPTY_FILTERS);
    setQuery((prev) => ({
      filters: EMPTY_FILTERS,
      page: 1,
      requestId: prev.requestId + 1,
    }));
  };

  const handlePageChange = (newPage: number) => {
    setQuery((prev) => ({
      ...prev,
      page: newPage,
      requestId: prev.requestId + 1,
    }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      {/* Data Notice Banner */}
      {data?.dataNotice && (
        <div className="bg-border/30 border border-border rounded-lg px-4 py-2.5 mb-8">
          <p className="data-label text-[10px] sm:text-xs font-mono text-muted tracking-wide">
            ⚠ {data.dataNotice}
          </p>
        </div>
      )}

      {/* Filters */}
      <CollegeFilters
        filters={pendingFilters}
        availableCities={availableCities}
        onChange={setPendingFilters}
        onApply={handleApply}
        onClear={handleClear}
      />

      {/* Result count */}
      {data && !loading && (
        <div className="flex items-center justify-between mb-5 mt-8">
          <span className="data-label text-[10px] sm:text-xs font-mono text-muted uppercase tracking-wider">
            {data.pagination.total === 0
              ? "No results"
              : `${data.pagination.total} college${data.pagination.total !== 1 ? "s" : ""} found`}
          </span>
          {data.pagination.totalPages > 0 && (
            <span className="data-label text-[10px] font-mono text-muted/60">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <div className="w-6 h-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          <span className="data-label text-xs font-mono text-muted">Loading colleges…</span>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="bg-warning/5 border border-warning/20 rounded-xl px-5 py-6 text-center mt-8">
          <p className="text-sm text-warning font-medium">{error}</p>
          <button
            onClick={handleApply}
            className="mt-3 data-label text-xs font-mono text-muted underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* No results */}
      {!loading && !error && data?.colleges.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <p className="text-sm font-medium text-ink">No colleges match your filters.</p>
          <button
            onClick={handleClear}
            className="data-label text-xs font-mono text-primary underline underline-offset-2"
          >
            Clear filters and show all
          </button>
        </div>
      )}

      {/* College Cards */}
      {!loading && !error && data && data.colleges.length > 0 && (
        <div className="flex flex-col gap-4">
          {data.colleges.map((college) => (
            <CollegeCard key={college.id} college={college} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && data && data.pagination.totalPages > 1 && (
        <CollegePagination
          pagination={data.pagination}
          onPageChange={handlePageChange}
        />
      )}
    </>
  );
}
