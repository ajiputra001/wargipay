import type { Product, ProductProvider } from "@prisma/client";
import { ApiError } from "@/lib/api";
import {
  checkPostpaidStatus,
  checkTransactionStatus as digiflazzCheckStatus,
  inquiryPLNProvider,
  inquiryPostpaid,
  isDigiflazzConfigured,
  purchasePostpaid as digiflazzPurchasePostpaid,
  purchaseToProvider as digiflazzPurchase,
  type PostpaidInquiry,
  type ProviderOutcome,
} from "@/lib/providers/digiflazz";
import {
  checkTransactionStatus as vipaymentCheckStatus,
  isVipaymentConfigured,
  purchaseToProvider as vipaymentPurchase,
} from "@/lib/providers/vipayment";

/**
 * Router provider H2H.
 * Semua transaksi melewati modul ini supaya penambahan provider baru
 * tidak mengubah alur wallet / transaction-service.
 */

export type ActiveProvider = "DIGIFLAZZ" | "VIPAYMENT";

export const PROVIDER_LABELS: Record<ActiveProvider, string> = {
  DIGIFLAZZ: "Digiflazz",
  VIPAYMENT: "VIP Reseller",
};

export function isProviderConfigured(provider: ProductProvider): boolean {
  if (provider === "DIGIFLAZZ") return isDigiflazzConfigured();
  if (provider === "VIPAYMENT") return isVipaymentConfigured();
  return false;
}

export function isAnyProviderConfigured() {
  return isDigiflazzConfigured() || isVipaymentConfigured();
}

export function resolveProductProvider(product: Pick<Product, "provider">): ActiveProvider {
  if (product.provider === "VIPAYMENT") return "VIPAYMENT";
  if (product.provider === "DIGIFLAZZ") return "DIGIFLAZZ";
  throw new ApiError(
    400,
    "MANUAL_PRODUCT",
    "Produk ini tidak dapat dibeli otomatis. Silakan hubungi admin."
  );
}

function assertProviderReady(provider: ActiveProvider) {
  if (isProviderConfigured(provider)) return;
  throw new ApiError(
    503,
    "PROVIDER_NOT_CONFIGURED",
    `Provider ${PROVIDER_LABELS[provider]} belum dikonfigurasi di server. Hubungi admin.`
  );
}

function unsupportedPostpaid(provider: ActiveProvider): never {
  throw new ApiError(
    503,
    "POSTPAID_UNSUPPORTED",
    `Produk pascabayar belum didukung provider ${PROVIDER_LABELS[provider]}. ` +
      "Gunakan produk prabayar atau hubungi admin untuk mengaktifkan Digiflazz."
  );
}

/** Order prabayar (pulsa, data, PLN token, e-wallet, game). */
export async function purchasePrepaid(params: {
  product: Product;
  customerNo: string;
  zoneId?: string | null;
  refId: string;
}): Promise<ProviderOutcome> {
  const provider = resolveProductProvider(params.product);
  assertProviderReady(provider);

  if (provider === "VIPAYMENT") {
    return vipaymentPurchase({
      product: params.product,
      customerNo: params.customerNo,
      zoneId: params.zoneId,
      refId: params.refId,
    });
  }
  return digiflazzPurchase({
    product: params.product,
    customerNo: params.customerNo,
    zoneId: params.zoneId,
    refId: params.refId,
  });
}

/** Bayar tagihan pascabayar (saat ini hanya Digiflazz). */
export async function purchasePostpaid(params: {
  product: Product;
  customerNo: string;
  refId: string;
}): Promise<ProviderOutcome> {
  const provider = resolveProductProvider(params.product);
  assertProviderReady(provider);
  if (provider === "VIPAYMENT") unsupportedPostpaid(provider);
  return digiflazzPurchasePostpaid(params);
}

/** Cek tagihan pascabayar (saat ini hanya Digiflazz). */
export async function inquiryPostpaidBill(params: {
  product: Product;
  customerNo: string;
  refId: string;
}): Promise<PostpaidInquiry> {
  const provider = resolveProductProvider(params.product);
  assertProviderReady(provider);
  if (provider === "VIPAYMENT") unsupportedPostpaid(provider);
  return inquiryPostpaid(params);
}

/** Inquiry ID pelanggan PLN (saat ini hanya Digiflazz). */
export async function inquiryPLNBill(customerNo: string) {
  if (!isDigiflazzConfigured()) {
    throw new ApiError(
      503,
      "PROVIDER_NOT_CONFIGURED",
      "Cek ID pelanggan PLN membutuhkan provider Digiflazz. Hubungi admin."
    );
  }
  return inquiryPLNProvider(customerNo);
}

/** Cek status transaksi PENDING sesuai provider yang dipakai produk. */
export async function checkProviderStatus(params: {
  product: Product;
  customerNo: string;
  refId: string;
  providerRef?: string | null;
  isPostpaid?: boolean;
}): Promise<ProviderOutcome> {
  const provider = resolveProductProvider(params.product);
  assertProviderReady(provider);

  if (provider === "VIPAYMENT") {
    if (params.isPostpaid) unsupportedPostpaid(provider);
    return vipaymentCheckStatus({
      product: params.product,
      providerRef: params.providerRef,
      refId: params.refId,
    });
  }

  if (params.isPostpaid) {
    return checkPostpaidStatus({
      product: params.product,
      customerNo: params.customerNo,
      refId: params.refId,
    });
  }
  return digiflazzCheckStatus({
    product: params.product,
    customerNo: params.customerNo,
    refId: params.refId,
  });
}
