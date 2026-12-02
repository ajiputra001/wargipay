import { ApiError, jsonOk, readJson, requireApiUser, withApi } from "@/lib/api";
import { profileSchema } from "@/lib/validations";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth/session";
import { serializeSessionUser } from "@/lib/serializers";

export const PATCH = withApi(async (req) => {
  const user = await requireApiUser();
  const data = profileSchema.parse(await readJson(req));

  if (data.phone !== user.phone) {
    const taken = await prisma.user.findUnique({ where: { phone: data.phone }, select: { id: true } });
    if (taken) throw new ApiError(409, "PHONE_TAKEN", "Nomor WhatsApp sudah dipakai akun lain.");
  }
  if (data.email && data.email !== user.email) {
    const taken = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } });
    if (taken) throw new ApiError(409, "EMAIL_TAKEN", "Email sudah dipakai akun lain.");
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      name: data.name,
      phone: data.phone,
      email: data.email ?? null,
    },
    include: { wallet: true },
  });

  await createSession(updated);
  return jsonOk(serializeSessionUser(updated));
});
