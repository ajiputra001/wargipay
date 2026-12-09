import crypto from "crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { Product } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { logProvider as writeProviderLog } from "@/lib/providers/logger";
import type {
  PostpaidInquiry,
  ProviderOutcome,
  ProviderPriceItem,
} from "@/lib/providers/types";

export type { PostpaidInquiry, ProviderOutcome, ProviderPriceItem };

async function logProvider(params: Omit<Parameters<typeof writeProviderLog>[0], "provider">) {
  await writeProviderLog({ ...params, provider: "DIGIFLAZZ" });
}

export function isDigiflazzConfigured() {
  return Boolean(process.env.DIGIFLAZZ_USERNAME && process.env.DIGIFLAZZ_API_KEY);
}

/**
 * Mode testing Digiflazz: kirim `"testing": true` di setiap request.
 * Aktifkan dengan DIGIFLAZZ_MODE="testing" bila memakai kredensial dari tab Testing.
 */
function isTestingMode() {
  return (process.env.DIGIFLAZZ_MODE ?? "").toLowerCase() === "testing";
}

function withTesting<T extends Record<string, unknown>>(payload: T): T {
  return isTestingMode() ? ({ ...payload, testing: true } as T) : payload;
}

function assertDigiflazzConfigured() {
  if (!isDigiflazzConfigured()) {
    throw new ApiError(
      503,
      "DIGIFLAZZ_NOT_CONFIGURED",
      "Provider Digiflazz belum dikonfigurasi. Isi DIGIFLAZZ_USERNAME dan DIGIFLAZZ_API_KEY di server."
    );
  }
}

function baseUrl() {
  return process.env.DIGIFLAZZ_BASE_URL ?? "https://api.digiflazz.com/v1";
}

function signature(value: string) {
  const username = process.env.DIGIFLAZZ_USERNAME ?? "";
  const apiKey = process.env.DIGIFLAZZ_API_KEY ?? "";
  return crypto.createHash("md5").update(`${username}${apiKey}${value}`).digest("hex");
}

function parseProviderStatus(status?: string) {
  const value = (status ?? "").trim().toLowerCase();
  if (value === "sukses" || value === "success") return "SUCCESS" as const;
  if (value === "pending") return "PENDING" as const;
  if (["gagal", "failed", "error", "cancelled", "canceled"].includes(value)) {
    return "FAILED" as const;
  }
  // Status provider yang tidak dikenal tidak boleh memicu refund otomatis:
  // transaksi mungkin sudah diterima tetapi responsnya belum dapat dipetakan.
  return "PENDING" as const;
}

type DigiflazzResponse = {
  data?: {
    ref_id?: string;
    customer_no?: string;
    customer_name?: string;
    buyer_sku_code?: string;
    status?: string;
    message?: string;
    rc?: string;
    sn?: string;
    price?: number | string;
    selling_price?: number | string;
    admin?: number | string;
    periode?: string;
    desc?: {
      tarif?: string;
      daya?: number | string;
      segment_power?: string;
      lembar_tagihan?: number | string;
      detail?: Array<Record<string, unknown>>;
    };
  };
  message?: string;
};

async function postTransaction(
  payload: Record<string, unknown>,
  endpointPath: string,
  refId: string
): Promise<{ json: DigiflazzResponse; statusCode: number; durationMs: number }> {
  const endpoint = `${baseUrl()}${endpointPath}`;
  const startedAt = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withTesting(payload)),
      signal: AbortSignal.timeout(25_000),
    });
    const json = (await response.json()) as DigiflazzResponse;
    await logProvider({
      direction: "REQUEST",
      endpoint,
      refId,
      requestBody: { ...payload, sign: "***" },
      responseBody: json,
      statusCode: response.status,
      durationMs: Date.now() - startedAt,
    });
    return { json, statusCode: response.status, durationMs: Date.now() - startedAt };
  } catch (error) {
    await logProvider({
      direction: "REQUEST",
      endpoint,
      refId,
      requestBody: { ...payload, sign: "***" },
      error: error instanceof Error ? error.message : "Unknown provider error",
      durationMs: Date.now() - startedAt,
    });
    throw new ApiError(502, "PROVIDER_UNREACHABLE", "Gagal menghubungi Digiflazz. Silakan coba lagi.");
  }
}

