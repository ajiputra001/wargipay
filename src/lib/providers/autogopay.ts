import crypto from "crypto";
import { ApiError } from "@/lib/api";

/**
 * Adapter AutoGoPay (autogopay.site) — QRIS dinamis.
 *
 * Docs: https://autogopay.site/docs
 *  - Base URL : https://v1-gateway.autogopay.site
 *  - Auth     : Authorization: Bearer <AUTOGOPAY_API_KEY>
 *  - Generate : POST /qris/generate  { amount }        → QRIS + checkout_url
 *  - Status   : POST /qris/status    { transaction_id } → pending/settlement/expire/cancel
 *  - Webhook  : POST callback, header X-Signature = HMAC-SHA256(rawBody, API_KEY)
 *
 * Catatan penting: API hanya menerima `amount` (tanpa order_id milik kita),
 * jadi `transaction_id` AutoGoPay disimpan di Deposit.providerRef dan
 * dipakai untuk mencocokkan webhook.
 */

export function isAutogopayConfigured() {
  return Boolean(process.env.AUTOGOPAY_API_KEY);
}

function assertConfigured() {
  if (!isAutogopayConfigured()) {
    throw new ApiError(
      503,
      "AUTOGOPAY_NOT_CONFIGURED",
      "Payment gateway AutoGoPay belum dikonfigurasi. Isi AUTOGOPAY_API_KEY di server."
    );
  }
}

function baseUrl() {
  return (process.env.AUTOGOPAY_BASE_URL ?? "https://v1-gateway.autogopay.site").replace(
    /\/+$/,
    ""
  );
}

type AutogopayEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

type QrisData = {
  transaction_id?: string;
  order_id?: string;
  amount?: number | string;
  transaction_status?: string;
  qr_string?: string;
  qr_url?: string;
  checkout_url?: string;
  transaction_time?: string;
  expiry_time?: string;
};

/** AutoGoPay mengirim waktu format "YYYY-MM-DD HH:mm:ss" (WIB). */
export function parseJakartaTime(value?: string | null, fallbackMs = 15 * 60 * 1000): Date {
  if (value) {
    const normalized = value.trim().replace(" ", "T");
    const withZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(normalized)
      ? normalized
      : `${normalized}+07:00`;
    const parsed = new Date(withZone);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(Date.now() + fallbackMs);
}

async function request<T>(
  path: string,
  body?: Record<string, unknown>,
  method: "GET" | "POST" = "POST"
): Promise<AutogopayEnvelope<T>> {
  assertConfigured();
  const response = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.AUTOGOPAY_API_KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(25_000),
  });

  let json: AutogopayEnvelope<T>;
  try {
    json = (await response.json()) as AutogopayEnvelope<T>;
  } catch {
    throw new ApiError(502, "AUTOGOPAY_INVALID_RESPONSE", "Respons AutoGoPay tidak valid.");
  }

  if (!response.ok || json.success === false) {
    const message = json.message ?? `AutoGoPay menolak permintaan (HTTP ${response.status}).`;
    if (/IP not allowed/i.test(message)) {
      throw new ApiError(
        503,
        "AUTOGOPAY_IP_NOT_WHITELISTED",
        `${message}. Tambahkan IP publik server di dashboard AutoGoPay → Pengaturan → Whitelist IP.`
      );
    }
    throw new ApiError(502, "AUTOGOPAY_REQUEST_FAILED", message);
  }

  return json;
}

export type AutogopayPayment = {
  providerRef: string;
  payUrl?: string;
  qrString?: string;
  qrUrl?: string;
  instructions: string;
  expiresAt: Date;
};

export function mapAutogopayStatus(status?: string | null) {
  const normalized = (status ?? "").trim().toLowerCase();
  if (["settlement", "success", "paid", "successful"].includes(normalized)) {
    return "SUCCESS" as const;
  }
  if (["expire", "expired"].includes(normalized)) return "EXPIRED" as const;
  if (["cancel", "cancelled", "canceled", "failed", "deny"].includes(normalized)) {
    return "FAILED" as const;
  }
  return "PENDING" as const;
}

