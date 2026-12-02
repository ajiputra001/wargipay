import { ApiError, getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminStatusSchema } from "@/lib/validations";
import { recordAudit } from "@/lib/audit";
import { assertCanManageUser } from "@/lib/admin-guard";

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { id } = await context.params;
  const data = adminStatusSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");
  assertCanManageUser(admin, target, { destructive: true });
  if (data.status === "SUSPENDED" && target.id === admin.id) {
    throw new ApiError(400, "SELF_ACTION", "Anda tidak dapat memblokir akun sendiri.");
  }
  if (target.role === "SUPERADMIN" && data.status === "SUSPENDED") {
    throw new ApiError(403, "FORBIDDEN", "Akun Super Admin tidak dapat diblokir.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: target.id },
      data: {
        status: data.status,
        suspendedReason: data.status === "SUSPENDED" ? data.reason : null,
      },
    });
    await recordAudit(
      {
        adminId: admin.id,
        targetUserId: target.id,
        action: data.status === "SUSPENDED" ? "SUSPEND_USER" : "ACTIVATE_USER",
        oldValue: { status: target.status, reason: target.suspendedReason },
        newValue: { status: data.status, reason: data.reason },
        reason: data.reason,
        ...meta,
      },
      tx
    );
    return user;
  });

  return {
    id: updated.id,
    status: updated.status,
    suspendedReason: updated.suspendedReason,
    message:
      data.status === "SUSPENDED"
        ? "Akun berhasil diblokir. User tidak dapat login maupun bertransaksi."
        : "Akun berhasil diaktifkan kembali.",
  };
});
