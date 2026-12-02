import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const PATCH = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const body = (await readJson(req)) as { publish?: boolean };
  const meta = getRequestMeta(req);

  const existing = await prisma.broadcast.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "BROADCAST_NOT_FOUND", "Broadcast tidak ditemukan.");

  const publish = body.publish !== false;
  const updated = await prisma.broadcast.update({
    where: { id },
    data: {
      isPublished: publish,
      publishedAt: publish ? existing.publishedAt ?? new Date() : null,
    },
  });

  await recordAudit({
    adminId: admin.id,
    action: "SEND_BROADCAST",
    oldValue: { id: existing.id, published: existing.isPublished },
    newValue: { id: updated.id, published: updated.isPublished },
    reason: publish ? "Menerbitkan broadcast" : "Menarik broadcast",
    ...meta,
  });

  return updated;
});

export const DELETE = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const meta = getRequestMeta(req);

  const existing = await prisma.broadcast.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "BROADCAST_NOT_FOUND", "Broadcast tidak ditemukan.");

  await prisma.broadcast.delete({ where: { id } });

  await recordAudit({
    adminId: admin.id,
    action: "DELETE_BROADCAST",
    oldValue: { id: existing.id, title: existing.title },
    reason: "Menghapus broadcast",
    ...meta,
  });

  return { deleted: true };
});
