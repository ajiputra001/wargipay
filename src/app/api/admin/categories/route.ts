import { prisma } from "@/lib/prisma";
import { requireApiAdmin, withApi } from "@/lib/api";
import { serializeCategory } from "@/lib/serializers";

export const GET = withApi(async () => {
  await requireApiAdmin();
  const categories = await prisma.productCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return categories.map(serializeCategory);
});
