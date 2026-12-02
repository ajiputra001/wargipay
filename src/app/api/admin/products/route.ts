import { Prisma, type Operator, type ProductType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ApiError,
  getRequestMeta,
  parseLimit,
  parsePage,
  readJson,
  requireApiAdmin,
  withApi,
} from "@/lib/api";
import { adminProductSchema } from "@/lib/validations";
import { serializeProduct } from "@/lib/serializers";
import { recordAudit } from "@/lib/audit";
import { D, toInt } from "@/lib/money";

export const GET = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const limit = parseLimit(url.searchParams.get("limit"), 20, 100);
  const search = url.searchParams.get("search")?.trim();
  const categoryId = url.searchParams.get("categoryId");
  const type = url.searchParams.get("type") as ProductType | null;
  const status = url.searchParams.get("status");

  const where: Prisma.ProductWhereInput = {
    ...(categoryId ? { categoryId } : {}),
    ...(type ? { type } : {}),
    ...(status === "ACTIVE" ? { isActive: true } : status === "INACTIVE" ? { isActive: false } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { sku: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [products, total, summaryTotal, activeCount, totalOutOfStock, inactiveCount] =
    await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }, { costPrice: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          markups: true,
          category: { select: { name: true, slug: true } },
        },
      }),
      prisma.product.count({ where }),
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.count({ where: { inStock: false } }),
      prisma.product.count({ where: { isActive: false } }),
    ]);

  return {
    items: products.map((product) => serializeProduct(product, admin.role, true)),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    summary: {
      total: summaryTotal,
      active: activeCount,
      outOfStock: totalOutOfStock,
      inactive: inactiveCount,
    },
  };
});

export const POST = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const data = adminProductSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const category = await prisma.productCategory.findUnique({ where: { id: data.categoryId } });
  if (!category) throw new ApiError(404, "CATEGORY_NOT_FOUND", "Kategori produk tidak ditemukan.");
  const duplicate = await prisma.product.findUnique({ where: { sku: data.sku } });
  if (duplicate) throw new ApiError(409, "SKU_TAKEN", "SKU produk sudah digunakan.");

  const product = await prisma.product.create({
    data: {
      categoryId: data.categoryId,
      name: data.name,
      sku: data.sku,
      providerSku: data.providerSku || null,
      type: data.type,
      operator: data.operator as Operator,
      provider: data.provider ?? "DIGIFLAZZ",
      costPrice: D(data.costPrice),
      adminFee: D(data.adminFee ?? 0),
      description: data.description || null,
      validity: data.validity || null,
      isActive: data.isActive ?? true,
      inStock: data.inStock ?? true,
      requiresZone: data.requiresZone ?? false,
      requiresInquiry: data.requiresInquiry ?? false,
      markups: {
        create: (data.markups ?? []).map((markup) => ({
          role: markup.role,
          type: markup.type,
          value: D(markup.value),
        })),
      },
    },
    include: { markups: true, category: { select: { name: true, slug: true } } },
  });

  await recordAudit({
    adminId: admin.id,
    action: "CREATE_PRODUCT",
    oldValue: {},
    newValue: {
      id: product.id,
      name: product.name,
      sku: product.sku,
      costPrice: toInt(product.costPrice),
      type: product.type,
    },
    reason: "Menambahkan produk baru",
    ...meta,
  });

  return serializeProduct(product, admin.role, true);
});
