import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminUserUpdateSchema } from "@/lib/validations";
import { recordAudit } from "@/lib/audit";
import { toInt } from "@/lib/money";
import {
  serializeAudit,
  serializeDeposit,
  serializeMutation,
  serializeTransaction,
} from "@/lib/serializers";

export const GET = withApi(async (_req, context) => {
  await requireApiAdmin();
  const { id } = await context.params;

  const user = await prisma.user.findUnique({
    where: { id },
    include: { wallet: true },
  });
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");

  const [txAgg, depositAgg, transactions, deposits, mutations, auditLogs] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId: user.id, status: "SUCCESS" },
      _sum: { sellPrice: true },
      _count: true,
    }),
    prisma.deposit.aggregate({
      where: { userId: user.id, status: "SUCCESS" },
      _sum: { totalAmount: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.deposit.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.walletMutation.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.adminAuditLog.findMany({
      where: { targetUserId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        admin: { select: { name: true } },
        targetUser: { select: { name: true } },
      },
    }),
  ]);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    balance: toInt(user.wallet?.balance ?? 0),
    transactionCount: txAgg._count,
    totalDeposit: toInt(depositAgg._sum.totalAmount ?? 0),
    totalOmzet: toInt(txAgg._sum.sellPrice ?? 0),
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    suspendedReason: user.suspendedReason,
    pinLockedUntil: user.pinLockedUntil?.toISOString() ?? null,
    pinSet: Boolean(user.pinHash),
    transactions: transactions.map((tx) => serializeTransaction(tx, true)),
    deposits: deposits.map((deposit) => serializeDeposit(deposit)),
    mutations: mutations.map(serializeMutation),
    auditLogs: auditLogs.map(serializeAudit),
  };
});

export const PATCH = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminUserUpdateSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const target = await prisma.user.findUnique({
    where: { id },
    include: { wallet: true },
  });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");

  if (target.role === "SUPERADMIN" && admin.role !== "SUPERADMIN") {
    throw new ApiError(403, "FORBIDDEN", "Hanya Super Admin yang dapat mengubah akun Super Admin.");
  }
  if (target.role === "ADMIN" && admin.role !== "SUPERADMIN") {
    throw new ApiError(403, "FORBIDDEN", "Hanya Super Admin yang dapat mengubah akun Admin.");
  }
  if (data.role && data.role !== target.role) {
    if (target.id === admin.id) {
      throw new ApiError(400, "SELF_ROLE_CHANGE", "Anda tidak dapat mengubah role akun sendiri.");
    }
    if ((data.role === "ADMIN" || data.role === "SUPERADMIN") && admin.role !== "SUPERADMIN") {
      throw new ApiError(403, "FORBIDDEN", "Hanya Super Admin yang dapat memberikan role admin.");
    }
    if (target.role === "SUPERADMIN" && admin.role !== "SUPERADMIN") {
      throw new ApiError(403, "FORBIDDEN", "Tidak diizinkan.");
    }
  }

  if (data.phone && data.phone !== target.phone) {
    const taken = await prisma.user.findUnique({ where: { phone: data.phone }, select: { id: true } });
    if (taken) throw new ApiError(409, "PHONE_TAKEN", "Nomor WhatsApp sudah dipakai user lain.");
  }
  if (data.email && data.email !== target.email) {
    const taken = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } });
    if (taken) throw new ApiError(409, "EMAIL_TAKEN", "Email sudah dipakai user lain.");
  }

  const roleChanged = Boolean(data.role && data.role !== target.role);
  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
    },
    include: { wallet: true },
  });

  await recordAudit(
    {
      adminId: admin.id,
      targetUserId: target.id,
      action: roleChanged ? "UPDATE_ROLE" : "UPDATE_PROFILE",
      oldValue: {
        name: target.name,
        phone: target.phone,
        email: target.email,
        role: target.role,
      },
      newValue: {
        name: updated.name,
        phone: updated.phone,
        email: updated.email,
        role: updated.role,
      },
      reason: data.reason ?? (roleChanged ? `Perubahan level ke ${updated.role}` : "Pembaruan profil user"),
      ...meta,
    },
    // no transaction needed; audit write is independent
  );

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    phone: updated.phone,
    role: updated.role,
    status: updated.status,
    balance: toInt(updated.wallet?.balance ?? 0),
  };
});