/**
 * Topup prabayar. Retrying with the same ref_id is the official Digiflazz
 * status-check mechanism for prepaid transactions.
 */
export async function purchaseToProvider(params: {
  product: Product;
  customerNo: string;
  zoneId?: string | null;
  refId: string;
}): Promise<ProviderOutcome> {
  assertDigiflazzConfigured();
  const { product, customerNo, zoneId, refId } = params;
  if (!product.inStock) {
    return { status: "FAILED", message: "Produk sedang tidak tersedia di provider." };
  }

  const payload = {
    username: process.env.DIGIFLAZZ_USERNAME,
    buyer_sku_code: product.providerSku ?? product.sku,
    customer_no: zoneId ? `${customerNo}${zoneId}` : customerNo,
    ref_id: refId,
    sign: signature(refId),
  };
  const { json, statusCode } = await postTransaction(payload, "/transaction", refId);
  const data = json.data;

  if (statusCode >= 400) {
    return {
      status: "PENDING",
      message: data?.message ?? json.message ?? `Status belum dapat dikonfirmasi (HTTP ${statusCode}); akan dicek ulang.`,
      raw: json,
    };
  }

  if (!data) {
    return {
      status: "PENDING",
      message: json.message ?? "Respons provider belum lengkap; status akan dicek ulang.",
      raw: json,
    };
  }

  const status = parseProviderStatus(data.status);
  if (status === "SUCCESS") {
    return {
      status,
      sn: data.sn ?? "",
      providerRef: data.ref_id ?? refId,
      message: data.message ?? "Transaksi berhasil.",
      raw: json,
      costPrice: data.price !== undefined ? Number(data.price) : undefined,
    };
  }
  if (status === "PENDING") {
    return {
      status,
      providerRef: data.ref_id ?? refId,
      message: data.message ?? "Transaksi sedang diproses provider.",
      raw: json,
    };
  }
  return {
    status: "FAILED",
    message: data.message ?? "Transaksi gagal di provider.",
    raw: json,
  };
}

/**
 * Cek tagihan pascabayar menggunakan commands=inq-pasca.
 * ref_id yang dipakai harus sama dengan ref_id pembayaran.
 */
