import { getRequestMeta, readJson, requireApiAdmin, withApi } from "@/lib/api";
import { settingsSchema } from "@/lib/validations";
import { getAppSettings, updateAppSettings } from "@/lib/settings";
import { recordAudit } from "@/lib/audit";
import { isDigiflazzConfigured } from "@/lib/providers/digiflazz";
import { isVipaymentConfigured } from "@/lib/providers/vipayment";
import { isTripayConfigured } from "@/lib/providers/tripay";
import { isAutogopayConfigured } from "@/lib/providers/autogopay";

export const GET = withApi(async () => {
  await requireApiAdmin();
  const settings = await getAppSettings();
  return {
    settings,
    providers: {
      digiflazzConfigured: isDigiflazzConfigured(),
      digiflazzWebhookConfigured: Boolean(process.env.DIGIFLAZZ_WEBHOOK_SECRET),
      vipaymentConfigured: isVipaymentConfigured(),
      autogopayConfigured: isAutogopayConfigured(),
      tripayConfigured: isTripayConfigured(),
      whatsappConfigured: Boolean(
        (settings.whatsappGatewayUrl || process.env.WHATSAPP_GATEWAY_URL) &&
          process.env.WHATSAPP_GATEWAY_TOKEN
      ),
    },
  };
});

export const PUT = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const data = settingsSchema.parse(await readJson(req));
  const meta = getRequestMeta(req);
  const before = await getAppSettings();

  const patch = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined)
  );
  const after = await updateAppSettings(patch);

  await recordAudit({
    adminId: admin.id,
    action: "UPDATE_SETTINGS",
    oldValue: {
      bankBca: before.bankBca,
      bankBri: before.bankBri,
      whatsappGatewayUrl: before.whatsappGatewayUrl,
      maintenanceMode: before.maintenanceMode,
    },
    newValue: {
      bankBca: after.bankBca,
      bankBri: after.bankBri,
      whatsappGatewayUrl: after.whatsappGatewayUrl,
      maintenanceMode: after.maintenanceMode,
    },
    reason: "Pembaruan pengaturan aplikasi",
    ...meta,
  });

  return after;
});
