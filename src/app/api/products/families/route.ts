import { prisma } from "@/lib/prisma";
import { Operator } from "@prisma/client";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { calculateSellingPrice, resolveMarkup, toInt } from "@/lib/money";
import { familySortWeight } from "@/lib/product-family";

export type ProductFamilyDTO = {
  family: string;
  total: number;
  inStock: number;
  minPrice: number | null;
  maxPrice: number | null;
};

/**
 * Daftar grup paket (mis. Indosat: Freedom, Freedom Combo, Jabodetabek, Mini).
 * Dipakai halaman paket data supaya user memilih grup dulu, bukan melihat
 * ratusan paket sekaligus.
 */
export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const operator = url.searchParams.get("operator");
  const onlyAvailable = url.searchParams.get("available") === "1";

  if (!category) return [] as ProductFamilyDTO[];
  if (operator && !Object.hasOwn(Operator, operator)) {
    throw new ApiError(400, "INVALID_OPERATOR", "Operator tidak valid.");
  }

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(onlyAvailable ? { inStock: true } : {}),
      family: { not: null },
      category: { isActive: true, slug: category },
      ...(operator && (onlyAvailable || operator !== "OTHER") ? { operator: operator as Operator } : {}),
    },
    select: {
      family: true,
      inStock: true,
      costPrice: true,
      adminFee: true,
      markups: true,
    },
  });

  const map = new Map<string, ProductFamilyDTO>();

  for (const product of products) {
    const family = product.family ?? "Reguler";
    const rule = resolveMarkup({ markups: product.markups }, user.role);
    const { sellPrice } = calculateSellingPrice(product.costPrice, product.adminFee, rule);
    const price = toInt(sellPrice);

    const entry =
      map.get(family) ??
      ({ family, total: 0, inStock: 0, minPrice: null, maxPrice: null } as ProductFamilyDTO);

    entry.total += 1;
    if (product.inStock) {
      entry.inStock += 1;
      entry.minPrice = entry.minPrice === null ? price : Math.min(entry.minPrice, price);
      entry.maxPrice = entry.maxPrice === null ? price : Math.max(entry.maxPrice, price);
    }
    map.set(family, entry);
  }

  return Array.from(map.values())
    .filter((row) => row.total > 0)
    .sort(
      (a, b) =>
        familySortWeight(a.family) - familySortWeight(b.family) ||
        b.inStock - a.inStock ||
        a.family.localeCompare(b.family)
    );
});