export async function inquiryPostpaid(params: {
  product: Product;
  customerNo: string;
  refId: string;
}): Promise<PostpaidInquiry> {
  assertDigiflazzConfigured();
  const payload = {
    commands: "inq-pasca",
    username: process.env.DIGIFLAZZ_USERNAME,
    buyer_sku_code: params.product.providerSku ?? params.product.sku,
    customer_no: params.customerNo,
    ref_id: params.refId,
    sign: signature(params.refId),
  };
  const { json } = await postTransaction(payload, "/transaction", params.refId);
  const data = json.data;
  if (!data || parseProviderStatus(data.status) !== "SUCCESS") {
    throw new ApiError(
      400,
      "INQUIRY_FAILED",
      data?.message ?? json.message ?? "Tagihan tidak ditemukan atau ditolak provider."
    );
  }

  const providerCost = Number(data.price ?? 0);
  if (!Number.isFinite(providerCost) || providerCost <= 0) {
    throw new ApiError(
      502,
      "INVALID_BILL_AMOUNT",
      "Provider tidak mengembalikan nominal tagihan yang valid."
    );
  }

  const extra = data as unknown as Record<string, unknown>;
  const text = (value: unknown): string | undefined => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === "object") return undefined; // objek diurai terpisah
    const trimmed = String(value).trim();
    return trimmed === "" ? undefined : trimmed;
  };
  const money = (value: unknown): string | undefined => {
    const n = Number(value);
    if (!Number.isFinite(n) || n === 0) return undefined;
    return `Rp${n.toLocaleString("id-ID")}`;
  };

  /** `desc` pascabayar Digiflazz berupa objek berisi detail tagihan. */
  const details: Array<{ label: string; value: string }> = [];
  const rawDesc = extra.desc ?? extra.description ?? extra.keterangan;
  const descObj =
    rawDesc && typeof rawDesc === "object" && !Array.isArray(rawDesc)
      ? (rawDesc as Record<string, unknown>)
      : null;

  const simpleFields: Array<[string, string]> = [
    ["tarif", "Tarif"],
    ["tariff", "Tarif"],
    ["daya", "Daya"],
    ["power", "Daya"],
    ["lembar_tagihan", "Jumlah lembar tagihan"],
    ["jatuh_tempo", "Jatuh tempo"],
    ["tenor", "Tenor"],
    ["max_payment", "Maksimal pembayaran"],
    ["alamat", "Alamat"],
    ["meter_no", "Nomor meter"],
    ["subscriber_id", "ID pelanggan"],
  ];
  if (descObj) {
    for (const [key, label] of simpleFields) {
      const value = descObj[key];
      const rendered = key === "max_payment" ? money(value) : text(value);
      if (rendered && !details.some((row) => row.label === label)) {
        details.push({ label, value: rendered });
      }
    }
    const billRows = Array.isArray(descObj.detail) ? descObj.detail : [];
    billRows.forEach((entry, index) => {
      if (!entry || typeof entry !== "object") return;
      const row = entry as Record<string, unknown>;
      const parts: string[] = [];
      const periode = text(row.periode);
      if (periode) parts.push(`Periode ${periode}`);
      const tagihan = money(row.nilai_tagihan);
      if (tagihan) parts.push(`Tagihan ${tagihan}`);
      const admin = money(row.admin);
      if (admin) parts.push(`Admin ${admin}`);
      const denda = money(row.denda);
      if (denda) parts.push(`Denda ${denda}`);
      const lainnya = money(row.biaya_lain);
      if (lainnya) parts.push(`Biaya lain ${lainnya}`);
      if (parts.length > 0) {
        details.push({
          label: billRows.length > 1 ? `Lembar ${index + 1}` : "Rincian tagihan",
          value: parts.join(" · "),
        });
      }
    });
  }

  return {
    providerRef: params.refId,
    customerNo: data.customer_no ?? params.customerNo,
    customerName: data.customer_name ?? "Pelanggan",
    period: data.periode ?? "-",
    providerCost,
    providerAdmin: Math.max(0, Number(data.admin ?? 0)),
    providerSellingPrice: Math.max(0, Number(data.selling_price ?? 0)),
    message: data.message ?? "Tagihan ditemukan.",
    tariff: text(extra.tarif) ?? (descObj ? text(descObj.tarif) : undefined),
    power: text(extra.daya) ?? (descObj ? text(descObj.daya) : undefined),
    meterNo: text(extra.meter_no) ?? (descObj ? text(descObj.meter_no) : undefined),
    // Hanya teks murni; objek `desc` sudah diurai menjadi `details`.
    description: typeof rawDesc === "string" ? text(rawDesc) : undefined,
    details,
    raw: json,
  };
}

/**
 * Bayar tagihan pascabayar menggunakan commands=pay-pasca dan ref_id hasil inquiry.
 */
export async function purchasePostpaid(params: {
  product: Product;
  customerNo: string;
  refId: string;
}): Promise<ProviderOutcome> {
  assertDigiflazzConfigured();
  const payload = {
    commands: "pay-pasca",
    username: process.env.DIGIFLAZZ_USERNAME,
    buyer_sku_code: params.product.providerSku ?? params.product.sku,
    customer_no: params.customerNo,
    ref_id: params.refId,
    sign: signature(params.refId),
  };
  const { json, statusCode } = await postTransaction(payload, "/transaction", params.refId);
  const data = json.data;
  if (statusCode >= 400) {
    return {
      status: "PENDING",
      message: data?.message ?? json.message ?? `Status pembayaran belum dapat dikonfirmasi (HTTP ${statusCode}); akan dicek ulang.`,
      raw: json,
    };
  }
  if (!data) {
    return {
      status: "PENDING",
      message: json.message ?? "Respons provider belum lengkap; status akan dicek ulang.",
      raw: json,
    };
  }

  const status = parseProviderStatus(data.status);
  if (status === "SUCCESS") {
    return {
      status,
      sn: data.sn ?? "",
      providerRef: data.ref_id ?? params.refId,
      message: data.message ?? "Pembayaran berhasil.",
      raw: json,
      costPrice: data.price !== undefined ? Number(data.price) : undefined,
      adminFee: data.admin !== undefined ? Number(data.admin) : undefined,
      sellingPrice:
        data.selling_price !== undefined ? Number(data.selling_price) : undefined,
    };
  }
  if (status === "PENDING") {
    return {
      status,
      providerRef: params.refId,
      message: data.message ?? "Pembayaran sedang diproses provider.",
      raw: json,
    };
  }
  return {
    status: "FAILED",
    message: data.message ?? "Pembayaran tagihan gagal.",
    raw: json,
  };
}

