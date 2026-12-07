import {
  Prisma,
  type Product,
  type ProductMarkup,
  type ProductProvider,
  type Transaction,
  type User,
} from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { calculateSellingPrice, D, resolveMarkup, toInt } from "@/lib/money";
import { creditWallet, debitWallet } from "@/lib/wallet";
import { verifyUserPin } from "@/lib/auth/pin";
import {
  checkProviderStatus,
  isProviderConfigured,
  purchasePostpaid,
  purchasePrepaid,
  resolveProductProvider,
} from "@/lib/providers";
import { verifyInquiryToken } from "@/lib/providers/inquiry";
import { generateRefId, isValidPhone, normalizePhone } from "@/lib/utils";
import { detectOperator, OPERATORS } from "@/lib/operators";
import { createAutogopayPayment, isAutogopayConfigured } from "@/lib/providers/autogopay";
import { rateLimit } from "@/lib/rate-limit";
import { createTripayPayment, isTripayConfigured } from "@/lib/providers/tripay";
import { serializeTransaction } from "@/lib/serializers";
import {
  transactionFailedMessage,
  transactionSuccessMessage,
  sendWhatsApp,
} from "@/lib/whatsapp";

type ProductWithCategory = Product & {
  category: { name: string; slug: string; type: string; isActive?: boolean } | null;
  markups: ProductMarkup[];
};

export type PurchaseInput = {
  productId: string;
  customerNo: string;
  zoneId?: string;
  pin: string;
  idempotencyKey: string;
  inquiryToken?: string;
};

function serializeForUser(tx: Transaction, user: { name: string; phone: string; id: string }) {
  return serializeTransaction({
    ...tx,
    user: { id: user.id, name: user.name, phone: user.phone },
  });
}

export type PurchaseDraft = {
  existing?: Transaction & { user?: { id: string; name: string; phone: string } | null };
  product: ProductWithCategory;
  provider: ProductProvider;
  customerNo: string;
  zoneId?: string;
  customerName: string | null;
  basePrice: Prisma.Decimal;
  adminFee: Prisma.Decimal;
  sellPrice: Prisma.Decimal;
  profit: Prisma.Decimal;
  inquiryData?: Prisma.InputJsonValue;
  isPascabayar: boolean;
  refId: string;
  providerRef: string | null;
};

/**
 * Validasi produk, nomor tujuan, dan perhitungan harga.
 * Dipakai oleh pembelian saldo maupun pembayaran langsung (QRIS/VA).
 */
