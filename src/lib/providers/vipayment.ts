import crypto from "crypto";
import type { Product } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { logProvider } from "@/lib/providers/logger";
import type { ProviderOutcome, ProviderPriceItem } from "@/lib/providers/types";

/**
 * Adapter VIP Reseller (VIPayment) — H2H pulsa, paket data, PLN, e-wallet, game.
 *
 * Dokumen: https://vip-reseller.co.id/page/api/prepaid
 *  - Satu endpoint per layanan: /api/prepaid, /api/game-feature, /api/profile
 *  - Body form-urlencoded: key=<API KEY>&sign=<md5(API ID + API KEY)>&type=...
 *  - `type`: order | status | services
 *  - trxid dibuat oleh VIP Reseller (mis. VP123456) → disimpan di Transaction.providerRef
 *  - Status: waiting | processing | success | error
 *  - Webhook memakai header X-Client-Signature = md5(API ID + API KEY)
 *  - Server harus di-whitelist di dashboard VIP Reseller (jika tidak: "IP x.x.x.x is not permitted")
 */

export function isVipaymentConfigured() {
  return Boolean(process.env.VIPAYMENT_API_ID && process.env.VIPAYMENT_API_KEY);
}

export function assertVipaymentConfigured() {
  if (!isVipaymentConfigured()) {
    throw new ApiError(
      503,
      "VIPAYMENT_NOT_CONFIGURED",
      "Provider VIP Reseller belum dikonfigurasi. Isi VIPAYMENT_API_ID dan VIPAYMENT_API_KEY di server."
    );
  }
}

function baseUrl() {
  return (process.env.VIPAYMENT_BASE_URL ?? "https://vip-reseller.co.id/api").replace(/\/+$/, "");
}

/** Signature VIP Reseller bersifat statis: md5(API ID + API KEY). */
export function vipaymentSignature() {
  const apiId = process.env.VIPAYMENT_API_ID ?? "";
  const apiKey = process.env.VIPAYMENT_API_KEY ?? "";
  return crypto.createHash("md5").update(`${apiId}${apiKey}`).digest("hex");
}

function isIpBlockedMessage(message: string) {
  return /is not permitted|not allowed|ip\s+[0-9a-f.:]+/i.test(message);
}

/**
 * Ambil IP publik server dari pesan penolakan provider, mis.
 * "IP 91.192.81.44 is not permitted" → "91.192.81.44".
 * Ini IP yang harus ditempel ke whitelist dashboard VIP Reseller.
 */
export function extractRejectedIp(message: string | null | undefined): string | null {
  if (!message) return null;
  const match = message.match(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/);
  return match ? match[1] : null;
}

function ipNotAllowedError(message: string) {
  return new ApiError(
    503,
    "VIPAYMENT_IP_NOT_WHITELISTED",
    `${message}. Tambahkan IP server ini di dashboard VIP Reseller → Pengaturan API → whitelist IP, lalu coba lagi.`
  );
}

type VipEnvelope<T> = {
  result?: boolean;
  data?: T;
  message?: string;
};

type VipOrderData = {
  trxid?: string;
  data?: string;
  zone?: string;
  code?: string;
  service?: string;
  status?: string;
  note?: string;
  balance?: number | string;
  price?: number | string;
};

type VipServiceItem = {
  brand?: string;
  game?: string;
  server?: string;
  code?: string;
  id?: string;
  name?: string;
  note?: string;
  description?: string | null;
  category?: string;
  type?: string;
  prepost?: string;
  status?: string;
  multi_trx?: boolean;
  maintenace?: string;
  price?: { basic?: number | string; premium?: number | string; special?: number | string } | number | string;
};

const REQUEST_TIMEOUT_MS = 25_000;

