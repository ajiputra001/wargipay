import { Prisma, type AccountStatus, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseLimit, parsePage, requireApiAdmin, withApi } from "@/lib/api";
import { toInt } from "@/lib/money";

export const GET = withApi(async (req) => {
  await requireApiAdmin();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 15, 100);
  const search = url.searchParams.get("search")?.trim();
  const role = url.searchParams.get("role") as UserRole | null;
  const status = url.searchParams.get("status") as AccountStatus | null;
  const sort = url.searchParams.get("sort") ?? "newest";

  const where: Prisma.UserWhereInput = {
    ...(role && role !== ("ALL" as UserRole) ? { role } : {}),
    ...(status && status !== ("ALL" as AccountStatus) ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search } },
            { id: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.UserOrderByWithRelationInput[] =
    sort === "name"
      ? [{ name: "asc" }]
      : sort === "lastLogin"
        ? [{ lastLoginAt: "desc" }, { createdAt: "desc" }]
        : [{ createdAt: "desc" }];

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        wallet: true,
        _count: { select: { transactions: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
      balance: toInt(user.wallet?.balance ?? 0),
      transactionCount: user._count.transactions,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    })),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
});
