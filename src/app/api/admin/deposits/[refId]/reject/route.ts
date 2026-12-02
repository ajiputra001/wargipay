import { z } from "zod";
import { getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { rejectDeposit } from "@/lib/services/deposit-service";

const schema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const POST = withApi(async (req, context) => {
  const admin = await requireApiAdmin();
  const { refId } = await context.params;
  const body = await readJson(req).catch(() => ({}));
  const { reason } = schema.parse(body ?? {});
  const meta = getRequestMeta(req);
  const deposit = await rejectDeposit({ refId, admin, reason, ...meta });
  return { deposit };
});
