"use client";

import { useState, useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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

const VALID_TYPES = new Set(["GOVERNMENT", "PRIVATE", "AUTONOMOUS"]);
const VALID_BRANCHES = new Set(["CSE", "AIML", "IT", "EC", "ME", "CE"]);

function buildExplorerQueryString(filters: FilterState, page: number): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.city) params.set("city", filters.city);
  if (filters.type) params.set("type", filters.type);
  if (filters.branch) params.set("branch", filters.branch);
  if (filters.maxFee.trim()) params.set("maxFee", filters.maxFee.trim());
  if (page > 1) params.set("page", String(page));
  return params.toString();
}

async function fetchColleges(
  filters: FilterState,
  page: number,
  signal?: AbortSignal
): Promise<ApiResponse> {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.city) params.set("city", filters.city);
  if (filters.type) params.set("type", filters.type);
  if (filters.branch) params.set("branch", filters.branch);
  if (filters.maxFee.trim()) params.set("maxFee", filters.maxFee.trim());
  params.set("page", String(page));
  params.set("limit", "10");

  const res = await fetch(`/api/colleges?${params.toString()}`, { signal });
  if (!res.ok) throw new Error("Failed to fetch colleges");
  return res.json();
}

function CollegeExplorerInner({
  availableCities,
  urlFilters,
  urlPage,
}: {
  availableCities: string[];
  urlFilters: FilterState;
  urlPage: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingFilters, setPendingFilters] = useState<FilterState>(urlFilters);
  const [retryCount, setRetryCount] = useState(0);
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
          urlFilters,
          urlPage,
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
  }, [urlFilters, urlPage, retryCount]);

  const navigateWith = (filters: FilterState, page: number) => {
    const qs = buildExplorerQueryString(filters, page);
    const currentQs = buildExplorerQueryString(urlFilters, urlPage);
    if (qs === currentQs) {
      setRetryCount((c) => c + 1);
      return;
    }
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const handleApply = () => {
    navigateWith(pendingFilters, 1);
  };

  const handleClear = () => {
    setPendingFilters(EMPTY_FILTERS);
    navigateWith(EMPTY_FILTERS, 1);
  };

  const handlePageChange = (newPage: number) => {
    navigateWith(urlFilters, newPage);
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
            <span className="data-label text-[10px] font-mono text-muted">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center min-h-[540px] py-24 gap-3">
          <div className="w-6 h-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          <span className="data-label text-xs font-mono text-muted">
            Loading colleges…
          </span>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="bg-warning/5 border border-warning/20 rounded-xl px-5 py-6 text-center mt-8">
          <p className="text-sm text-warning font-medium">{error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="mt-3 data-label text-xs font-mono text-muted underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* No results */}
      {!loading && !error && data?.colleges.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <p className="text-sm font-medium text-ink">
            No colleges match your filters.
          </p>
          <button
            type="button"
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

export default function CollegeExplorerClient({
  availableCities,
}: {
  availableCities: string[];
}) {
  const searchParams = useSearchParams();
  const rawQuery = searchParams.toString();

  const { urlFilters, urlPage } = useMemo(() => {
    const rawCity = searchParams.get("city") ?? "";
    const matchedCity =
      availableCities.find((c) => c.toLowerCase() === rawCity.toLowerCase()) ??
      "";
    const rawType = searchParams.get("type") ?? "";
    const rawBranch = searchParams.get("branch") ?? "";
    const rawFee = searchParams.get("maxFee") ?? "";
    const parsedFee = Number(rawFee);
    const parsedPage = parseInt(searchParams.get("page") ?? "1", 10);

    return {
      urlFilters: {
        search: searchParams.get("search") ?? "",
        city: matchedCity,
        type: VALID_TYPES.has(rawType) ? rawType : "",
        branch: VALID_BRANCHES.has(rawBranch) ? rawBranch : "",
        maxFee:
          rawFee && Number.isFinite(parsedFee) && parsedFee > 0 ? rawFee : "",
      },
      urlPage: !Number.isNaN(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    };
  }, [searchParams, availableCities]);

  return (
    <CollegeExplorerInner
      key={rawQuery}
      availableCities={availableCities}
      urlFilters={urlFilters}
      urlPage={urlPage}
    />
  );
}
