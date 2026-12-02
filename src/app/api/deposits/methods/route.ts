import { requireApiUser, withApi } from "@/lib/api";
import { getDepositMethods } from "@/lib/settings";
import { resolvePaymentProvider } from "@/lib/services/deposit-service";

export const GET = withApi(async () => {
  await requireApiUser();
  const allMethods = await getDepositMethods();

  // Hanya tampilkan metode yang gateway-nya benar-benar siap
  // (manual selalu tersedia, QRIS butuh AutoGoPay/Tripay, VA butuh Tripay).
  const methods = allMethods.filter((method) => resolvePaymentProvider(method.id) !== null);

  return methods.map((method) => {
    const provider = resolvePaymentProvider(method.id);
    return {
      id: method.id,
      group: method.group,
      label: method.label,
      short: method.short,
      provider,
      account: method.account ?? null,
      accountName: method.accountName ?? null,
      icon: method.icon,
      note: provider === "AUTOGOPAY" ? "QRIS instan · saldo masuk otomatis" : method.note,
    };
  });
});
