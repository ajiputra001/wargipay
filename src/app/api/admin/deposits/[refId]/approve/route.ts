import { z } from "zod";
import { getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { approveDeposit } from "@/lib/services/deposit-service";

const schema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { refId } = await context.params;
  const body = await readJson(req).catch(() => ({}));
  const { reason } = schema.parse(body ?? {});
  const meta = getRequestMeta(req);
  const result = await approveDeposit({ refId, admin, reason, ...meta });
  return result;
});
