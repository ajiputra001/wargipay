import { Prisma, type DepositMethod, type DepositStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseLimit, parsePage, requireApiAdmin, withApi } from "@/lib/api";
import { serializeDeposit } from "@/lib/serializers";
import { toInt } from "@/lib/money";

export const GET = withApi(async (req) => {
  await requireApiAdmin();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 15, 100);
  const status = url.searchParams.get("status") as DepositStatus | null;
  const method = url.searchParams.get("method") as DepositMethod | null;
  const search = url.searchParams.get("search")?.trim();

  const where: Prisma.DepositWhereInput = {
    ...(status && status !== ("ALL" as DepositStatus) ? { status } : {}),
    ...(method && method !== ("ALL" as DepositMethod) ? { method } : {}),
    ...(search
      ? {
          OR: [
            { refId: { contains: search, mode: "insensitive" } },
            { user: { name: { contains: search, mode: "insensitive" } } },
            { user: { phone: { contains: search } } },
          ],
        }
      : {}),
  };

  const [items, total, pendingAgg] = await Promise.all([
    prisma.deposit.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { name: true, phone: true } } },
    }),
    prisma.deposit.count({ where }),
    prisma.deposit.aggregate({
      where: { status: "PENDING" },
      _sum: { totalAmount: true },
      _count: true,
    }),
  ]);

  return {
    items: items.map(serializeDeposit),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    summary: {
      pendingCount: pendingAgg._count,
      pendingValue: toInt(pendingAgg._sum.totalAmount ?? 0),
    },
  };
});
