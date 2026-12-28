import { revalidateTag } from "next/cache";

export const CATALOG_CACHE_TAG = "catalog";

/**
 * Expire all cached catalog reads immediately after Admin mutations.
 */
export function revalidateCatalog() {
  revalidateTag(CATALOG_CACHE_TAG, { expire: 0 });
}
