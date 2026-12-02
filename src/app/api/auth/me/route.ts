import { requireApiUser, withApi } from "@/lib/api";
import { serializeSessionUser } from "@/lib/serializers";

export const GET = withApi(async () => {
  const user = await requireApiUser();
  return {
    ...serializeSessionUser(user),
    pinAttempts: user.pinAttempts,
    pinLockedUntil: user.pinLockedUntil?.toISOString() ?? null,
  };
});
