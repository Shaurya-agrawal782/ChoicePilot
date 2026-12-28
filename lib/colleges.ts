import { prisma } from "@/lib/prisma";
import { DEFAULT_CITIES } from "@/lib/constants";

/**
 * Return distinct college cities from the database, falling back to DEFAULT_CITIES.
 */
export async function getAvailableCities(): Promise<string[]> {
  try {
    const rows = await prisma.college.findMany({
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    });
    const cities = rows
      .map((r) => r.city.trim())
      .filter((c) => c.length > 0);
    return cities.length > 0 ? cities : [...DEFAULT_CITIES];
  } catch {
    return [...DEFAULT_CITIES];
  }
}

