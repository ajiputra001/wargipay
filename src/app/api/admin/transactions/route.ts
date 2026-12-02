import { Prisma, type ProductType, type TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseLimit, parsePage, requireApiAdmin, withApi } from "@/lib/api";
import { serializeTransaction } from "@/lib/serializers";

export const GET = withApi(async (req) => {
  await requireApiAdmin();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 15, 100);
  const status = url.searchParams.get("status") as TransactionStatus | null;
  const type = url.searchParams.get("type") as ProductType | null;
  const search = url.searchParams.get("search")?.trim();
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  const where: Prisma.TransactionWhereInput = {
    ...(status && status !== ("ALL" as TransactionStatus) ? { status } : {}),
    ...(type ? { productType: type } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(`${from}T00:00:00+07:00`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59+07:00`) } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { refId: { contains: search, mode: "insensitive" } },
            { productName: { contains: search, mode: "insensitive" } },
            { customerNo: { contains: search, mode: "insensitive" } },
            { user: { name: { contains: search, mode: "insensitive" } } },
            { user: { phone: { contains: search } } },
          ],
        }
      : {}),
  };

  const [items, total, statusCounts, pendingAgg] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { id: true, name: true, phone: true } } },
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.groupBy({
      by: ["status"],
      _count: true,
    }),
    prisma.transaction.aggregate({
      where: { status: "PENDING" },
      _sum: { sellPrice: true },
    }),
  ]);

  return {
    items: items.map((tx) => serializeTransaction(tx, true)),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    summary: {
      statusCounts: Object.fromEntries(statusCounts.map((item) => [item.status, item._count])),
      pendingValue: Number(pendingAgg._sum.sellPrice ?? 0),
    },
  };
});