export async function buildPurchaseDraft(
  user: User,
  input: PurchaseInput
): Promise<PurchaseDraft> {
  const existing = await prisma.transaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  if (existing) {
    if (existing.userId !== user.id) {
      throw new ApiError(409, "IDEMPOTENCY_CONFLICT", "Idempotency key sudah digunakan.");
    }
    return { existing } as unknown as PurchaseDraft;
  }

  const product = (await prisma.product.findUnique({
    where: { id: input.productId },
    include: {
      category: { select: { name: true, slug: true, type: true, isActive: true } },
      markups: true,
    },
  })) as ProductWithCategory | null;

  if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
  if (!product.isActive) throw new ApiError(400, "PRODUCT_INACTIVE", "Produk sedang tidak aktif.");
  if (!product.inStock) throw new ApiError(400, "OUT_OF_STOCK", "Stok produk sedang habis.");
  if (!product.category?.isActive) throw new ApiError(400, "INVALID_PRODUCT", "Kategori produk sedang tidak aktif.");

  // Produk MANUAL tidak boleh dibeli otomatis; provider lain divalidasi kredensialnya.
  const provider = resolveProductProvider(product);
  if (!isProviderConfigured(provider)) {
    throw new ApiError(
      503,
      "PROVIDER_NOT_CONFIGURED",
      "Layanan pembelian sedang tidak tersedia. Provider H2H belum dikonfigurasi."
    );
  }

  let customerNo = input.customerNo.trim();
  if (!customerNo) throw new ApiError(400, "CUSTOMER_REQUIRED", "Nomor tujuan wajib diisi.");
  if (["PULSA", "DATA", "MASA_AKTIF", "E_WALLET"].includes(product.type)) {
    customerNo = normalizePhone(customerNo);
    if (!isValidPhone(customerNo)) {
      throw new ApiError(
        400,
        "INVALID_PHONE",
        "Nomor HP tidak valid. Gunakan format Indonesia, contoh 081234567890."
      );
    }
  }
  if (["PULSA", "DATA", "MASA_AKTIF"].includes(product.type)) {
    const destination = detectOperator(customerNo);
    if (destination && destination.id !== product.operator && OPERATORS.some((operator) => operator.id === product.operator)) {
      throw new ApiError(400, "OPERATOR_MISMATCH", `Pilih produk ${destination.name} untuk nomor tujuan ini.`);
    }
  }
  if (product.requiresZone && !input.zoneId?.trim()) {
    throw new ApiError(400, "ZONE_REQUIRED", "Zone ID wajib diisi untuk produk game ini.");
  }

  // ── Build the bill / inquiry context ──────────────────────────────────────
  let basePrice = D(product.costPrice);
  let adminFee = D(product.adminFee);
  let customerName: string | null = null;
  let inquiryData: Prisma.InputJsonValue | undefined;
  let providerRef: string | null = null;

  const isPascabayar =
    product.category.type === "PASCABAYAR" ||
    ["PLN_PASCABAYAR", "PDAM", "BPJS", "INTERNET", "TV"].includes(product.type);

  const markupRule = resolveMarkup(product, user.role);
  let sellPrice: Prisma.Decimal;
  let profit: Prisma.Decimal;
  let refId: string;

  if (isPascabayar) {
    const token = input.inquiryToken ? verifyInquiryToken(input.inquiryToken) : null;
    const validToken =
      token &&
      token.kind === "PASCABAYAR" &&
      token.productId === product.id &&
      token.customerNo === customerNo &&
      typeof token.providerCost === "number" &&
      typeof token.providerRef === "string" &&
      typeof token.totalAmount === "number" &&
      typeof token.markupAmount === "number";

    if (!validToken || !token) {
      throw new ApiError(
        400,
        "BILL_INQUIRY_REQUIRED",
        "Sesi cek tagihan tidak valid atau sudah kedaluwarsa. Silakan cek tagihan ulang."
      );
    }

    // ref_id pembayaran WAJIB sama dengan ref_id inquiry Digiflazz.
    refId = token.providerRef as string;
    const existingBill = await prisma.transaction.findUnique({
      where: { refId },
      include: { user: { select: { id: true, name: true, phone: true } } },
    });
    if (existingBill) {
      if (existingBill.userId !== user.id) {
        throw new ApiError(409, "BILL_ALREADY_USED", "Tagihan ini sudah diproses.");
      }
      return { existing: existingBill } as unknown as PurchaseDraft;
    }

    providerRef = token.providerRef as string;
    basePrice = D(token.providerCost as number);
    adminFee = D(token.providerAdmin ?? 0);
    customerName = token.customerName;
    sellPrice = D(token.totalAmount as number);
    profit = D(token.markupAmount as number);
    inquiryData = {
      billAmount: token.billAmount,
      adminFee: adminFee.toNumber(),
      period: token.period,
      customerName: token.customerName,
      biller: product.name,
      providerRef: token.providerRef,
      providerCost: token.providerCost,
    };
  } else {
    refId = generateRefId("TRX");
    if (product.type === "PLN_TOKEN") {
      const digits = customerNo.replace(/\D/g, "");
      if (digits.length < 11 || digits.length > 12) {
        throw new ApiError(400, "INVALID_METER", "ID Pelanggan / nomor meter PLN harus 11–12 digit.");
      }
      // Digiflazz mewajibkan cek ID pelanggan (inquiry) sebelum pembelian.
      // VIP Reseller tidak menyediakan endpoint inquiry PLN, jadi langsung order.
      const token = input.inquiryToken ? verifyInquiryToken(input.inquiryToken) : null;
      if (provider === "DIGIFLAZZ") {
        if (!token || token.kind !== "PLN" || token.customerNo !== customerNo) {
          throw new ApiError(
            400,
            "PLN_INQUIRY_REQUIRED",
            "Cek ID pelanggan terlebih dahulu sebelum membeli token listrik."
          );
        }
        customerName = token.customerName;
      }
      inquiryData = {
        ...(token?.customerName ? { customerName: token.customerName } : {}),
        meterNo: customerNo,
      };
    }
    const pricing = calculateSellingPrice(basePrice, adminFee, markupRule);
    sellPrice = pricing.sellPrice;
    profit = pricing.profit;
  }

  return {
    product,
    provider,
    customerNo,
    zoneId: input.zoneId?.trim() || undefined,
    customerName,
    basePrice,
    adminFee,
    sellPrice,
    profit,
    inquiryData,
    isPascabayar,
    refId,
    providerRef,
  };
}

