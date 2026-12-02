import type {
  AdminAuditLog,
  Deposit,
  ProductCategory,
  Transaction,
  User,
  Wallet,
  WalletMutation,
} from "@prisma/client";
import { allRolePrices, priceForRole, toInt, toNumber, type ProductWithMarkups } from "@/lib/money";
import type {
  AuditLogDTO,
  DepositDTO,
  ProductCategoryDTO,
  ProductDTO,
  TransactionDTO,
  WalletMutationDTO,
} from "@/types/api";
import type { UserRole as PrismaUserRole } from "@prisma/client";

type UserWithWallet = User & { wallet?: Wallet | null };

export function serializeSessionUser(user: UserWithWallet) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    pinSet: Boolean(user.pinHash),
    avatarUrl: user.avatarUrl,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    wallet: user.wallet
      ? { balance: toInt(user.wallet.balance), currency: user.wallet.currency }
      : null,
  };
}

export function serializeCategory(
  category: ProductCategory & { _count?: { products: number } }
): ProductCategoryDTO {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    type: category.type,
    description: category.description,
    icon: category.icon,
    accent: category.accent,
    productCount: category._count?.products ?? 0,
  };
}

export function serializeProduct(
  product: ProductWithMarkups & {
    category?: Pick<ProductCategory, "name" | "slug"> | null;
  },
  role: PrismaUserRole,
  forAdmin = false
): ProductDTO {
  const pricing = priceForRole(product, role);
  return {
    id: product.id,
    categoryId: product.categoryId,
    categoryName: product.category?.name ?? "",
    categorySlug: product.category?.slug ?? "",
    name: product.name,
    sku: product.sku,
    brand: product.brand,
    family: product.family,
    type: product.type,
    operator: product.operator,
    provider: product.provider,
    description: product.description,
    validity: product.validity,
    isActive: product.isActive,
    inStock: product.inStock,
    requiresZone: product.requiresZone,
    requiresInquiry: product.requiresInquiry,
    adminFee: pricing.adminFee,
    price: pricing.price,
    ...(forAdmin
      ? {
          providerSku: product.providerSku,
          basePrice: pricing.basePrice,
          prices: allRolePrices(product),
          markups: product.markups.map((markup) => ({
            role: markup.role,
            type: markup.type,
            value: toNumber(markup.value),
          })),
        }
      : {}),
  };
}

type TxWithUser = Transaction & {
  user?: Pick<User, "id" | "name" | "phone"> | null;
};

export function serializeTransaction(tx: TxWithUser, includeCost = false): TransactionDTO {
  return {
    id: tx.id,
    refId: tx.refId,
    productName: tx.productName,
    productType: tx.productType,
    operator: tx.operator,
    customerNo: tx.customerNo,
    customerName: tx.customerName,
    zoneId: tx.zoneId,
    sellPrice: toInt(tx.sellPrice),
    adminFee: toInt(tx.adminFee),
    ...(includeCost
      ? { basePrice: toInt(tx.basePrice), profit: toInt(tx.profit) }
      : {}),
    status: tx.status,
    sn: tx.sn,
    provider: tx.provider,
    providerRef: tx.providerRef,
    paymentProvider: tx.paymentProvider ?? null,
    paymentMethod: tx.paymentMethod ?? null,
    paymentRef: tx.paymentRef ?? null,
    payUrl: tx.payUrl ?? null,
    qrString: tx.qrString ?? null,
    vaNumber: tx.vaNumber ?? null,
    expiresAt: tx.expiresAt?.toISOString() ?? null,
    paidAt: tx.paidAt?.toISOString() ?? null,
    failureReason: tx.failureReason,
    inquiryData: (tx.inquiryData as Record<string, unknown> | null) ?? null,
    receiptPrice: tx.receiptPrice === null ? null : toInt(tx.receiptPrice),
    refunded: tx.refunded,
    createdAt: tx.createdAt.toISOString(),
    completedAt: tx.completedAt?.toISOString() ?? null,
    ...(tx.user
      ? { user: { id: tx.user.id, name: tx.user.name, phone: tx.user.phone } }
      : {}),
  };
}

type DepositWithUser = Deposit & {
  user?: Pick<User, "name" | "phone"> | null;
};

export function serializeDeposit(deposit: DepositWithUser): DepositDTO {
  return {
    id: deposit.id,
    refId: deposit.refId,
    userId: deposit.userId,
    ...(deposit.user ? { userName: deposit.user.name, userPhone: deposit.user.phone } : {}),
    method: deposit.method,
    provider: deposit.provider,
    amount: toInt(deposit.amount),
    uniqueCode: deposit.uniqueCode,
    totalAmount: toInt(deposit.totalAmount),
    status: deposit.status,
    payUrl: deposit.payUrl,
    vaNumber: deposit.vaNumber,
    qrString: deposit.qrString,
    instructions: deposit.instructions,
    note: deposit.note,
    expiresAt: deposit.expiresAt.toISOString(),
    paidAt: deposit.paidAt?.toISOString() ?? null,
    approvedById: deposit.approvedById,
    createdAt: deposit.createdAt.toISOString(),
  };
}

export function serializeMutation(mutation: WalletMutation): WalletMutationDTO {
  return {
    id: mutation.id,
    type: mutation.type,
    amount: toInt(mutation.amount),
    balanceBefore: toInt(mutation.balanceBefore),
    balanceAfter: toInt(mutation.balanceAfter),
    referenceType: mutation.referenceType,
    referenceId: mutation.referenceId,
    description: mutation.description,
    createdAt: mutation.createdAt.toISOString(),
  };
}

type AuditWithRelations = AdminAuditLog & {
  admin?: Pick<User, "name"> | null;
  targetUser?: Pick<User, "name"> | null;
};

export function serializeAudit(log: AuditWithRelations): AuditLogDTO {
  return {
    id: log.id,
    action: log.action,
    adminName: log.admin?.name ?? "Sistem",
    targetUserName: log.targetUser?.name ?? null,
    targetUserId: log.targetUserId,
    oldValue: (log.oldValue as Record<string, unknown> | null) ?? null,
    newValue: (log.newValue as Record<string, unknown> | null) ?? null,
    reason: log.reason,
    ipAddress: log.ipAddress,
    createdAt: log.createdAt.toISOString(),
  };
}
