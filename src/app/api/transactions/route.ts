import { prisma } from "@/lib/prisma";
import {
  ApiError,
  getRequestMeta,
  parseLimit,
  parsePage,
  readJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { purchaseSchema } from "@/lib/validations";
import { createPurchase } from "@/lib/services/transaction-service";
import { serializeTransaction } from "@/lib/serializers";
import { rateLimit } from "@/lib/rate-limit";
import type { ProductType, TransactionStatus } from "@prisma/client";

export const maxDuration = 60;

export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const limiter = rateLimit(`purchase:${user.id}`, 20, 60 * 1000);
  if (!limiter.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak transaksi dalam waktu singkat.");
  }
  const body = await readJson(req);
  const input = purchaseSchema.parse(body);
  const { ipAddress } = getRequestMeta(req);
  const transaction = await createPurchase({ user, input, ipAddress });
  return { transaction };
});

export const GET = withApi(async (req) => {
  const user = await requireApiUser();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 20);
  const status = url.searchParams.get("status") as TransactionStatus | null;
  const type = url.searchParams.get("type") as ProductType | null;
  const search = url.searchParams.get("search")?.trim();

  const where = {
    userId: user.id,
    ...(status && status !== ("ALL" as TransactionStatus) ? { status } : {}),
    ...(type ? { productType: type } : {}),
    ...(search
      ? {
          OR: [
            { refId: { contains: search, mode: "insensitive" as const } },
            { productName: { contains: search, mode: "insensitive" as const } },
            { customerNo: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transaction.count({ where }),
  ]);

  return {
    items: items.map((item) => serializeTransaction(item)),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
});
