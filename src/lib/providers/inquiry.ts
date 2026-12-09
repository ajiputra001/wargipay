import crypto from "crypto";
import type { Product, ProductMarkup, UserRole } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { calculateMarkupAmount, D, resolveMarkup } from "@/lib/money";
import { inquiryPLNBill, inquiryPostpaidBill } from "@/lib/providers";

export type PLNInquiryResult = {
  kind: "PLN";
  customerNo: string;
  customerName: string;
  tariff: string;
  power: string;
  segment: string;
  inquiryToken: string;
};

export type PascabayarInquiryResult = {
  kind: "PASCABAYAR";
  productId: string;
  productName: string;
  customerNo: string;
  customerName: string;
  billAmount: number;
  adminFee: number;
  markupAmount: number;
  totalAmount: number;
  period: string;
  biller: string;
  providerRef: string;
  providerCost: number;
  providerAdmin: number;
  /** Detail tambahan dari provider bila ada (tarif/daya/nomor meter/keterangan). */
  tariff?: string;
  power?: string;
  meterNo?: string;
  description?: string;
  /** Rincian tagihan terstruktur dari provider. */
  details?: Array<{ label: string; value: string }>;
  inquiryToken: string;
};

export type InquiryResult = PLNInquiryResult | PascabayarInquiryResult;

type InquiryTokenPayload = {
  kind: "PLN" | "PASCABAYAR";
  productId?: string;
  customerNo: string;
  customerName: string;
  billAmount?: number;
  adminFee?: number;
  markupAmount?: number;
  totalAmount?: number;
  providerCost?: number;
  providerAdmin?: number;
  providerRef?: string;
  period?: string;
  exp: number;
};

function inquirySecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET belum dikonfigurasi.");
  return secret;
}

export function createInquiryToken(payload: Omit<InquiryTokenPayload, "exp">, ttlMinutes = 15) {
  const body: InquiryTokenPayload = {
    ...payload,
    exp: Date.now() + ttlMinutes * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", inquirySecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyInquiryToken(token: string): InquiryTokenPayload | null {
  try {
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature) return null;
    const expected = crypto
      .createHmac("sha256", inquirySecret())
      .update(encoded)
      .digest("base64url");
    if (
      expected.length !== signature.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
    ) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString()) as InquiryTokenPayload;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function inquiryPLN(customerNo: string): Promise<PLNInquiryResult> {
  const cleaned = customerNo.replace(/\D/g, "");
  if (cleaned.length < 11 || cleaned.length > 12) {
    throw new ApiError(
      400,
      "INVALID_METER",
      "ID Pelanggan PLN harus terdiri dari 11–12 digit angka."
    );
  }

  const result = await inquiryPLNBill(cleaned);
  return {
    kind: "PLN",
    customerNo: cleaned,
    customerName: result.customerName,
    tariff: result.tariff,
    power: result.power,
    segment: result.segment,
    inquiryToken: createInquiryToken({
      kind: "PLN",
      customerNo: cleaned,
      customerName: result.customerName,
    }),
  };
}

export async function inquiryPascabayar(
  product: Product & { markups: ProductMarkup[] },
  customerNo: string,
  refId: string,
  role: UserRole
): Promise<PascabayarInquiryResult> {
  const cleaned = customerNo.replace(/[^0-9A-Za-z]/g, "");
  if (cleaned.length < 6) {
    throw new ApiError(400, "INVALID_CUSTOMER", "Nomor pelanggan minimal 6 karakter.");
  }

  const result = await inquiryPostpaidBill({ product, customerNo: cleaned, refId });
  const billAmount = Math.max(0, result.providerCost - result.providerAdmin);
  const adminFee = result.providerAdmin;
  const markup = calculateMarkupAmount(D(result.providerCost), resolveMarkup(product, role));
  const totalAmount = D(result.providerCost).add(markup).toDecimalPlaces(0).toNumber();
  const markupAmount = markup.toDecimalPlaces(0).toNumber();

  return {
    kind: "PASCABAYAR",
    productId: product.id,
    productName: product.name,
    customerNo: cleaned,
    customerName: result.customerName,
    billAmount,
    adminFee,
    markupAmount,
    totalAmount,
    period: result.period,
    biller: product.name,
    providerRef: result.providerRef,
    providerCost: result.providerCost,
    providerAdmin: result.providerAdmin,
    tariff: result.tariff,
    power: result.power,
    meterNo: result.meterNo,
    description: result.description,
    details: result.details ?? [],
    inquiryToken: createInquiryToken({
      kind: "PASCABAYAR",
      productId: product.id,
      customerNo: cleaned,
      customerName: result.customerName,
      billAmount,
      adminFee,
      markupAmount,
      totalAmount,
      providerCost: result.providerCost,
      providerAdmin: result.providerAdmin,
      providerRef: result.providerRef,
      period: result.period,
    }),
  };
}