export async function checkPostpaidStatus(params: {
  product: Product;
  customerNo: string;
  refId: string;
}): Promise<ProviderOutcome> {
  assertDigiflazzConfigured();
  const payload = {
    commands: "status-pasca",
    username: process.env.DIGIFLAZZ_USERNAME,
    buyer_sku_code: params.product.providerSku ?? params.product.sku,
    customer_no: params.customerNo,
    ref_id: params.refId,
    sign: signature(params.refId),
  };
  const { json, statusCode } = await postTransaction(payload, "/transaction", params.refId);
  if (statusCode >= 400) {
    return {
      status: "PENDING",
      message: json.data?.message ?? json.message ?? `Status provider belum dapat dikonfirmasi (HTTP ${statusCode}).`,
      raw: json,
    };
  }
  const data = json.data;
  if (!data) {
    return { status: "PENDING", message: json.message ?? "Status belum tersedia.", raw: json };
  }
  const status = parseProviderStatus(data.status);
  if (status === "SUCCESS") {
    return {
      status,
      sn: data.sn ?? "",
      providerRef: params.refId,
      message: data.message ?? "Pembayaran berhasil.",
      raw: json,
      costPrice: data.price !== undefined ? Number(data.price) : undefined,
      adminFee: data.admin !== undefined ? Number(data.admin) : undefined,
    };
  }
  if (status === "FAILED") {
    return { status, message: data.message ?? "Pembayaran gagal.", raw: json };
  }
  return { status: "PENDING", message: data.message ?? "Pembayaran masih diproses.", raw: json };
}

/** Prepaid status check = retry topup with the same ref_id (Digiflazz official). */
export async function checkTransactionStatus(params: {
  product: Product;
  customerNo: string;
  refId: string;
}): Promise<ProviderOutcome> {
  return purchaseToProvider({
    product: params.product,
    customerNo: params.customerNo,
    refId: params.refId,
  });
}

export async function inquiryPLNProvider(customerNo: string): Promise<{
  customerName: string;
  tariff: string;
  power: string;
  segment: string;
}> {
  assertDigiflazzConfigured();
  const username = process.env.DIGIFLAZZ_USERNAME ?? "";
  const sign = signature(customerNo);
  const endpoint = `${baseUrl()}/inquiry-pln`;
  const startedAt = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withTesting({ username, customer_no: customerNo, sign })),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await response.json()) as {
      data?: {
        message?: string;
        status?: string;
        name?: string;
        segment_power?: string;
        tarif?: string;
        daya?: string | number;
      };
    };
    await logProvider({
      direction: "REQUEST",
      endpoint,
      requestBody: { username, customer_no: customerNo, sign: "***" },
      responseBody: json,
      statusCode: response.status,
      durationMs: Date.now() - startedAt,
    });

    if (!response.ok || !json.data || parseProviderStatus(json.data.status) !== "SUCCESS") {
      throw new ApiError(
        400,
        "PLN_INQUIRY_FAILED",
        json.data?.message ?? "ID pelanggan PLN tidak ditemukan."
      );
    }
    const segment = json.data.segment_power ?? "";
    const [tariffFromSegment, powerFromSegment] = segment.split("/").map((value) => value.trim());
    return {
      customerName: json.data.name ?? "Pelanggan PLN",
      tariff: json.data.tarif ?? tariffFromSegment ?? "-",
      power: String(json.data.daya ?? powerFromSegment ?? "-"),
      segment,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "PROVIDER_UNREACHABLE", "Gagal menghubungi Digiflazz.");
  }
}

