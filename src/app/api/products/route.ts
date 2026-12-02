import { prisma } from "@/lib/prisma";
import { ApiError, requireApiUser, withApi } from "@/lib/api";
import { serializeProduct } from "@/lib/serializers";
import { detectOperator } from "@/lib/operators";
import { Operator, ProductType } from "@prisma/client";

export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const type = url.searchParams.get("type");
  const operatorParam = url.searchParams.get("operator");
  const brand = url.searchParams.get("brand");
  const family = url.searchParams.get("family");
  const phone = url.searchParams.get("phone");
  const search = url.searchParams.get("search");
  const onlyAvailable = url.searchParams.get("available") === "1";
  const limitParam = Number(url.searchParams.get("limit") ?? "");
  const limit = Number.isInteger(limitParam) && limitParam > 0 ? Math.min(limitParam, 300) : undefined;

  if (type && !Object.hasOwn(ProductType, type)) {
    throw new ApiError(400, "INVALID_PRODUCT_TYPE", "Tipe produk tidak valid.");
  }
  if (operatorParam && !Object.hasOwn(Operator, operatorParam)) {
    throw new ApiError(400, "INVALID_OPERATOR", "Operator tidak valid.");
  }

  const detected = phone ? detectOperator(phone) : null;
  const operator = (operatorParam ?? detected?.id ?? null) as Operator | null;
  if (onlyAvailable && phone && !detected && !operatorParam) return [];

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(onlyAvailable ? { inStock: true } : {}),
      category: { isActive: true, ...(category ? { slug: category } : {}) },
      ...(type ? { type: type as ProductType } : {}),
      ...(brand ? { brand } : {}),
      ...(family ? { family } : {}),
      ...(operator && (onlyAvailable || operator !== "OTHER") ? { operator } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { brand: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    // Produk yang tersedia tampil lebih dulu supaya user tidak melihat
    // daftar panjang berisi stok kosong.
    orderBy: [{ inStock: "desc" }, { sortOrder: "asc" }, { costPrice: "asc" }],
    ...(limit ? { take: limit } : {}),
    include: { markups: true, category: { select: { name: true, slug: true } } },
  });

  const items = products.map((product) => serializeProduct(product, user.role));

  // Provider game menjual denominasi yang sama lewat beberapa "server"/SKU
  // (harga berbeda). Tampilkan satu baris per denominasi: yang ada stok dan
  // paling murah, supaya halaman tidak memuat ribuan tombol.
  if (category === "game") {
    const best = new Map<string, (typeof items)[number]>();
    for (const item of items) {
      const key = JSON.stringify([item.brand, item.name, item.requiresZone]);
      const current = best.get(key);
      if (!current) {
        best.set(key, item);
        continue;
      }
      const itemScore = (item.inStock ? 0 : 1) * 1e12 + item.price;
      const currentScore = (current.inStock ? 0 : 1) * 1e12 + current.price;
      if (itemScore < currentScore) best.set(key, item);
    }
    return Array.from(best.values()).sort(
      (a, b) => Number(b.inStock) - Number(a.inStock) || a.price - b.price
    );
  }

  return items;
});
