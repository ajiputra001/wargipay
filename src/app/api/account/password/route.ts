import { ApiError, readJson, requireApiUser, withApi } from "@/lib/api";
import { changePasswordSchema } from "@/lib/validations";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";

export const POST = withApi(async (req) => {
  const user = await requireApiUser();
  const data = changePasswordSchema.parse(await readJson(req));

  const valid = await verifyPassword(data.currentPassword, user.passwordHash);
  if (!valid) throw new ApiError(400, "INVALID_PASSWORD", "Password saat ini tidak sesuai.");

  const passwordHash = await hashPassword(data.newPassword);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

  return { updated: true, message: "Password berhasil diperbarui." };
});