type DispatchParams = {
  transaction: Transaction;
  product: ProductWithCategory;
  customerNo: string;
  zoneId?: string;
  isPascabayar: boolean;
  sellPrice: Prisma.Decimal;
  refId: string;
  providerRef: string | null;
  user: { id: string; name: string; phone: string };
};

// ── Re-check cepat pasca order ────────────────────────────────────────────────

/**
 * Provider H2H sering menjawab "pending" karena order masuk antrean
 * (terutama token PLN yang bisa menunggu beberapa menit). Daripada
 * menunggu webhook atau cron rekonsiliasi 3 menit, jadwalkan pengecekan
 * status agresif di background: 8s → 20s → 40s → 70s → 110s.
 *
 * Semua pengecekan memakai ref_id yang sama (mekanisme resmi Digiflazz /
 * trxid VIP untuk status check) sehingga tidak akan membuat order ganda.
 */
const fastRecheckDelays = [8_000, 20_000, 40_000, 70_000, 110_000];
const fastRecheckTimers = new Map<string, NodeJS.Timeout[]>();

export function scheduleFastRecheck(refId: string) {
  if (fastRecheckTimers.has(refId)) return;
  const timers = fastRecheckDelays.map((delay) =>
    setTimeout(
      () => {
        void (async () => {
          try {
            const current = await prisma.transaction.findUnique({
              where: { refId },
              select: { status: true },
            });
            if (!current) return clearFastRecheck(refId);
            if (current.status !== "PENDING") return clearFastRecheck(refId);
            // force: pacing scheduler sudah >= 12 detik antar pengecekan.
            const updated = await retryTransaction(refId, true);
            if (!updated || updated.status !== "PENDING") clearFastRecheck(refId);
          } catch {
            clearFastRecheck(refId);
            // diamkan — cron rekonsiliasi tetap jalan sebagai jaring pengaman.
          }
        })();
      },
      delay
    )
  );
  timers.forEach((timer) => timer.unref?.());
  fastRecheckTimers.set(refId, timers);
}

function clearFastRecheck(refId: string) {
  const timers = fastRecheckTimers.get(refId);
  if (!timers) return;
  timers.forEach((timer) => clearTimeout(timer));
  fastRecheckTimers.delete(refId);
}

/** Kirim order ke provider H2H lalu finalisasi hasilnya. */
async function dispatchPurchase(params: DispatchParams): Promise<Transaction> {
  const { transaction, product, customerNo, zoneId, isPascabayar, sellPrice, refId, providerRef, user } =
    params;

  try {
    const outcome = isPascabayar
      ? await purchasePostpaid({ product, customerNo, refId })
      : await purchasePrepaid({ product, customerNo, zoneId, refId });

    if (outcome.status === "SUCCESS") {
      if (typeof outcome.costPrice === "number" && outcome.costPrice > 0) {
        const actualCost = D(outcome.costPrice);
        await prisma.transaction.update({
          where: { refId },
          data: {
            basePrice: actualCost,
            profit: sellPrice.sub(actualCost),
            ...(typeof outcome.adminFee === "number" ? { adminFee: D(outcome.adminFee) } : {}),
          },
        });
      }
      const updated = await finalizeSuccess(
        refId,
        outcome.sn,
        outcome.providerRef ?? providerRef ?? undefined
      );
      return updated ?? transaction;
    }
    if (outcome.status === "FAILED") {
      const failed = await finalizeFailure(refId, outcome.message);
      return failed ?? transaction;
    }

    // Simpan ID provider (mis. trxid VIP Reseller) agar transaksi bisa dicek ulang.
    await prisma.transaction.updateMany({
      where: { refId, status: "PENDING" },
      data: {
        failureReason: outcome.message,
        ...(outcome.providerRef ? { providerRef: outcome.providerRef } : {}),
      },
    });
    // "Sat set": mulai polling cepat di background agar resolved secepatnya.
    scheduleFastRecheck(refId);
    return (await prisma.transaction.findUnique({ where: { refId } })) ?? transaction;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses transaksi ke provider.";

    // Timeout / koneksi putus tidak membuktikan order gagal: provider mungkin
    // sudah memprosesnya. Pertahankan PENDING dan rekonsiliasi dengan ref yang sama.
    console.error(`[transaction] Provider result uncertain for ${refId}:`, message);
    await prisma.transaction.updateMany({
      where: { refId, status: "PENDING" },
      data: {
        failureReason: "Respons provider belum dapat dikonfirmasi. Status akan dicek ulang dengan referensi yang sama.",
      },
    });
    // Result uncertain: provider mungkin sudah memproses — cek cepat juga.
    scheduleFastRecheck(refId);
    return (await prisma.transaction.findUnique({ where: { refId } })) ?? transaction;
  }
}

