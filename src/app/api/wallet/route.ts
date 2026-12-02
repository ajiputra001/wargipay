import { prisma } from "@/lib/prisma";
import { parseLimit, parsePage, requireApiUser, withApi } from "@/lib/api";
import { serializeMutation } from "@/lib/serializers";
import { toInt } from "@/lib/money";

export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 20);

  const [wallet, items, total] = await Promise.all([
    prisma.wallet.findUnique({ where: { userId: user.id } }),
    prisma.walletMutation.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.walletMutation.count({ where: { userId: user.id } }),
  ]);

  return {
    balance: toInt(wallet?.balance ?? 0),
    currency: wallet?.currency ?? "IDR",
    mutations: items.map(serializeMutation),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
});
