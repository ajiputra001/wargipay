import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminResetSchema } from "@/lib/validations";
import { hashPin } from "@/lib/auth/pin";
import { recordAudit } from "@/lib/audit";
import { assertCanManageUser } from "@/lib/admin-guard";
import { generateTempPin } from "@/lib/utils";

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminResetSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");
  assertCanManageUser(admin, target);

  const temporaryPin = generateTempPin();
  const pinHash = await hashPin(temporaryPin);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { pinHash, pinAttempts: 0, pinLockedUntil: null },
    });
    await recordAudit(
      {
        adminId: admin.id,
        targetUserId: target.id,
        action: "RESET_PIN",
        oldValue: { pinSet: Boolean(target.pinHash), locked: Boolean(target.pinLockedUntil) },
        newValue: { pinSet: true, temporary: true },
        reason: data.reason,
        ...meta,
      },
      tx
    );
  });

  return {
    temporaryPin,
    message: "PIN sementara dibuat. Sampaikan ke pengguna dan minta segera mengganti PIN.",
  };
});
