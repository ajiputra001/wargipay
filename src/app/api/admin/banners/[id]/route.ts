import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { bannerUpdateSchema } from "@/lib/validations";
import { recordAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function parseDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const PATCH = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = bannerUpdateSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "BANNER_NOT_FOUND", "Banner tidak ditemukan.");

  const startsAt = data.startsAt === undefined ? existing.startsAt : parseDate(data.startsAt);
  const endsAt = data.endsAt === undefined ? existing.endsAt : parseDate(data.endsAt);
  if (startsAt && endsAt && endsAt <= startsAt) {
    throw new ApiError(422, "INVALID_SCHEDULE", "Tanggal berakhir harus setelah tanggal mulai.");
  }

  const banner = await prisma.banner.update({
    where: { id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.subtitle !== undefined ? { subtitle: data.subtitle || null } : {}),
      ...(data.badge !== undefined ? { badge: data.badge || null } : {}),
      ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
      ...(data.linkUrl !== undefined ? { linkUrl: data.linkUrl || null } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.startsAt !== undefined ? { startsAt } : {}),
      ...(data.endsAt !== undefined ? { endsAt } : {}),
    },
  });

  await recordAudit({
    adminId: admin.id,
    action: "UPDATE_BANNER",
    oldValue: { id: existing.id, title: existing.title, isActive: existing.isActive },
    newValue: { id: banner.id, title: banner.title, isActive: banner.isActive },
    reason: "Memperbarui banner promosi",
    ...meta,
  });

  return banner;
});

export const DELETE = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const meta = getRequestMeta(req);

  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "BANNER_NOT_FOUND", "Banner tidak ditemukan.");

  await prisma.banner.delete({ where: { id } });

  await recordAudit({
    adminId: admin.id,
    action: "DELETE_BANNER",
    oldValue: { id: existing.id, title: existing.title },
    reason: "Menghapus banner promosi",
    ...meta,
  });

  return { deleted: true };
});
