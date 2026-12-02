import { jsonOk, withApi } from "@/lib/api";
import { destroySession } from "@/lib/auth/session";

export const POST = withApi(async () => {
  await destroySession();
  return jsonOk({ loggedOut: true });
});
