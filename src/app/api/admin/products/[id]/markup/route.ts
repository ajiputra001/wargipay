import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminMarkupSchema } from "@/lib/validations";
import { recordAudit } from "@/lib/audit";
import { D, toInt } from "@/lib/money";
import { serializeProduct } from "@/lib/serializers";

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminMarkupSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const existing = await prisma.product.findUnique({ where: { id }, include: { markups: true } });
  if (!existing) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");

  const updated = await prisma.$transaction(async (tx) => {
    await tx.productMarkup.deleteMany({ where: { productId: id } });
    if (data.markups.length > 0) {
      await tx.productMarkup.createMany({
        data: data.markups.map((markup) => ({
          productId: id,
          role: markup.role,
          type: markup.type,
          value: D(markup.value),
        })),
      });
    }
    return tx.product.findUniqueOrThrow({
      where: { id },
      include: { markups: true, category: { select: { name: true, slug: true } } },
    });
  });

  await recordAudit({
    adminId: admin.id,
    targetUserId: null,
    action: "UPDATE_PRODUCT",
    oldValue: {
      markups: existing.markups.map((markup) => ({
        role: markup.role,
        type: markup.type,
        value: toInt(markup.value),
      })),
    },
    newValue: {
      markups: updated.markups.map((markup) => ({
        role: markup.role,
        type: markup.type,
        value: toInt(markup.value),
      })),
    },
    reason: `Ubah markup ${updated.name}`,
    ...meta,
  });

  return serializeProduct(updated, admin.role, true);
});