async function postVip<T>(params: {
  path: string;
  body: Record<string, string | number | boolean | undefined>;
  refId?: string;
  timeoutMs?: number;
}): Promise<{ json: VipEnvelope<T>; statusCode: number; durationMs: number; endpoint: string }> {
  const endpoint = `${baseUrl()}${params.path}`;
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(params.body)) {
    if (value === undefined || value === null || value === "") continue;
    form.set(key, String(value));
  }

  const startedAt = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(params.timeoutMs ?? REQUEST_TIMEOUT_MS),
    });
    const text = await response.text();
    let json: VipEnvelope<T> = {};
    try {
      json = JSON.parse(text) as VipEnvelope<T>;
    } catch {
      json = { result: false, message: `Respons provider tidak valid (HTTP ${response.status}).` };
    }

    await logProvider({
      provider: "VIPAYMENT",
      direction: "REQUEST",
      endpoint,
      refId: params.refId,
      requestBody: { ...params.body, key: "***", sign: "***" },
      responseBody: json,
      statusCode: response.status,
      durationMs: Date.now() - startedAt,
    });

    return { json, statusCode: response.status, durationMs: Date.now() - startedAt, endpoint };
  } catch (error) {
    await logProvider({
      provider: "VIPAYMENT",
      direction: "REQUEST",
      endpoint,
      refId: params.refId,
      requestBody: { ...params.body, key: "***", sign: "***" },
      error: error instanceof Error ? error.message : "Unknown provider error",
      durationMs: Date.now() - startedAt,
    });
    throw new ApiError(
      502,
      "PROVIDER_UNREACHABLE",
      "Gagal menghubungi VIP Reseller. Periksa koneksi server lalu coba lagi."
    );
  }
}

export function parseVipaymentStatus(status?: string): ProviderOutcome["status"] {
  const value = (status ?? "").trim().toLowerCase();
  if (["success", "sukses", "berhasil", "done"].includes(value)) return "SUCCESS";
  if (["error", "failed", "gagal", "batal", "cancel", "cancelled", "refund"].includes(value)) {
    return "FAILED";
  }
  // waiting, processing, pending, atau status tak dikenal → tetap PENDING.
  // Lebih aman daripada auto-refund saat provider sebenarnya masih memproses.
  return "PENDING";
}

function toNumber(value: number | string | undefined): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Produk game memakai endpoint /game-feature. */
function isGameProduct(product: Product) {
  return product.type === "GAME" || product.requiresZone;
}

function providerSku(product: Product) {
  const sku = (product.providerSku ?? product.sku).trim();
  if (!sku) {
    throw new ApiError(400, "PROVIDER_SKU_MISSING", "SKU provider untuk produk ini belum diisi.");
  }
  return sku;
}

/**
 * Order prabayar (pulsa/data/PLN/e-wallet) atau game/top-up.
 * VIP Reseller membuat trxid sendiri → dikembalikan sebagai providerRef.
 */
export async function purchaseToProvider(params: {
  product: Product;
  customerNo: string;
  zoneId?: string | null;
  refId: string;
}): Promise<ProviderOutcome> {
  assertVipaymentConfigured();
  const { product, customerNo, zoneId, refId } = params;

  if (!product.inStock) {
    return { status: "FAILED", message: "Produk sedang tidak tersedia di provider." };
  }

  const game = isGameProduct(product);
  const body: Record<string, string | undefined> = {
    key: process.env.VIPAYMENT_API_KEY,
    sign: vipaymentSignature(),
    type: "order",
    service: providerSku(product),
    data_no: customerNo,
  };
  if (game && zoneId) body.data_zone = zoneId.trim();

  const { json, statusCode } = await postVip<VipOrderData | VipOrderData[]>({
    path: game ? "/game-feature" : "/prepaid",
    body,
    refId,
  });

  const message = json.message ?? "";
  if (isIpBlockedMessage(message)) throw ipNotAllowedError(message);

  if (statusCode >= 400) {
    return {
      status: "PENDING",
      message: message || `Status belum dapat dikonfirmasi (HTTP ${statusCode}); akan dicek ulang.`,
      raw: json,
    };
  }

  const data = Array.isArray(json.data) ? json.data[0] : json.data;
  if (!json.result || !data) {
    return {
      status: "FAILED",
      message: message || "Provider menolak transaksi.",
      raw: json,
    };
  }

  const status = parseVipaymentStatus(data.status);
  const providerRef = data.trxid ? String(data.trxid) : undefined;
  const costPrice = toNumber(data.price);

  if (status === "SUCCESS") {
    return {
      status,
      sn: data.note ?? "",
      providerRef,
      message: message || "Transaksi berhasil.",
      raw: json,
      costPrice,
    };
  }
  if (status === "PENDING") {
    return {
      status,
      providerRef,
      message: message || "Transaksi sedang diproses provider.",
      raw: json,
      costPrice,
    };
  }
  return {
    status: "FAILED",
    message: data.note || message || "Transaksi gagal di provider.",
    raw: json,
  };
}

