import { subDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { getRequestMeta, requireApiAdmin, withApi } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { checkProviderStatus, isProviderConfigured } from "@/lib/providers";
import { finalizeFailure, finalizeSuccess } from "@/lib/services/transaction-service";

const POSTPAID_TYPES = ["PLN_PASCABAYAR", "PDAM", "BPJS", "INTERNET", "TV"];

/**
 * Rekonsiliasi transaksi PENDING ke provider H2H.
 *
 * Berguna saat webhook provider belum/tidak terpasang:
 * status dicek langsung ke provider memakai ref_id (Digiflazz) atau trxid
 * (VIP Reseller). Idempoten karena finalizer hanya mengubah PENDING.
 */
export const POST = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const meta = getRequestMeta(req);

  const pending = await prisma.transaction.findMany({
    where: {
      status: "PENDING",
      createdAt: { gte: subDays(new Date(), 7) },
      provider: { in: ["DIGIFLAZZ", "VIPAYMENT"] },
    },
    include: { product: true },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  let checked = 0;
  let success = 0;
  let failed = 0;
  let stillPending = 0;
  let skipped = 0;

  for (const transaction of pending) {
    if (!transaction.product || !isProviderConfigured(transaction.product.provider)) {
      skipped += 1;
      continue;
    }
    // VIP Reseller belum punya transaksi tanpa trxid yang bisa dicek.
    if (transaction.product.provider === "VIPAYMENT" && !transaction.providerRef) {
      skipped += 1;
      continue;
    }

    checked += 1;
    try {
      const outcome = await checkProviderStatus({
        product: transaction.product,
        customerNo: transaction.customerNo,
        refId: transaction.refId,
        providerRef: transaction.providerRef,
        isPostpaid: POSTPAID_TYPES.includes(transaction.productType),
      });

      if (outcome.status === "SUCCESS") {
        await finalizeSuccess(
          transaction.refId,
          outcome.sn,
          outcome.providerRef ?? transaction.providerRef ?? undefined
        );
        success += 1;
      } else if (outcome.status === "FAILED") {
        await finalizeFailure(transaction.refId, outcome.message);
        failed += 1;
      } else {
        stillPending += 1;
      }
    } catch (error) {
      console.error(`[reconcile] ${transaction.refId}`, error);
      stillPending += 1;
    }
  }

  const result = { checked, success, failed, pending: stillPending, skipped, scanned: pending.length };

  await recordAudit({
    adminId: admin.id,
    action: "RECONCILE_TRANSACTIONS",
    newValue: result,
    reason: "Rekonsiliasi status transaksi PENDING ke provider H2H",
    ...meta,
  });

  return {
    ...result,
    message:
      pending.length === 0
        ? "Tidak ada transaksi PENDING."
        : `Cek ${checked} transaksi: ${success} sukses, ${failed} gagal (direfund), ${stillPending} masih pending, ${skipped} dilewati.`,
  };
});