export async function getDigiflazzBalance(): Promise<{
  balance: number | null;
  message?: string;
}> {
  if (!isDigiflazzConfigured()) {
    return { balance: null, message: "Provider Digiflazz belum dikonfigurasi." };
  }
  const username = process.env.DIGIFLAZZ_USERNAME ?? "";
  const sign = signature("depo");
  const endpoint = `${baseUrl()}/cek-saldo`;
  const startedAt = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withTesting({ cmd: "deposit", username, sign })),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await response.json()) as {
      data?: { deposit?: number; message?: string; rc?: string };
      message?: string;
    };
    await logProvider({
      direction: "REQUEST",
      endpoint,
      requestBody: { cmd: "deposit", username, sign: "***" },
      responseBody: json,
      statusCode: response.status,
      durationMs: Date.now() - startedAt,
    });
    if (!response.ok || typeof json.data?.deposit !== "number") {
      return {
        balance: null,
        message:
          json.data?.message ??
          json.message ??
          (json.data?.rc ? `Digiflazz rc ${json.data.rc}` : "Saldo provider tidak tersedia."),
      };
    }
    return { balance: json.data.deposit };
  } catch (error) {
    return {
      balance: null,
      message: error instanceof Error ? error.message : "Gagal mengambil saldo provider.",
    };
  }
}

/**
 * Cache price-list di memori. Digiflazz membatasi frekuensi pengecekan
 * price-list (rc 83), jadi hasil yang masih segar dipakai ulang.
 */
// Sedikit lebih panjang dari interval cron (15 menit) agar tidak selalu
// menembak API dan kena limitasi "rc 83" dari Digiflazz.
const PRICE_LIST_TTL_MS = 16 * 60 * 1000;
export const priceListCache = new Map<string, { at: number; items: ProviderPriceItem[] }>();
const priceListLastGood = new Map<string, ProviderPriceItem[]>();

/** Cache cadangan di disk supaya limitasi pricelist tidak menghentikan sync. */
function priceListDiskPath(cmd: "prepaid" | "pasca") {
  return path.join(process.cwd(), "var", "cache", `digiflazz-pricelist-${cmd}.json`);
}

async function readDiskCache(cmd: "prepaid" | "pasca"): Promise<ProviderPriceItem[] | null> {
  try {
    const raw = await fs.readFile(priceListDiskPath(cmd), "utf8");
    const parsed = JSON.parse(raw) as { items?: ProviderPriceItem[] };
    if (Array.isArray(parsed.items) && parsed.items.length > 0) return parsed.items;
  } catch {
    // belum ada cache
  }
  return null;
}

async function writeDiskCache(cmd: "prepaid" | "pasca", items: ProviderPriceItem[]) {
  try {
    await fs.mkdir(path.dirname(priceListDiskPath(cmd)), { recursive: true });
    await fs.writeFile(
      priceListDiskPath(cmd),
      JSON.stringify({ at: Date.now(), items }),
      "utf8"
    );
  } catch {
    // cache disk bersifat opsional
  }
}

/**
 * Ambil daftar harga Digiflazz.
 * cmd: "prepaid" untuk prabayar, "pasca" untuk pascabayar.
 */
