import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { bannerSchema } from "@/lib/validations";
import { recordAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function parseDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const GET = withApi(async () => {
  await requireApiAdmin();
  const banners = await prisma.banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return banners;
});

export const POST = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const data = bannerSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const startsAt = parseDate(data.startsAt ?? null);
  const endsAt = parseDate(data.endsAt ?? null);
  if (startsAt && endsAt && endsAt <= startsAt) {
    throw new ApiError(422, "INVALID_SCHEDULE", "Tanggal berakhir harus setelah tanggal mulai.");
  }

  const banner = await prisma.banner.create({
    data: {
      title: data.title,
      subtitle: data.subtitle || null,
      badge: data.badge || null,
      imageUrl: data.imageUrl || null,
      linkUrl: data.linkUrl || null,
      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive ?? true,
      startsAt,
      endsAt,
    },
  });

  await recordAudit({
    adminId: admin.id,
    action: "CREATE_BANNER",
    newValue: { id: banner.id, title: banner.title },
    reason: "Membuat banner promosi",
    ...meta,
  });

  return banner;
});
