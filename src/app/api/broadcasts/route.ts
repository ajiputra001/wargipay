import { requireApiUser, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Pesan broadcast (pengumuman) yang sudah dipublikasikan admin.
 * Aplikasi native menampilkannya sebagai kartu informasi di beranda.
 */
export const GET = withApi(async () => {
  const user = await requireApiUser();

  const audience =
    user.role === "ADMIN" || user.role === "SUPERADMIN"
      ? undefined
      : { in: ["ALL", user.role] };

  const items = await prisma.broadcast.findMany({
    where: {
      isPublished: true,
      ...(audience ? { audience } : {}),
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 40,
  });

  return items.map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    imageUrl: item.imageUrl,
    linkUrl: item.linkUrl,
    audience: item.audience,
    publishedAt: (item.publishedAt ?? item.createdAt).toISOString(),
  }));
});
