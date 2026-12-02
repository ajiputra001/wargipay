import { prisma } from "@/lib/prisma";
import {
  ApiError,
  parseLimit,
  parsePage,
  readJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { depositSchema } from "@/lib/validations";
import { createDeposit } from "@/lib/services/deposit-service";
import { serializeDeposit } from "@/lib/serializers";
import { rateLimit } from "@/lib/rate-limit";
import type { DepositStatus } from "@prisma/client";

export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const limiter = rateLimit(`deposit:${user.id}`, 10, 10 * 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak permintaan deposit. Coba lagi nanti.");
  }
  const data = depositSchema.parse(await readJson(req));
  const deposit = await createDeposit({ user, amount: data.amount, method: data.method });
  return deposit;
});

export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 20);
  const status = url.searchParams.get("status") as DepositStatus | null;

  const where = {
    userId: user.id,
    ...(status && status !== ("ALL" as DepositStatus) ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.deposit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.deposit.count({ where }),
  ]);

  return {
    items: items.map(serializeDeposit),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
});
