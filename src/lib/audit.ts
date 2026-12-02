import { Prisma, type AdminAuditAction } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type AuditInput = {
  adminId: string;
  targetUserId?: string | null;
  action: AdminAuditAction;
  oldValue?: Prisma.InputJsonValue;
  newValue?: Prisma.InputJsonValue;
  reason?: string | null;
  ipAddress?: string;
  userAgent?: string;
};

type AuditDb = Pick<Prisma.TransactionClient, "adminAuditLog">;

export async function recordAudit(input: AuditInput, tx?: Prisma.TransactionClient) {
  const db: AuditDb = tx ?? prisma;
  return db.adminAuditLog.create({
    data: {
      adminId: input.adminId,
      targetUserId: input.targetUserId ?? null,
      action: input.action,
      oldValue: input.oldValue,
      newValue: input.newValue,
      reason: input.reason,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    },
  });
}