export async function createPurchase(params: {
  user: User;
  input: PurchaseInput;
  ipAddress?: string;
}) {
  const { user, input } = params;

  const draft = await buildPurchaseDraft(user, input);
  if (draft.existing) {
    return serializeTransaction(draft.existing);
  }

  const {
    product,
    customerNo,
    zoneId,
    customerName,
    basePrice,
    adminFee,
    sellPrice,
    profit,
    inquiryData,
    isPascabayar,
    refId,
    providerRef,
  } = draft;

  // ── Verify PIN (persistent DB attempt counter + lock) ─────────────────────
  await verifyUserPin(user.id, input.pin);

  // ── Atomic debit + create PENDING transaction ─────────────────────────────
  let transaction: Transaction;
  try {
    transaction = await prisma.$transaction(
      async (tx) => {
        await debitWallet(tx, {
          userId: user.id,
          amount: sellPrice,
          type: "PURCHASE",
          description: `Pembelian ${product.name} · ${customerNo}`,
          referenceType: "TRANSACTION",
          referenceId: refId,
          metadata: {
            productName: product.name,
            customerNo,
            operator: product.operator,
          },
        });

        return tx.transaction.create({
          data: {
            refId,
            userId: user.id,
            productId: product.id,
            productName: product.name,
            productType: product.type,
            operator: product.operator,
            customerNo,
            customerName,
            zoneId: zoneId ?? null,
            basePrice,
            sellPrice,
            adminFee,
            profit,
            status: "PENDING",
            provider: product.provider,
            inquiryData,
            idempotencyKey: input.idempotencyKey,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000 }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.transaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { user: { select: { id: true, name: true, phone: true } } },
      });
      if (duplicate) return serializeTransaction(duplicate);
    }
    throw error;
  }

  const finalized = await dispatchPurchase({
    transaction,
    product,
    customerNo,
    zoneId,
    isPascabayar,
    sellPrice,
    refId,
    providerRef,
    user,
  });
  return serializeForUser(finalized, user);
}

// ── Pembayaran langsung (QRIS / VA) ─────────────────────────────────────────

/** Batas waktu pembayaran QRIS langsung. */
const DIRECT_PAYMENT_TTL_MS = 15 * 60 * 1000;

export async function expireStaleDirectPayments(userId?: string) {
  await prisma.transaction.updateMany({
    where: {
      ...(userId ? { userId } : {}),
      status: "AWAITING_PAYMENT",
      expiresAt: { lt: new Date() },
    },
    data: { status: "EXPIRED", failureReason: "Pembayaran kedaluwarsa" },
  });
}

/**
 * Buat transaksi dengan pembayaran langsung (QRIS), tanpa memotong saldo.
 * Setelah gateway mengonfirmasi pembayaran, order dikirim ke provider.
 */
export async function createDirectPurchase(params: {
  user: User;
  input: PurchaseInput;
  ipAddress?: string;
}) {
  const { user, input } = params;

  const draft = await buildPurchaseDraft(user, input);
  if (draft.existing) {
    return serializeForUser(draft.existing, user);
  }

  await verifyUserPin(user.id, input.pin);

  const paymentProvider = resolveDirectPaymentProvider();
  if (!paymentProvider) {
    throw new ApiError(
      503,
      "PAYMENT_NOT_AVAILABLE",
      "Pembayaran QRIS belum tersedia. Isi saldo dulu atau hubungi admin."
    );
  }

  await expireStaleDirectPayments(user.id);

  // AutoGoPay hanya nyaman dengan satu QRIS aktif per merchant/user:
  // tolak pembuatan baru bila masih ada yang belum dibayar.
  if (paymentProvider === "AUTOGOPAY") {
    const active = await prisma.transaction.findFirst({
      where: {
        userId: user.id,
        status: "AWAITING_PAYMENT",
        paymentProvider: "AUTOGOPAY",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });
    if (active) {
      throw new ApiError(
        409,
        "ACTIVE_PAYMENT_EXISTS",
        `Masih ada pembayaran QRIS aktif (${active.refId}). Selesaikan atau batalkan dulu sebelum membuat yang baru.`
      );
    }
    const global = rateLimit("direct-qris:global", 20, 60 * 1000);
    if (!global.allowed) {
      throw new ApiError(429, "RATE_LIMITED", "Permintaan QRIS sedang tinggi. Coba lagi sebentar.");
    }
  }

  const {
    product,
    customerNo,
    zoneId,
    customerName,
    basePrice,
    adminFee,
    sellPrice,
    profit,
    inquiryData,
    refId,
  } = draft;

  let transaction = await prisma.transaction.create({
    data: {
      refId,
      userId: user.id,
      productId: product.id,
      productName: product.name,
      productType: product.type,
      operator: product.operator,
      customerNo,
      customerName,
      zoneId: zoneId ?? null,
      basePrice,
      sellPrice,
      adminFee,
      profit,
      status: "AWAITING_PAYMENT",
      provider: product.provider,
      inquiryData,
      idempotencyKey: input.idempotencyKey,
      paymentProvider,
      paymentMethod: "QRIS",
      expiresAt: new Date(Date.now() + DIRECT_PAYMENT_TTL_MS),
    },
  });

  const amount = toInt(sellPrice);

  try {
    if (paymentProvider === "AUTOGOPAY") {
      const payment = await createAutogopayPayment({ amount });
      transaction = await prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          paymentRef: payment.providerRef,
          payUrl: payment.payUrl,
          qrString: payment.qrString,
          expiresAt: payment.expiresAt,
        },
      });
    } else {
      const payment = await createTripayPayment({
        refId,
        amount,
        method: "QRIS",
        customer: { name: user.name, email: user.email, phone: user.phone },
      });
      transaction = await prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          paymentRef: payment.providerRef,
          payUrl: payment.payUrl,
          vaNumber: payment.vaNumber,
          qrString: payment.qrString,
          expiresAt: payment.expiresAt,
        },
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membuat QRIS.";
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: "FAILED", failureReason: message },
    });
    throw new ApiError(502, "PAYMENT_CREATE_FAILED", message);
  }

  const fresh = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  return serializeTransaction(fresh ?? transaction);
}

