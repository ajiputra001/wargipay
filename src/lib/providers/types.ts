/**
 * Tipe bersama untuk semua provider H2H (Digiflazz, VIP Reseller, dst).
 * Dipisah dari implementasi supaya router provider tidak menimbulkan
 * lingkaran impor antar modul provider.
 */

export type ProviderOutcome = {
  status: "SUCCESS" | "PENDING" | "FAILED";
  sn?: string;
  providerRef?: string;
  message: string;
  raw?: unknown;
  costPrice?: number;
  adminFee?: number;
  sellingPrice?: number;
};

export type PostpaidInquiry = {
  providerRef: string;
  customerNo: string;
  customerName: string;
  period: string;
  providerCost: number;
  providerAdmin: number;
  providerSellingPrice: number;
  message: string;
  /** Detail tambahan bila provider mengirimkannya (PLN: tarif/daya, dll). */
  tariff?: string;
  power?: string;
  meterNo?: string;
  description?: string;
  /** Rincian tagihan terstruktur (periode, nilai, denda, jatuh tempo, …). */
  details?: Array<{ label: string; value: string }>;
  raw: unknown;
};

export type ProviderPriceItem = {
  sku: string;
  name: string;
  category: string;
  brand: string;
  type: string;
  price: number;
  admin: number;
  commission: number;
  inStock: boolean;
  description: string;
  unlimitedStock: boolean;
  stock: number;
  /** Hanya dipakai provider yang membedakan prabayar/pascabayar (VIP Reseller). */
  prepost?: "prepaid" | "postpaid";
  /** Produk game/e-wallet butuh Zone ID (VIP Reseller: data_zone). */
  requiresZone?: boolean;
  /** Grup paket dari provider (mis. VIP Reseller: category = "Freedom Combo"). */
  familyHint?: string;
};
