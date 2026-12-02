import { getRequestMeta, requireApiAdmin, withApi } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { getDigiflazzBalance, isDigiflazzConfigured } from "@/lib/providers/digiflazz";
import {
  extractRejectedIp,
  getVipaymentProfile,
  isVipaymentConfigured,
} from "@/lib/providers/vipayment";

import {
  checkAutogopayConnection,
  isAutogopayConfigured,
} from "@/lib/providers/autogopay";

/**
 * Diagnostik koneksi provider H2H untuk panel admin:
 * status konfigurasi, saldo deposit, dan pesan error mentah dari provider
 * (mis. IP belum di-whitelist).
 */
export const GET = withApi(async () => {
  await requireApiAdmin();

  const [digiflazz, vipayment, autogopay] = await Promise.all([
    isDigiflazzConfigured()
      ? getDigiflazzBalance()
      : Promise.resolve({ balance: null, message: "Belum dikonfigurasi." }),
    isVipaymentConfigured()
      ? getVipaymentProfile()
      : Promise.resolve({
          balance: null,
          profile: null,
          message: "Belum dikonfigurasi.",
          ipBlocked: false,
        }),
    checkAutogopayConnection(),
  ]);

  return {
    digiflazz: {
      configured: isDigiflazzConfigured(),
      balance: digiflazz.balance,
      message: digiflazz.message ?? null,
    },
    vipayment: {
      configured: isVipaymentConfigured(),
      balance: vipayment.balance,
      message: vipayment.message ?? null,
      ipBlocked: Boolean(vipayment.ipBlocked),
      detectedIp: extractRejectedIp(vipayment.message),
      username: vipayment.profile?.username ?? null,
      level: vipayment.profile?.level ?? null,
      fullName: vipayment.profile?.full_name ?? null,
    },
    autogopay: {
      configured: isAutogopayConfigured(),
      ok: autogopay.ok,
      message: autogopay.message ?? null,
    },
  };
});

/** Catat aksi "tes koneksi" ke audit log (dipanggil UI setelah GET). */
export const POST = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const meta = getRequestMeta(req);
  await recordAudit({
    adminId: admin.id,
    action: "TEST_PROVIDER",
    reason: "Tes koneksi provider H2H dari panel admin",
    ...meta,
  });
  return { success: true };
});