/**
 * Cek status transaksi VIP Reseller memakai trxid provider (Transaction.providerRef).
 * VIP tidak menerima ref_id internal kita, jadi trxid wajib sudah tersimpan.
 */
export async function checkTransactionStatus(params: {
  product: Product;
  providerRef?: string | null;
  refId?: string;
}): Promise<ProviderOutcome> {
  assertVipaymentConfigured();
  const trxid = params.providerRef?.trim();
  if (!trxid) {
    return {
      status: "PENDING",
      message: "Transaksi belum memiliki ID provider (trxid). Tunggu callback atau cek ulang beberapa saat.",
    };
  }

  const game = isGameProduct(params.product);
  const { json, statusCode } = await postVip<VipOrderData | VipOrderData[]>({
    path: game ? "/game-feature" : "/prepaid",
    body: {
      key: process.env.VIPAYMENT_API_KEY,
      sign: vipaymentSignature(),
      type: "status",
      trxid,
      limit: 1,
    },
    refId: params.refId,
  });

  const message = json.message ?? "";
  if (isIpBlockedMessage(message)) throw ipNotAllowedError(message);

  if (statusCode >= 400) {
    return {
      status: "PENDING",
      message: message || `Status belum dapat dikonfirmasi (HTTP ${statusCode}).`,
      raw: json,
    };
  }

  const rows = Array.isArray(json.data) ? json.data : json.data ? [json.data] : [];
  const row = rows.find((item) => !item.trxid || String(item.trxid) === trxid) ?? rows[0];
  if (!row) {
    return { status: "PENDING", message: message || "Status transaksi belum tersedia.", raw: json };
  }

  const status = parseVipaymentStatus(row.status);
  if (status === "SUCCESS") {
    return {
      status,
      sn: row.note ?? "",
      providerRef: trxid,
      message: message || "Transaksi berhasil.",
      raw: json,
      costPrice: toNumber(row.price),
    };
  }
  if (status === "FAILED") {
    return {
      status,
      message: row.note || message || "Transaksi gagal di provider.",
      raw: json,
    };
  }
  return { status: "PENDING", message: message || "Transaksi masih diproses.", raw: json };
}

/** Game dengan Zone ID wajib. Daftar konservatif, admin tetap bisa ubah manual. */
const ZONE_REQUIRED_GAMES = [
  "MOBILE LEGEND",
  "MOBILE LEGENDS",
  "MLBB",
  "GENSHIN",
  "HONKAI",
  "ZENLESS",
  "WUTHERING",
  "LIFEAFTER",
  "LIFE AFTER",
  "VALORANT",
  "ARENA OF VALOR",
  "TOM AND JERRY",
];

function needsZone(name: string) {
  const upper = name.toUpperCase();
  return ZONE_REQUIRED_GAMES.some((keyword) => upper.includes(keyword));
}

