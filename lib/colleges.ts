import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { BranchCode, CollegeType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CITIES } from "@/lib/constants";
import { CATALOG_CACHE_TAG } from "@/lib/cache-invalidation";

export interface CatalogSearchParams {
  search?: string;
  city?: string;
  type?: CollegeType;
  branch?: BranchCode;
  maxFee?: number;
  page: number;
  limit: number;
}

export async function queryAvailableCities(): Promise<string[]> {
  const rows = await prisma.college.findMany({
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  const cities = rows
    .map((r) => r.city.trim())
    .filter((c) => c.length > 0);
  return cities.length > 0 ? cities : [...DEFAULT_CITIES];
}

const getCachedAvailableCities = unstable_cache(
  async () => queryAvailableCities(),
  ["catalog-cities"],
  { tags: [CATALOG_CACHE_TAG], revalidate: 300 }
);

/**
 * Return distinct college cities from the cached catalog, falling back to DEFAULT_CITIES on outage.
 */
export async function getAvailableCities(): Promise<string[]> {
  try {
    return await getCachedAvailableCities();
  } catch {
    return [...DEFAULT_CITIES];
  }
}

export async function queryCollegeBySlug(slug: string) {
  return prisma.college.findUnique({
    where: { slug },
    include: {
      programs: {
        orderBy: { branchCode: "asc" },
        include: {
          cutoffs: {
            orderBy: [
              { year: "desc" },
              { round: "asc" },
              { quota: "asc" },
              { seatPool: "asc" },
              { category: "asc" },
            ],
            include: {
              source: true,
            },
          },
        },
      },
    },
  });
}

const getCachedCollegeBySlug = unstable_cache(
  async (slug: string) => queryCollegeBySlug(slug),
  ["college-by-slug"],
  { tags: [CATALOG_CACHE_TAG], revalidate: 300 }
);

/**
 * Load a single college profile with branches and cutoffs, cached by tag + per-request React cache.
 */
export const getCollegeBySlug = cache(async (slug: string) => {
  return getCachedCollegeBySlug(slug);
});

export async function queryCollegesCatalog({
  search,
  city,
  type,
  branch,
  maxFee,
  page,
  limit,
}: CatalogSearchParams) {
  const searchFilter: Prisma.CollegeWhereInput = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { city: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const cityFilter: Prisma.CollegeWhereInput = city
    ? { city: { equals: city, mode: "insensitive" } }
    : {};

  const typeFilter: Prisma.CollegeWhereInput = type ? { type } : {};

  const programFilter: Prisma.ProgramWhereInput = {};
  if (branch) {
    programFilter.branchCode = branch;
  }
  if (maxFee) {
    programFilter.annualFee = { lte: maxFee };
  }

  const whereClause: Prisma.CollegeWhereInput = {
    AND: [
      searchFilter,
      cityFilter,
      typeFilter,
      Object.keys(programFilter).length > 0
        ? { programs: { some: programFilter } }
        : {},
    ],
  };

  const skip = (page - 1) * limit;

  const [total, colleges] = await Promise.all([
    prisma.college.count({ where: whereClause }),
    prisma.college.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        state: true,
        type: true,
        programs: {
          where: programFilter,
          orderBy: { branchCode: "asc" },
          select: {
            id: true,
            branchCode: true,
            branchName: true,
            annualFee: true,
            averagePackage: true,
          },
        },
      },
      skip,
      take: limit,
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    colleges,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

const getCachedCollegesCatalog = unstable_cache(
  async (
    search: string,
    city: string,
    type: CollegeType | "",
    branch: BranchCode | "",
    maxFee: number | null,
    page: number,
    limit: number
  ) =>
    queryCollegesCatalog({
      search: search || undefined,
      city: city || undefined,
      type: type || undefined,
      branch: branch || undefined,
      maxFee: maxFee ?? undefined,
      page,
      limit,
    }),
  ["colleges-search"],
  { tags: [CATALOG_CACHE_TAG], revalidate: 300 }
);

export async function searchCollegesCatalog(params: CatalogSearchParams) {
  return getCachedCollegesCatalog(
    params.search ?? "",
    params.city ?? "",
    params.type ?? "",
    params.branch ?? "",
    params.maxFee ?? null,
    params.page,
    params.limit
  );
}
