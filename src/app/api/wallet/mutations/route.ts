import { prisma } from "@/lib/prisma";
import { parseLimit, parsePage, requireApiUser, withApi } from "@/lib/api";
import { serializeMutation } from "@/lib/serializers";
import type { WalletMutationType } from "@prisma/client";

export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 25);
  const type = url.searchParams.get("type") as WalletMutationType | null;

  const where = {
    userId: user.id,
    ...(type ? { type } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.walletMutation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.walletMutation.count({ where }),
  ]);

  return {
    items: items.map(serializeMutation),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
});