function normalizeService(item: VipServiceItem, source: "prepaid" | "game"): ProviderPriceItem | null {
  const sku = String(item.code ?? item.id ?? "").trim();
  if (!sku) return null;
  const rawName = String(item.name ?? sku).trim();
  const price = item.price;
  const basic =
    typeof price === "object" && price !== null
      ? toNumber(price.basic) ?? toNumber(price.premium) ?? toNumber(price.special) ?? 0
      : toNumber(price) ?? 0;

  const status = (item.status ?? "").trim().toLowerCase();
  const inStock = status === "available" || status === "tersedia" || status === "normal";

  // Endpoint /game-feature memakai field `game` (mis. "Ace Racer") sebagai
  // pengelompokan; `brand` umumnya kosong. `server` sudah terwakili di kode SKU.
  const game = String(item.game ?? "").trim();
  const brand = source === "game" ? game || String(item.brand ?? "").trim() : String(item.brand ?? "").trim();
  const name = source === "game" && game && !rawName.toLowerCase().includes(game.toLowerCase())
    ? `${game} — ${rawName}`
    : rawName;

  const category = String(item.category ?? (source === "game" ? "Games" : "")).trim();
  const type = source === "game" ? "game" : String(item.type ?? "").trim();
  const prepostRaw = (item.prepost ?? "").trim().toLowerCase();
  const prepost: ProviderPriceItem["prepost"] =
    prepostRaw === "postpaid" || prepostRaw === "pascabayar"
      ? "postpaid"
      : prepostRaw === "prepaid" || prepostRaw === "prabayar"
        ? "prepaid"
        : undefined;

  return {
    sku,
    name,
    category: source === "game" && !category ? "Games" : category,
    brand,
    type,
    price: Math.max(0, basic),
    admin: 0,
    commission: 0,
    inStock,
    description: String(item.note ?? item.description ?? "").trim(),
    unlimitedStock: true,
    stock: inStock ? 999 : 0,
    prepost,
    requiresZone: source === "game" ? needsZone(game || rawName) : false,
    familyHint: source === "prepaid" ? String(item.category ?? "").trim() || undefined : undefined,
  };
}

export type VipaymentCatalogResult = {
  items: ProviderPriceItem[];
  error?: string;
  prepaidCount: number;
  gameCount: number;
};

/**
 * Ambil seluruh katalog VIP Reseller: layanan prabayar + game.
 * Item pascabayar dibuang karena alur inquiry/tagihan hanya didukung Digiflazz.
 */
export async function fetchVipaymentPriceList(options?: {
  includeGame?: boolean;
  includePrepaid?: boolean;
}): Promise<VipaymentCatalogResult> {
  if (!isVipaymentConfigured()) {
    return {
      items: [],
      error: "VIP Reseller belum dikonfigurasi (VIPAYMENT_API_ID / VIPAYMENT_API_KEY kosong).",
      prepaidCount: 0,
      gameCount: 0,
    };
  }

  const includeGame = options?.includeGame ?? true;
  const includePrepaid = options?.includePrepaid ?? true;
  const credentials = {
    key: process.env.VIPAYMENT_API_KEY,
    sign: vipaymentSignature(),
    type: "services",
  };

  const [prepaidResult, gameResult] = await Promise.allSettled([
    includePrepaid
      ? postVip<VipServiceItem[]>({
          path: "/prepaid",
          body: credentials,
          timeoutMs: 60_000,
        })
      : Promise.resolve(null),
    includeGame
      ? postVip<VipServiceItem[]>({
          path: "/game-feature",
          body: credentials,
          timeoutMs: 60_000,
        })
      : Promise.resolve(null),
  ]);

  const items: ProviderPriceItem[] = [];
  const errors: string[] = [];
  let prepaidCount = 0;
  let gameCount = 0;

  if (prepaidResult.status === "fulfilled" && prepaidResult.value) {
    const { json } = prepaidResult.value;
    if (isIpBlockedMessage(json.message ?? "")) {
      errors.push(ipNotAllowedError(json.message ?? "").message);
    } else if (!json.result || !Array.isArray(json.data)) {
      errors.push(json.message ?? "Gagal mengambil daftar layanan prabayar VIP Reseller.");
    } else {
      for (const raw of json.data) {
        const normalized = normalizeService(raw, "prepaid");
        // Pascabayar tidak diimpor: alur cek tagihan belum didukung provider ini.
        if (!normalized || normalized.prepost === "postpaid") continue;
        if (/pascabayar|postpaid/i.test(`${normalized.category} ${normalized.type}`)) continue;
        items.push(normalized);
        prepaidCount += 1;
      }
    }
  } else if (prepaidResult.status === "rejected") {
    errors.push(
      prepaidResult.reason instanceof Error
        ? prepaidResult.reason.message
        : "Gagal mengambil daftar layanan prabayar VIP Reseller."
    );
  }

  if (gameResult.status === "fulfilled" && gameResult.value) {
    const { json } = gameResult.value;
    if (isIpBlockedMessage(json.message ?? "")) {
      errors.push(ipNotAllowedError(json.message ?? "").message);
    } else if (!json.result || !Array.isArray(json.data)) {
      errors.push(json.message ?? "Gagal mengambil daftar layanan game VIP Reseller.");
    } else {
      for (const raw of json.data) {
        const normalized = normalizeService(raw, "game");
        if (!normalized) continue;
        items.push(normalized);
        gameCount += 1;
      }
    }
  } else if (gameResult.status === "rejected") {
    errors.push(
      gameResult.reason instanceof Error
        ? gameResult.reason.message
        : "Gagal mengambil daftar layanan game VIP Reseller."
    );
  }

  // Dedupe by SKU (prepaid + game bisa punya kode sama).
  const unique = new Map<string, ProviderPriceItem>();
  for (const item of items) {
    if (!unique.has(item.sku)) unique.set(item.sku, item);
  }

  const ipBlocked = errors.some((message) => isIpBlockedMessage(message));
  const error = ipBlocked
    ? "IP server ini belum di-whitelist oleh VIP Reseller. Tambahkan IP publik server di dashboard VIP Reseller → Pengaturan API, lalu sinkronkan ulang."
    : errors.length > 0
      ? Array.from(new Set(errors)).join(" ")
      : undefined;

  return {
    items: Array.from(unique.values()),
    error,
    prepaidCount,
    gameCount,
  };
}

