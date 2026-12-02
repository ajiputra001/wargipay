import { prisma } from "@/lib/prisma";
import { requireApiUser, withApi } from "@/lib/api";
import { serializeCategory } from "@/lib/serializers";

export const GET = withApi(async (req) => {
  await requireApiUser();
  const onlyAvailable = new URL(req.url).searchParams.get("available") === "1";
  const products = { isActive: true, ...(onlyAvailable ? { inStock: true } : {}) };
  const categories = await prisma.productCategory.findMany({
    where: { isActive: true, ...(onlyAvailable ? { products: { some: products } } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: { where: products } } } },
  });
  return categories.map(serializeCategory);
});