function resolveDirectPaymentProvider(): "AUTOGOPAY" | "TRIPAY" | null {
  if (isAutogopayConfigured()) return "AUTOGOPAY";
  if (isTripayConfigured()) return "TRIPAY";
  return null;
}

/**
 * Dipanggil webhook / cek status gateway ketika pembayaran langsung lunas.
 * Idempoten: hanya transisi AWAITING_PAYMENT → PENDING.
 */
export async function markDirectPaymentPaid(params: {
  refId: string;
  paymentRef?: string | null;
  paidAmount?: number | null;
  method?: string | null;
  note?: string;
}) {
  const existing = await prisma.transaction.findUnique({
    where: { refId: params.refId },
    include: {
      product: {
        include: { category: { select: { name: true, slug: true, type: true } }, markups: true },
      },
      user: { select: { id: true, name: true, phone: true } },
    },
  });
  if (!existing) return { ok: false as const, reason: "not-found" as const };
  // Terima juga EXPIRED: pembayaran bisa masuk sesaat setelah batas waktu.
  if (existing.status !== "AWAITING_PAYMENT" && existing.status !== "EXPIRED") {
    return { ok: true as const, reason: "already" as const };
  }

  const expected = Math.round(Number(existing.sellPrice));
  if (params.paidAmount != null && Math.round(params.paidAmount) < expected) {
    await prisma.transaction.update({
      where: { refId: params.refId },
      data: { failureReason: `Nominal pembayaran kurang (Rp${params.paidAmount})` },
    });
    return { ok: false as const, reason: "amount" as const };
  }

  // Atomic claim prevents duplicate gateway callbacks/polls from dispatching
  // the same paid order to a provider more than once.
  const claimed = await prisma.transaction.updateMany({
    where: { refId: params.refId, status: { in: ["AWAITING_PAYMENT", "EXPIRED"] } },
    data: {
      status: "PENDING",
      paidAt: new Date(),
      ...(params.paymentRef ? { paymentRef: params.paymentRef } : {}),
      ...(params.method ? { paymentMethod: params.method } : {}),
    },
  });
  if (claimed.count === 0) return { ok: true as const, reason: "already" as const };

  const transaction = await prisma.transaction.findUnique({
    where: { refId: params.refId },
    include: {
      product: {
        include: { category: { select: { name: true, slug: true, type: true } }, markups: true },
      },
      user: { select: { id: true, name: true, phone: true } },
    },
  });
  if (!transaction) return { ok: false as const, reason: "not-found" as const };

  if (!existing.product) {
    await finalizeFailure(params.refId, "Produk sudah tidak tersedia setelah pembayaran.");
    return { ok: true as const, reason: "no-product" as const };
  }

  const isPascabayar =
    existing.product.category?.type === "PASCABAYAR" ||
    ["PLN_PASCABAYAR", "PDAM", "BPJS", "INTERNET", "TV"].includes(existing.productType);

  await dispatchPurchase({
    transaction,
    product: existing.product as ProductWithCategory,
    customerNo: existing.customerNo,
    zoneId: existing.zoneId ?? undefined,
    isPascabayar,
    sellPrice: existing.sellPrice,
    refId: params.refId,
    providerRef: existing.providerRef,
    user: existing.user,
  });

  return { ok: true as const, reason: "processed" as const };
}

