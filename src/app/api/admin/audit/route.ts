import { Prisma, type AdminAuditAction } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseLimit, parsePage, requireApiAdmin, withApi } from "@/lib/api";
import { serializeAudit } from "@/lib/serializers";

export const GET = withApi(async (req) => {
  await requireApiAdmin();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 20, 100);
  const action = url.searchParams.get("action") as AdminAuditAction | null;
  const search = url.searchParams.get("search")?.trim();

  const where: Prisma.AdminAuditLogWhereInput = {
    ...(action && action !== ("ALL" as AdminAuditAction) ? { action } : {}),
    ...(search
      ? {
          OR: [
            { admin: { name: { contains: search, mode: "insensitive" } } },
            { targetUser: { name: { contains: search, mode: "insensitive" } } },
            { reason: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        admin: { select: { name: true } },
        targetUser: { select: { name: true } },
      },
    }),
    prisma.adminAuditLog.count({ where }),
  ]);

  return {
    items: items.map(serializeAudit),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
});
