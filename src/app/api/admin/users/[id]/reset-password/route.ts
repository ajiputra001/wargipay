import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminResetSchema } from "@/lib/validations";
import { hashPassword } from "@/lib/auth/password";
import { recordAudit } from "@/lib/audit";
import { assertCanManageUser } from "@/lib/admin-guard";
import { generateTempPassword } from "@/lib/utils";

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminResetSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");
  if (target.id === admin.id) {
    throw new ApiError(400, "SELF_ACTION", "Gunakan menu Akun untuk mengganti password sendiri.");
  }
  assertCanManageUser(admin, target);

  const temporaryPassword = generateTempPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: target.id }, data: { passwordHash } });
    await recordAudit(
      {
        adminId: admin.id,
        targetUserId: target.id,
        action: "RESET_PASSWORD",
        oldValue: { passwordReset: false },
        newValue: { passwordReset: true, temporary: true },
        reason: data.reason,
        ...meta,
      },
      tx
    );
  });

  return {
    temporaryPassword,
    message: "Password sementara dibuat. Minta pengguna segera mengganti password setelah masuk.",
  };
});
