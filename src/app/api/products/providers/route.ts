import { requireApiUser, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { calculateSellingPrice, resolveMarkup, toInt } from "@/lib/money";

export type ProductProviderGroupDTO = {
  operator: string;
  brand: string | null;
  total: number;
  inStock: number;
  minPrice: number | null;
};

/**
 * Daftar "provider" (operator) untuk satu kategori, dipakai aplikasi mobile
 * sebagai langkah pertama: pilih operator dulu, baru lihat produknya.
 */
export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  if (!category) return [] as ProductProviderGroupDTO[];

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      category: { isActive: true, slug: category },
    },
    select: {
      operator: true,
      brand: true,
      inStock: true,
      costPrice: true,
      adminFee: true,
      markups: true,
    },
  });

  const map = new Map<string, ProductProviderGroupDTO>();

  for (const product of products) {
    const key = product.operator;
    const rule = resolveMarkup({ markups: product.markups }, user.role);
    const { sellPrice } = calculateSellingPrice(product.costPrice, product.adminFee, rule);
    const price = toInt(sellPrice);

    const entry =
      map.get(key) ??
      ({ operator: key, brand: product.brand ?? null, total: 0, inStock: 0, minPrice: null } as ProductProviderGroupDTO);

    entry.total += 1;
    if (product.inStock) {
      entry.inStock += 1;
      entry.minPrice = entry.minPrice === null ? price : Math.min(entry.minPrice, price);
    }
    if (!entry.brand && product.brand) entry.brand = product.brand;
    map.set(key, entry);
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      Number(b.inStock > 0) - Number(a.inStock > 0) ||
      (a.minPrice ?? Number.MAX_SAFE_INTEGER) - (b.minPrice ?? Number.MAX_SAFE_INTEGER)
  );
});