function qrInstructions(amount: number, expiresAt: Date) {
  const expiry = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(expiresAt);

  return [
    "1. Buka aplikasi e-wallet / m-banking yang mendukung QRIS (GoPay, ShopeePay, OVO, DANA, BCA, dll).",
    "2. Pindai QRIS di halaman ini, atau buka tombol \"Buka Halaman Pembayaran\".",
    `3. Bayar tepat Rp${amount.toLocaleString("id-ID")} — nominal harus sesuai.`,
    "4. Saldo masuk otomatis setelah pembayaran terverifikasi.",
    "",
    `QRIS berlaku hingga ${expiry} (15 menit). Jangan membuat deposit baru selama QRIS ini masih aktif.`,
  ].join("\n");
}

/** Buat QRIS dinamis. Panggil maksimal 1x per deposit (aturan provider). */
export async function createAutogopayPayment(params: {
  amount: number;
}): Promise<AutogopayPayment> {
  if (params.amount < 1 || params.amount > 10_000_000) {
    throw new ApiError(
      400,
      "INVALID_AMOUNT",
      "Nominal deposit harus antara Rp1 dan Rp10.000.000 untuk QRIS."
    );
  }

  const json = await request<QrisData>("/qris/generate", { amount: Math.round(params.amount) });
  const data = json.data;
  if (!data?.transaction_id) {
    throw new ApiError(502, "AUTOGOPAY_CREATE_FAILED", "AutoGoPay tidak mengembalikan transaksi.");
  }

  const expiresAt = parseJakartaTime(data.expiry_time);

  return {
    providerRef: data.transaction_id,
    payUrl: data.checkout_url,
    qrString: data.qr_string,
    qrUrl: data.qr_url,
    instructions: qrInstructions(Math.round(params.amount), expiresAt),
    expiresAt,
  };
}

export async function getAutogopayStatus(transactionId: string): Promise<{
  status: "PENDING" | "SUCCESS" | "FAILED" | "EXPIRED";
  amount: number | null;
  paidAt: Date | null;
  raw: unknown;
}> {
  const json = await request<QrisData>("/qris/status", {
    transaction_id: transactionId,
  });
  const data = json.data;
  return {
    status: mapAutogopayStatus(data?.transaction_status),
    amount: data?.amount !== undefined ? Number(data.amount) : null,
    paidAt: data?.expiry_time && mapAutogopayStatus(data?.transaction_status) === "SUCCESS"
      ? parseJakartaTime(data.expiry_time)
      : null,
    raw: json,
  };
}

/** Batalkan QRIS yang masih pending (resmi didukung AutoGoPay). */
export async function cancelAutogopayQris(transactionId: string): Promise<void> {
  await request<QrisData>("/qris/cancel", { transaction_id: transactionId });
}

/** Cek koneksi/aktif tidaknya akun autoGoPay (read-only, tanpa membuat QRIS). */
export async function checkAutogopayConnection(): Promise<{
  ok: boolean;
  message?: string;
}> {
  if (!isAutogopayConfigured()) {
    return { ok: false, message: "Belum dikonfigurasi." };
  }
  try {
    await request<unknown>("/transactions");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Gagal menghubungi AutoGoPay.",
    };
  }
}

/** Webhook AutoGoPay: X-Signature = HMAC-SHA256(rawBody, API_KEY). */
export function verifyAutogopaySignature(rawBody: string, signature: string | null) {
  const apiKey = process.env.AUTOGOPAY_API_KEY;
  if (!apiKey || !signature) return false;
  const expected = crypto.createHmac("sha256", apiKey).update(rawBody).digest("hex");
  const received = signature.trim().toLowerCase();
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  } catch {
    return false;
  }
}
