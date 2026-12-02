import crypto from "crypto";
import type { DepositMethod } from "@prisma/client";
import { ApiError } from "@/lib/api";

const CHANNELS: Record<DepositMethod, string> = {
  QRIS: "QRIS",
  VA_BCA: "BCAVA",
  VA_BRI: "BRIVA",
  VA_BNI: "BNIVA",
  VA_MANDIRI: "MANDIRIVA",
  MANUAL_BCA: "",
  MANUAL_BRI: "",
};

const METHOD_LABELS: Partial<Record<DepositMethod, string>> = {
  QRIS: "QRIS",
  VA_BCA: "Virtual Account BCA",
  VA_BRI: "Virtual Account BRI",
  VA_BNI: "Virtual Account BNI",
  VA_MANDIRI: "Virtual Account Mandiri",
};

export function isTripayConfigured() {
  return Boolean(
    process.env.TRIPAY_API_KEY &&
      process.env.TRIPAY_PRIVATE_KEY &&
      process.env.TRIPAY_MERCHANT_CODE
  );
}

function assertTripayConfigured() {
  if (!isTripayConfigured()) {
    throw new ApiError(
      503,
      "TRIPAY_NOT_CONFIGURED",
      "Payment gateway Tripay belum dikonfigurasi. Deposit otomatis belum tersedia."
    );
  }
}

export type TripayPayment = {
  providerRef: string;
  payUrl?: string;
  vaNumber?: string;
  qrString?: string;
  instructions: string;
  expiresAt: Date;
};

function instructionsFor(method: DepositMethod, code: string, amount: number, expiresAt: Date) {
  const expiry = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(expiresAt);
  if (method === "QRIS") {
    return `1. Buka aplikasi e-wallet / m-banking yang mendukung QRIS.\n2. Pindai QR yang tampil pada halaman deposit.\n3. Pastikan nominal sesuai, lalu selesaikan pembayaran.\n4. Saldo masuk otomatis setelah pembayaran diterima.\n\nBerlaku hingga ${expiry}.`;
  }
  return `1. Buka m-banking ${METHOD_LABELS[method] ?? ""}.\n2. Pilih menu Transfer / Virtual Account.\n3. Masukkan nomor VA: ${code}\n4. Pastikan nominal Rp${amount.toLocaleString("id-ID")} dan nama penerima sesuai.\n5. Selesaikan pembayaran sebelum ${expiry}.\n\nSaldo masuk otomatis setelah pembayaran diterima.`;
}

/**
 * Create a Tripay closed-payment transaction.
 * Signature: HMAC-SHA256(merchant_code + merchant_ref + amount, private_key)
 */
export async function createTripayPayment(params: {
  refId: string;
  amount: number;
  method: DepositMethod;
  customer: { name: string; email?: string | null; phone: string };
}): Promise<TripayPayment> {
  assertTripayConfigured();
  const apiKey = process.env.TRIPAY_API_KEY as string;
  const privateKey = process.env.TRIPAY_PRIVATE_KEY as string;
  const merchantCode = process.env.TRIPAY_MERCHANT_CODE as string;
  const baseUrl = process.env.TRIPAY_BASE_URL ?? "https://tripay.co.id/api";
  const method = CHANNELS[params.method];
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  const appHost = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://wargipay.id").hostname.replace(
        /^www\./,
        ""
      );
    } catch {
      return "wargipay.id";
    }
  })();
  const signature = crypto
    .createHmac("sha256", privateKey)
    .update(`${merchantCode}${params.refId}${params.amount}`)
    .digest("hex");

  const response = await fetch(`${baseUrl}/transaction/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      method,
      merchant_ref: params.refId,
      amount: params.amount,
      customer_name: params.customer.name,
      customer_email: params.customer.email ?? `no-reply@${appHost}`,
      customer_phone: params.customer.phone,
      order_items: [
        {
          sku: "WGP-DEPOSIT",
          name: "Deposit Saldo Wargipay",
          price: params.amount,
          quantity: 1,
        },
      ],
      signature,
      expired_time: Math.floor(expiresAt.getTime() / 1000),
    }),
    signal: AbortSignal.timeout(25_000),
  });

  let json: {
    success?: boolean;
    message?: string;
    data?: {
      reference?: string;
      checkout_url?: string;
      pay_code?: string;
      qr_string?: string;
      expired_time?: number;
      instructions?: Array<{ title?: string; steps?: string[] }>;
    };
  };
  try {
    json = (await response.json()) as typeof json;
  } catch {
    throw new ApiError(502, "TRIPAY_INVALID_RESPONSE", "Respons Tripay tidak valid.");
  }

  if (!response.ok || !json.success || !json.data) {
    throw new ApiError(
      502,
      "TRIPAY_CREATE_FAILED",
      json.message ?? "Gagal membuat pembayaran Tripay."
    );
  }

  const data = json.data;
  const expires = data.expired_time ? new Date(data.expired_time * 1000) : expiresAt;
  const renderedInstructions = data.instructions?.length
    ? data.instructions
        .map(
          (group) =>
            `${group.title ?? ""}\n${(group.steps ?? [])
              .map((step, index) => `${index + 1}. ${step}`)
              .join("\n")}`
        )
        .join("\n\n")
    : instructionsFor(params.method, data.pay_code ?? "-", params.amount, expires);

  return {
    providerRef: data.reference ?? params.refId,
    payUrl: data.checkout_url,
    vaNumber: data.pay_code,
    qrString: data.qr_string,
    instructions: renderedInstructions,
    expiresAt: expires,
  };
}

/** Verify Tripay callback: HMAC-SHA256(rawBody, privateKey) === X-Callback-Signature */
export function verifyTripaySignature(rawBody: string, signature: string | null) {
  const privateKey = process.env.TRIPAY_PRIVATE_KEY;
  if (!privateKey || !signature) return false;
  const expected = crypto.createHmac("sha256", privateKey).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export function mapTripayStatus(status: string | undefined) {
  const normalized = (status ?? "").toUpperCase();
  if (normalized === "PAID") return "SUCCESS" as const;
  if (normalized === "EXPIRED") return "EXPIRED" as const;
  if (normalized === "FAILED" || normalized === "REFUND") return "FAILED" as const;
  return "PENDING" as const;
}