export async function fetchDigiflazzPriceList(
  cmd: "prepaid" | "pasca",
  options?: { force?: boolean }
): Promise<{ items: ProviderPriceItem[] | null; error?: string; cached?: boolean }> {
  if (!isDigiflazzConfigured()) {
    return { items: null, error: "Digiflazz belum dikonfigurasi (username/API key kosong)." };
  }

  const cached = priceListCache.get(cmd);
  if (!options?.force && cached && Date.now() - cached.at < PRICE_LIST_TTL_MS) {
    return { items: cached.items, cached: true };
  }
  const username = process.env.DIGIFLAZZ_USERNAME ?? "";
  const sign = signature("pricelist");
  const endpoint = `${baseUrl()}/price-list`;
  const startedAt = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withTesting({ cmd, username, sign })),
      signal: AbortSignal.timeout(30_000),
    });
    const json = (await response.json()) as {
      data?:
        | Array<{
            product_name?: string;
            category?: string;
            brand?: string;
            type?: string;
            price?: number | string;
            admin?: number | string;
            commission?: number | string;
            buyer_sku_code?: string;
            buyer_product_status?: boolean;
            seller_product_status?: boolean;
            unlimited_stock?: boolean;
            stock?: number | string;
            desc?: string;
          }>
        | { rc?: string; message?: string };
      message?: string;
    };
    await logProvider({
      direction: "REQUEST",
      endpoint,
      requestBody: { cmd, username, sign: "***" },
      responseBody: { count: Array.isArray(json.data) ? json.data.length : 0, message: json.message },
      statusCode: response.status,
      durationMs: Date.now() - startedAt,
    });
    if (!response.ok) {
      return { items: null, error: `Digiflazz menolak permintaan (HTTP ${response.status}).` };
    }
    if (!Array.isArray(json.data)) {
      const providerMessage = String(
        (json.data as { message?: string } | undefined)?.message ?? json.message ?? ""
      );

      // Limitasi pricelist (rc 83): pakai data terakhir yang valid supaya
      // stok/harga tetap tersinkron dan cron tidak dianggap gagal total.
      if (/limitasi|limit/i.test(providerMessage)) {
        const fallback =
          priceListLastGood.get(cmd) ?? cached?.items ?? (await readDiskCache(cmd));
        if (fallback && fallback.length > 0) {
          return {
            items: fallback,
            cached: true,
            error: "Digiflazz sedang membatasi pengecekan pricelist — memakai data terakhir.",
          };
        }
      }

      return {
        items: null,
        error: providerMessage
          ? `Digiflazz: ${providerMessage}`
          : "Digiflazz tidak mengembalikan daftar harga.",
      };
    }
    const items = json.data
      .filter((item) => Boolean(item.buyer_sku_code))
      .map((item) => ({
        sku: String(item.buyer_sku_code),
        name: item.product_name ?? String(item.buyer_sku_code),
        category: item.category ?? "",
        brand: item.brand ?? "",
        type: item.type ?? "",
        price: Math.max(0, Number(item.price ?? 0)),
        admin: Math.max(0, Number(item.admin ?? 0)),
        commission: Math.max(0, Number(item.commission ?? 0)),
        inStock: Boolean(item.buyer_product_status && item.seller_product_status),
        description: item.desc ?? "",
        unlimitedStock: Boolean(item.unlimited_stock),
        stock: Math.max(0, Number(item.stock ?? 0)),
      }));
    priceListCache.set(cmd, { at: Date.now(), items });
    priceListLastGood.set(cmd, items);
    void writeDiskCache(cmd, items);
    return { items };
  } catch (error) {
    await logProvider({
      direction: "REQUEST",
      endpoint,
      requestBody: { cmd, username, sign: "***" },
      error: error instanceof Error ? error.message : "Unknown error",
      durationMs: Date.now() - startedAt,
    });
    return {
      items: null,
      error: error instanceof Error ? error.message : "Gagal menghubungi Digiflazz.",
    };
  }
}

export async function logDigiflazzCallback(refId: string, body: unknown) {
  await logProvider({
    direction: "CALLBACK",
    endpoint: "/api/webhooks/digiflazz",
    refId,
    requestBody: body,
    statusCode: 200,
  });
}

/** Verify Digiflazz webhook: X-Hub-Signature = sha1=HMAC_SHA1(rawBody, secret) */
export function verifyDigiflazzSignature(rawBody: string, header: string | null) {
  const secret = process.env.DIGIFLAZZ_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const expected = `sha1=${crypto.createHmac("sha1", secret).update(rawBody).digest("hex")}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(header));
  } catch {
    return false;
  }
}