export type VipaymentProfile = {
  full_name?: string;
  username?: string;
  balance?: number | string;
  point?: number | string;
  level?: string;
  registered?: string;
};

/** Profil + saldo. Dipakai untuk tes koneksi di panel admin. */
export async function getVipaymentProfile(): Promise<{
  balance: number | null;
  profile: VipaymentProfile | null;
  message?: string;
  ipBlocked?: boolean;
}> {
  if (!isVipaymentConfigured()) {
    return { balance: null, profile: null, message: "VIP Reseller belum dikonfigurasi." };
  }
  try {
    const { json } = await postVip<VipaymentProfile>({
      path: "/profile",
      body: { key: process.env.VIPAYMENT_API_KEY, sign: vipaymentSignature() },
      timeoutMs: 15_000,
    });
    const message = json.message ?? "";
    if (isIpBlockedMessage(message)) {
      return { balance: null, profile: null, message, ipBlocked: true };
    }
    if (!json.result || !json.data) {
      return { balance: null, profile: null, message: message || "Profil provider tidak tersedia." };
    }
    return {
      balance: toNumber(json.data.balance) ?? null,
      profile: json.data,
      message,
    };
  } catch (error) {
    return {
      balance: null,
      profile: null,
      message: error instanceof Error ? error.message : "Gagal mengambil saldo provider.",
    };
  }
}

export async function getVipaymentBalance(): Promise<{
  balance: number | null;
  message?: string;
}> {
  const result = await getVipaymentProfile();
  return { balance: result.balance, message: result.message };
}

export async function logVipaymentCallback(
  body: unknown,
  refId?: string,
  error?: string
) {
  await logProvider({
    provider: "VIPAYMENT",
    direction: "CALLBACK",
    endpoint: "/api/webhooks/vipayment",
    refId,
    requestBody: body,
    statusCode: error ? 400 : 200,
    error,
  });
}

/** Verify webhook VIP Reseller: X-Client-Signature = md5(API ID + API KEY). */
export function verifyVipaymentSignature(header: string | null) {
  if (!header || !isVipaymentConfigured()) return false;
  const expected = vipaymentSignature();
  const received = header.trim().toLowerCase();
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  } catch {
    return false;
  }
}
