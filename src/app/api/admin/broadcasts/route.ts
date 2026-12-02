import { getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { broadcastSchema } from "@/lib/validations";
import { recordAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const GET = withApi(async () => {
  await requireApiAdmin();
  return prisma.broadcast.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 100,
  });
});

export const POST = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const data = broadcastSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);
  const publish = data.publish ?? true;

  const broadcast = await prisma.broadcast.create({
    data: {
      title: data.title,
      body: data.body,
      imageUrl: data.imageUrl || null,
      linkUrl: data.linkUrl || null,
      audience: data.audience ?? "ALL",
      isPublished: publish,
      publishedAt: publish ? new Date() : null,
      createdById: admin.id,
    },
  });

  await recordAudit({
    adminId: admin.id,
    action: "SEND_BROADCAST",
    newValue: { id: broadcast.id, title: broadcast.title, audience: broadcast.audience, published: publish },
    reason: publish ? "Mengirim broadcast ke aplikasi" : "Menyimpan draft broadcast",
    ...meta,
  });

  return broadcast;
});
