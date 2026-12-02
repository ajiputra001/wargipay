import { prisma } from "@/lib/prisma";
import { requireApiUser, withApi } from "@/lib/api";

export type ProductBrandDTO = {
  brand: string;
  total: number;
  inStock: number;
};

/**
 * Daftar brand (mis. "MOBILE LEGENDS", "FREE FIRE") untuk kategori tertentu.
 * Dipakai halaman game supaya user memilih game dulu, bukan memuat ribuan
 * produk sekaligus.
 */
export const GET = withApi(async (req) => {
  await requireApiUser();
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const search = url.searchParams.get("search")?.trim();
  const onlyAvailable = url.searchParams.get("available") === "1";

  const baseWhere = {
    isActive: true,
    ...(onlyAvailable ? { inStock: true } : {}),
    category: { isActive: true, ...(category ? { slug: category } : {}) },
    brand: { not: null, ...(search ? { contains: search, mode: "insensitive" as const } : {}) },
  };

  const [totals, stockRows] = await Promise.all([
    prisma.product.groupBy({
      by: ["brand"],
      where: baseWhere,
      _count: { _all: true },
      orderBy: { brand: "asc" },
      take: 500,
    }),
    onlyAvailable ? [] : prisma.product.groupBy({
      by: ["brand"],
      where: { ...baseWhere, inStock: true },
      _count: { _all: true },
    }),
  ]);
  const stock = new Map(stockRows.map((row) => [row.brand, row._count._all]));

  return totals
    .flatMap((row) => row.brand?.trim() ? [{
      brand: row.brand,
      total: row._count._all,
      inStock: onlyAvailable ? row._count._all : (stock.get(row.brand) ?? 0),
    }] : [])
    .sort((a, b) => (onlyAvailable ? 0 : b.inStock - a.inStock) || a.brand.localeCompare(b.brand));
});