/**
 * Idempotent success finalizer. Only transitions PENDING → SUCCESS.
 * Safe to call from purchase flow, admin retry and Digiflazz webhook.
 */
export async function finalizeSuccess(refId: string, sn?: string, providerRef?: string) {
  clearFastRecheck(refId);
  const result = await prisma.transaction.updateMany({
    where: { refId, status: "PENDING" },
    data: {
      status: "SUCCESS",
      sn: sn ?? null,
      providerRef: providerRef ?? null,
      failureReason: null,
      completedAt: new Date(),
    },
  });
  const transaction = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  if (result.count > 0 && transaction) {
    void sendWhatsApp({
      userId: transaction.userId,
      phone: transaction.user.phone,
      template: "TRANSACTION_SUCCESS",
      message: transactionSuccessMessage({
        name: transaction.user.name,
        refId: transaction.refId,
        productName: transaction.productName,
        customerNo: transaction.customerNo,
        price: toInt(transaction.sellPrice),
        sn: transaction.sn,
      }),
    });
  }
  return transaction;
}

/**
 * Idempotent failed finalizer with automatic refund.
 * Only call this after the provider definitively confirms FAILED.
 * Refund is guarded by status=PENDING + refunded=false inside one transaction.
 */
export async function finalizeFailure(refId: string, reason: string) {
  clearFastRecheck(refId);
  const refundResult = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string; userId: string; sellPrice: string; refunded: boolean; status: string }>>`
      SELECT "id", "userId", "sellPrice"::text AS "sellPrice", "refunded", "status"::text AS "status"
      FROM "Transaction"
      WHERE "refId" = ${refId}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) return { refunded: false, reason: "not-found" as const };
    if (row.status !== "PENDING" || row.refunded) {
      return { refunded: false, reason: "already-final" as const };
    }

    const updated = await tx.transaction.update({
      where: { refId },
      data: {
        status: "FAILED",
        failureReason: reason,
        refunded: true,
        completedAt: new Date(),
      },
    });

    await creditWallet(tx, {
      userId: row.userId,
      amount: new Prisma.Decimal(row.sellPrice),
      type: "REFUND",
      description: `Refund otomatis · ${updated.productName} (${refId})`,
      referenceType: "TRANSACTION",
      referenceId: refId,
      metadata: { reason },
    });

    return { refunded: true, reason: "refunded" as const };
  });

  const transaction = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });

  if (refundResult.refunded && transaction) {
    void sendWhatsApp({
      userId: transaction.userId,
      phone: transaction.user.phone,
      template: "TRANSACTION_FAILED",
      message: transactionFailedMessage({
        name: transaction.user.name,
        refId: transaction.refId,
        productName: transaction.productName,
        price: toInt(transaction.sellPrice),
        reason,
      }),
    });
  }
  return transaction;
}

export async function retryTransaction(refId: string, force = false) {
  const transaction = await prisma.transaction.findUnique({
    where: { refId },
    include: { product: true },
  });
  if (!transaction) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");
  if (transaction.status !== "PENDING") {
    throw new ApiError(
      400,
      "INVALID_STATUS",
      "Hanya transaksi berstatus PENDING yang dapat di-retry."
    );
  }
  if (!transaction.product) {
    throw new ApiError(400, "PRODUCT_MISSING", "Produk transaksi sudah tidak tersedia.");
  }

  // Batasi polling provider dari halaman member. updateMany berfungsi sebagai
  // lease atomik agar tab/permintaan paralel tidak mengirim cek berulang.
  if (!force) {
    const leaseExpiredAt = new Date(Date.now() - 15_000);
    const checkedRecently = await prisma.transaction.updateMany({
      where: {
        refId,
        status: "PENDING",
        updatedAt: { lte: leaseExpiredAt },
      },
      data: { updatedAt: new Date() },
    });
    if (checkedRecently.count === 0) return transaction;
  }

  const isPostpaid = ["PLN_PASCABAYAR", "PDAM", "BPJS", "INTERNET", "TV"].includes(
    transaction.productType
  );
  let outcome;
  try {
    outcome = await checkProviderStatus({
      product: transaction.product,
      customerNo: transaction.customerNo,
      refId: transaction.refId,
      providerRef: transaction.providerRef,
      isPostpaid,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Status provider belum dapat diperiksa.";
    console.error(`[transaction] Status check uncertain for ${refId}:`, message);
    await prisma.transaction.updateMany({
      where: { refId, status: "PENDING" },
      data: {
        failureReason: "Status provider belum dapat dikonfirmasi. Coba cek lagi beberapa saat.",
      },
    });
    return (await prisma.transaction.findUnique({ where: { refId } })) ?? transaction;
  }

  if (outcome.status === "SUCCESS") {
    return finalizeSuccess(refId, outcome.sn, outcome.providerRef);
  }
  if (outcome.status === "FAILED") {
    return finalizeFailure(refId, outcome.message);
  }
  await prisma.transaction.updateMany({
    where: { refId, status: "PENDING" },
    data: {
      failureReason: outcome.message,
      ...(outcome.providerRef ? { providerRef: outcome.providerRef } : {}),
    },
  });
  return (await prisma.transaction.findUnique({ where: { refId } })) ?? transaction;
}

export async function forceRefundTransaction(refId: string, reason: string) {
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string; userId: string; sellPrice: string; status: string; refunded: boolean }>>`
      SELECT "id", "userId", "sellPrice"::text AS "sellPrice", "status"::text AS "status", "refunded"
      FROM "Transaction"
      WHERE "refId" = ${refId}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");
    if (row.status === "SUCCESS") {
      throw new ApiError(400, "ALREADY_SUCCESS", "Transaksi sudah sukses dan tidak dapat direfund.");
    }
    if (row.refunded) {
      throw new ApiError(409, "ALREADY_REFUNDED", "Dana transaksi ini sudah dikembalikan.");
    }

    const updated = await tx.transaction.update({
      where: { refId },
      data: {
        status: "REFUNDED",
        refunded: true,
        failureReason: reason,
        completedAt: new Date(),
      },
    });

    await creditWallet(tx, {
      userId: row.userId,
      amount: new Prisma.Decimal(row.sellPrice),
      type: "REFUND",
      description: `Refund manual admin · ${updated.productName} (${refId})`,
      referenceType: "TRANSACTION",
      referenceId: refId,
      metadata: { reason, channel: "ADMIN" },
    });

    return updated;
  });

  const transaction = await prisma.transaction.findUnique({
    where: { refId },
    include: { user: { select: { id: true, name: true, phone: true } } },
  });
  if (transaction) {
    void sendWhatsApp({
      userId: transaction.userId,
      phone: transaction.user.phone,
      template: "TRANSACTION_REFUNDED",
      message: transactionFailedMessage({
        name: transaction.user.name,
        refId: transaction.refId,
        productName: transaction.productName,
        price: toInt(transaction.sellPrice),
        reason,
      }),
    });
  }
  return transaction;
}
