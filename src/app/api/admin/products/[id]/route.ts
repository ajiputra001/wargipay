import type { Operator } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { adminProductUpdateSchema } from "@/lib/validations";
import { serializeProduct } from "@/lib/serializers";
import { recordAudit } from "@/lib/audit";
import { D, toInt } from "@/lib/money";

export const PATCH = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminProductUpdateSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const existing = await prisma.product.findUnique({ where: { id }, include: { markups: true } });
  if (!existing) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");

  if (data.categoryId) {
    const category = await prisma.productCategory.findUnique({ where: { id: data.categoryId } });
    if (!category) throw new ApiError(404, "CATEGORY_NOT_FOUND", "Kategori tidak ditemukan.");
  }
  if (data.sku && data.sku !== existing.sku) {
    const duplicate = await prisma.product.findUnique({ where: { sku: data.sku } });
    if (duplicate) throw new ApiError(409, "SKU_TAKEN", "SKU produk sudah digunakan.");
  }

  const { markups, ...fields } = data;

  const updated = await prisma.$transaction(async (tx) => {
    if (markups) {
      await tx.productMarkup.deleteMany({ where: { productId: id } });
      if (markups.length > 0) {
        await tx.productMarkup.createMany({
          data: markups.map((markup) => ({
            productId: id,
            role: markup.role,
            type: markup.type,
            value: D(markup.value),
          })),
        });
      }
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(fields.categoryId !== undefined ? { categoryId: fields.categoryId } : {}),
        ...(fields.name !== undefined ? { name: fields.name } : {}),
        ...(fields.sku !== undefined ? { sku: fields.sku } : {}),
        ...(fields.providerSku !== undefined ? { providerSku: fields.providerSku || null } : {}),
        ...(fields.provider !== undefined ? { provider: fields.provider } : {}),
        ...(fields.type !== undefined ? { type: fields.type } : {}),
        ...(fields.operator !== undefined ? { operator: fields.operator as Operator } : {}),
        ...(fields.costPrice !== undefined ? { costPrice: D(fields.costPrice) } : {}),
        ...(fields.adminFee !== undefined ? { adminFee: D(fields.adminFee) } : {}),
        ...(fields.description !== undefined ? { description: fields.description || null } : {}),
        ...(fields.validity !== undefined ? { validity: fields.validity || null } : {}),
        ...(fields.isActive !== undefined ? { isActive: fields.isActive } : {}),
        ...(fields.inStock !== undefined ? { inStock: fields.inStock } : {}),
        ...(fields.requiresZone !== undefined ? { requiresZone: fields.requiresZone } : {}),
        ...(fields.requiresInquiry !== undefined
          ? { requiresInquiry: fields.requiresInquiry }
          : {}),
      },
      include: { markups: true, category: { select: { name: true, slug: true } } },
    });
  });

  await recordAudit({
    adminId: admin.id,
    action: data.isActive !== undefined && Object.keys(fields).length === 1 ? "TOGGLE_PRODUCT" : "UPDATE_PRODUCT",
    oldValue: {
      name: existing.name,
      sku: existing.sku,
      costPrice: toInt(existing.costPrice),
      adminFee: toInt(existing.adminFee),
      isActive: existing.isActive,
      inStock: existing.inStock,
      markups: existing.markups.map((markup) => ({
        role: markup.role,
        type: markup.type,
        value: toInt(markup.value),
      })),
    },
    newValue: {
      name: updated.name,
      sku: updated.sku,
      costPrice: toInt(updated.costPrice),
      adminFee: toInt(updated.adminFee),
      isActive: updated.isActive,
      inStock: updated.inStock,
      markups: updated.markups.map((markup) => ({
        role: markup.role,
        type: markup.type,
        value: toInt(markup.value),
      })),
    },
    reason: "Pembaruan produk / markup",
    ...meta,
  });

  return serializeProduct(updated, admin.role, true);
});

export const DELETE = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const meta = getRequestMeta(req);
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");

  const updated = await prisma.product.update({
    where: { id },
    data: { isActive: false },
    include: { markups: true, category: { select: { name: true, slug: true } } },
  });

  await recordAudit({
    adminId: admin.id,
    action: "DELETE_PRODUCT",
    oldValue: { name: existing.name, isActive: existing.isActive },
    newValue: { name: updated.name, isActive: updated.isActive, softDeleted: true },
    reason: "Menonaktifkan produk",
    ...meta,
  });

  return { deleted: true, softDeleted: true };
});
