import type { Operator, ProductCategory, ProductProvider, ProductType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { D } from "@/lib/money";
import { getAppSettings } from "@/lib/settings";
import { resolveFamily } from "@/lib/product-family";
import { htmlToText } from "@/lib/text";
import type { ProviderPriceItem } from "@/lib/providers/types";

const CATEGORY_DEFS = [
  { slug: "pulsa", name: "Pulsa Reguler", type: "PRABAYAR", icon: "Smartphone", accent: "blue", sortOrder: 1 },
  { slug: "paket-data", name: "Paket Data", type: "PRABAYAR", icon: "Wifi", accent: "sky", sortOrder: 2 },
  { slug: "masa-aktif", name: "Masa Aktif", type: "PRABAYAR", icon: "Clock", accent: "indigo", sortOrder: 3 },
  { slug: "pln", name: "Token Listrik PLN", type: "PRABAYAR", icon: "Zap", accent: "amber", sortOrder: 4 },
  { slug: "ewallet", name: "Top-Up E-Wallet", type: "PRABAYAR", icon: "Wallet", accent: "violet", sortOrder: 5 },
  { slug: "streaming", name: "Streaming & Hiburan", type: "PRABAYAR", icon: "PlayCircle", accent: "rose", sortOrder: 6 },
  { slug: "apps", name: "Aplikasi Premium", type: "PRABAYAR", icon: "Sparkles", accent: "fuchsia", sortOrder: 7 },
  { slug: "game", name: "Voucher Game", type: "PRABAYAR", icon: "Gamepad2", accent: "pink", sortOrder: 8 },
  { slug: "pascabayar", name: "Pascabayar", type: "PASCABAYAR", icon: "ReceiptText", accent: "emerald", sortOrder: 9 },
  { slug: "esim", name: "eSIM Roaming", type: "PRABAYAR", icon: "Signal", accent: "teal", sortOrder: 10 },
  { slug: "gas", name: "Gas & Token", type: "PRABAYAR", icon: "Flame", accent: "orange", sortOrder: 11 },
  // Rincian pascabayar: tiap jenis tagihan punya halaman sendiri agar
  // pengguna tidak menerima campuran biller dalam satu daftar.
  { slug: "pln-pascabayar", name: "PLN Pascabayar", type: "PASCABAYAR", icon: "Zap", accent: "amber", sortOrder: 20 },
  { slug: "bpjs", name: "BPJS Kesehatan", type: "PASCABAYAR", icon: "HeartPulse", accent: "emerald", sortOrder: 21 },
  { slug: "internet-tv", name: "Internet & TV", type: "PASCABAYAR", icon: "Wifi", accent: "sky", sortOrder: 22 },
  { slug: "pbb", name: "PBB & Pajak", type: "PASCABAYAR", icon: "Landmark", accent: "stone", sortOrder: 23 },
  { slug: "gas-pascabayar", name: "Gas Negara", type: "PASCABAYAR", icon: "Flame", accent: "orange", sortOrder: 24 },
  { slug: "multifinance", name: "Multifinance", type: "PASCABAYAR", icon: "Building2", accent: "slate", sortOrder: 25 },
  { slug: "ewallet-pascabayar", name: "Tagihan E-Wallet", type: "PASCABAYAR", icon: "Wallet", accent: "violet", sortOrder: 26 },
  { slug: "pdam", name: "PDAM / Air", type: "PASCABAYAR", icon: "Droplets", accent: "cyan", sortOrder: 27 },
] as const;

type CategorySlug = (typeof CATEGORY_DEFS)[number]["slug"];

const CATEGORY_MAP: Record<string, CategorySlug> = {
  pulsa: "pulsa",
  "paket data": "paket-data",
  data: "paket-data",
  "masa aktif": "masa-aktif",
  "paket masa aktif": "masa-aktif",
  sms: "masa-aktif",
  "paket sms": "masa-aktif",
  "paket telepon": "masa-aktif",
  "paket suara": "masa-aktif",
  pln: "pln",
  "token pln": "pln",
  "e-money": "ewallet",
  "e-wallet": "ewallet",
  ewallet: "ewallet",
  "e money": "ewallet",
  apps: "apps",
  aplikasi: "apps",
  "aplikasi premium": "apps",
  "premium apps": "apps",
  software: "apps",
  "ai tools": "apps",
  streaming: "streaming",
  "voucher streaming": "streaming",
  "tv streaming": "streaming",
  "app premium": "apps",
  hiburan: "streaming",
  games: "game",
  game: "game",
  voucher: "paket-data",
  "voucher game": "game",
  tv: "streaming",
  "aktivasi voucher": "paket-data",
  esim: "esim",
  "e sim": "esim",
  gas: "gas",
  pascabayar: "pascabayar",
  postpaid: "pascabayar",
};

/**
 * Produk pascabayar Digiflazz (cmd "pasca") dipetakan ke kategori rinci
 * sesuai kategori resmi provider. Fallback ke kategori payung "pascabayar"
 * bila jenisnya belum dikenali.
 */
function mapPostpaidCategory(item: ProviderPriceItem): CategorySlug {
  const category = String(item.category ?? "").trim().toUpperCase();
  const brand = String(item.brand ?? "").trim().toUpperCase();
  const text = `${category} ${brand} ${item.name ?? ""}`.toUpperCase();
  if (category === "E-MONEY" || brand.includes("E-MONEY")) return "ewallet-pascabayar";
  if (category === "PLN PASCABAYAR" || text.includes("PLN")) return "pln-pascabayar";
  if (category === "BPJS KESEHATAN" || text.includes("BPJS")) return "bpjs";
  if (text.includes("PDAM")) return "pdam";
  if (category === "PBB" || text.includes("PBB")) return "pbb";
  if (category === "GAS NEGARA" || text.includes("GAS") || text.includes("PERTAGAS")) return "gas-pascabayar";
  if (category === "MULTIFINANCE" || text.includes("MULTIFINANCE") || text.includes("FINANCE")) return "multifinance";
  if (
    category === "INTERNET PASCABAYAR" ||
    text.includes("INDIHOME") ||
    text.includes("SPEEDY") ||
    text.includes("INTERNET") ||
    text.includes("TV") ||
    text.includes("WIFI")
  ) {
    return "internet-tv";
  }
  return "pascabayar";
}

/**
 * Tipe produk pascabayar dipilih sesuai jenis biller. Operator pascabayar
 * tetap memakai mapping biasa ("Bebas Nominal" → DANA/GoPay/…).
 */
function mapPostpaidType(item: ProviderPriceItem, categorySlug: CategorySlug): ProductType {
  switch (categorySlug) {
    case "pln-pascabayar":
      return "PLN_PASCABAYAR";
    case "bpjs":
      return "BPJS";
    case "pdam":
      return "PDAM";
    case "pbb":
      return "PBB";
    case "gas-pascabayar":
      return "GAS";
    case "multifinance":
      return "MULTIFINANCE";
    case "ewallet-pascabayar":
      return "E_WALLET";
    case "internet-tv":
      return String(item.brand ?? "").toUpperCase().includes("TV") ? "TV" : "INTERNET";
    default:
      return mapProductType(item, "pascabayar");
  }
}

const APP_RE =
  /chatgpt|openai|gemini|canva|capcut|picsart|zoom|microsoft|office 365|microsoft 365|adobe|grammarly|wps|corel|filmora|elevenlabs|perplexity|claude|midjourney|notion|duolingo|scribd|turnitin|quizlet|linkedin premium|telegram premium|antivirus|vpn|windows|autocad|freepik|envato|shutterstock/;

const STREAMING_RE =
  /netflix|spotify|vidio|viu|iqiyi|disney|weverse|youtube|wetv|bstation|streaming|prime video|hbo|apple tv|aplikasi premium/;

function mapCategory(item: ProviderPriceItem): CategorySlug | null {
  const category = item.category.trim().toLowerCase();
  const text = `${item.category} ${item.type}`.trim().toLowerCase();
  // Provider sering menaruh layanan streaming di kategori "Games"/"Voucher",
  // jadi nama brand diperiksa lebih dulu sebelum pemetaan kategori generik.
  // Nama produk hanya dipakai bila brand kosong — kalau tidak, bundel seperti
  // "Mobile Legends + iQIYI" ikut terlempar ke kategori streaming.
  const brandText = String(item.brand ?? "").trim().toLowerCase();
  const nameText = brandText ? "" : String(item.name ?? "").toLowerCase();
  if (APP_RE.test(brandText) || APP_RE.test(nameText)) return "apps";
  if (STREAMING_RE.test(brandText) || STREAMING_RE.test(nameText)) return "streaming";
  if (CATEGORY_MAP[category]) return CATEGORY_MAP[category];
  if (text.includes("pasca") || text.includes("postpaid")) return "pascabayar";
  if (text.includes("pln")) return "pln";
  if (STREAMING_RE.test(text) || STREAMING_RE.test(brandText)) {
    return "streaming";
  }
  if (text.includes("game") || text.includes("voucher") || text.includes("top up game")) return "game";
  if (text.includes("wallet") || text.includes("money") || text.includes("dana") || text.includes("ovo") || text.includes("gopay") || text.includes("shopeepay")) return "ewallet";
  if (text.includes("internet") || text.includes("data")) return "paket-data";
  if (text.includes("pulsa")) return "pulsa";
  if (text.includes("aktif") || text.includes("sms") || text.includes("telepon") || text.includes("suara")) {
    return "masa-aktif";
  }
  return null;
}

function mapOperator(item: ProviderPriceItem, category: CategorySlug): Operator {
  // Hanya brand + nama yang dipakai. `type` provider sering memuat kata
  // "paket-internet"/"data" yang membuat operator salah (contoh: By.U → INTERNET).
  const text = `${item.brand} ${item.name}`.toUpperCase();
  if (category === "game") return "GAME";
  if (category === "streaming" || category === "apps") return "OTHER";
  if (text.includes("BY.U") || text.includes("BYU")) return "TELKOMSEL";
  if (text.includes("TELKOMSEL") || text.includes("TSEL")) return "TELKOMSEL";
  if (text.includes("INDOSAT") || text.includes("ISAT") || text.includes("IM3")) return "INDOSAT";
  if (text.includes("AXIS")) return "AXIS";
  if (text.includes("XL")) return "XL";
  if (text.includes("TRI") || text.includes("THREE") || text.includes("3 ")) return "TRI";
  if (text.includes("SMARTFREN") || text.includes("SMART")) return "SMARTFREN";
  if (text.includes("DANA")) return "DANA";
  if (text.includes("GOPAY") || text.includes("GOJEK") || text.includes("GO PAY")) return "GOPAY";
  if (text.includes("OVO")) return "OVO";
  if (text.includes("SHOPEE")) return "SHOPEEPAY";
  if (text.includes("LINKAJA")) return "LINKAJA";
  if (text.includes("PLN")) return "PLN";
  if (text.includes("PDAM")) return "PDAM";
  if (text.includes("BPJS")) return "BPJS";
  if (text.includes("INDIHOME") || text.includes("WIFI") || text.includes("INTERNET RUMAH")) {
    return "INTERNET";
  }
  if (text.includes("TV")) return "INTERNET";
  return "OTHER";
}

function mapProductType(item: ProviderPriceItem, category: CategorySlug): ProductType {
  if (category === "pulsa") return "PULSA";
  if (category === "paket-data") return "DATA";
  if (category === "masa-aktif") return "MASA_AKTIF";
  if (category === "pln") return "PLN_TOKEN";
  if (category === "ewallet") return "E_WALLET";
  if (category === "game") return "GAME";
  if (category === "streaming" || category === "apps") return "VOUCHER";
  if (category === "esim" || category === "gas") return "VOUCHER";
  const text = `${item.brand} ${item.name}`.toUpperCase();
  if (text.includes("PLN")) return "PLN_PASCABAYAR";
  if (text.includes("PDAM")) return "PDAM";
  if (text.includes("BPJS")) return "BPJS";
  if (text.includes("TV")) return "TV";
  return "INTERNET";
}

async function ensureCategories() {
  const map = new Map<CategorySlug, ProductCategory>();
  for (const def of CATEGORY_DEFS) {
    const category = await prisma.productCategory.upsert({
      where: { slug: def.slug },
      create: {
        slug: def.slug,
        name: def.name,
        type: def.type,
        icon: def.icon,
        accent: def.accent,
        sortOrder: def.sortOrder,
        isActive: true,
      },
      update: {},
    });
    map.set(def.slug, category);
  }
  return map;
}

export type CatalogSyncResult = {
  created: number;
  updated: number;
  skipped: number;
  unavailable: number;
  total: number;
};

export type CatalogSyncOptions = {
  /** Provider asal katalog. Default DIGIFLAZZ agar kompatibel dengan pemanggil lama. */
  provider?: ProductProvider;
  /** Slug kategori yang tidak boleh diimpor (mis. ["game"] jika game ditangani VIP). */
  excludeCategories?: string[];
};

/**
 * Impor/update katalog dari price list provider H2H.
 * Markup yang sudah diatur admin TIDAK ditimpa.
 *
 * SKU produk VIP Reseller diberi prefix `VP-` supaya tidak bentrok dengan
 * SKU Digiflazz pada kolom unik `Product.sku`. Kode asli tetap disimpan
 * di `Product.providerSku` dan dipakai saat order.
 */
export async function syncCatalogFromProvider(
  prepaid: ProviderPriceItem[],
  postpaid: ProviderPriceItem[],
  options: CatalogSyncOptions = {}
): Promise<CatalogSyncResult> {
  const provider = options.provider ?? "DIGIFLAZZ";
  const excludeCategories = new Set(options.excludeCategories ?? []);
  const categories = await ensureCategories();
  const settings = await getAppSettings();
  const markupDefaults = [
    { role: "MEMBER" as const, type: "PERCENT" as const, value: D(settings.defaultMarkupMember) },
    { role: "AGEN" as const, type: "PERCENT" as const, value: D(settings.defaultMarkupAgen) },
    { role: "VIP" as const, type: "PERCENT" as const, value: D(settings.defaultMarkupVip) },
  ];

  const all = [
    ...prepaid.map((item) => ({ item, postpaid: false })),
    ...postpaid.map((item) => ({ item, postpaid: true })),
  ];

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let unavailable = 0;
  const syncedSkus: string[] = [];
  const seenProviderSkus = new Set<string>();

  for (const { item, postpaid: isPostpaid } of all) {
    // Provider non-Digiflazz belum punya alur inquiry pascabayar.
    if (isPostpaid && provider !== "DIGIFLAZZ") {
      skipped += 1;
      continue;
    }
    const categorySlug = isPostpaid ? mapPostpaidCategory(item) : mapCategory(item);
    if (!categorySlug) {
      skipped += 1;
      continue;
    }
    const category = categories.get(categorySlug);
    if (!category) {
      skipped += 1;
      continue;
    }
    if (excludeCategories.has(categorySlug)) {
      skipped += 1;
      continue;
    }
    const providerSku = item.sku.trim();
    if (!providerSku || seenProviderSkus.has(providerSku)) {
      skipped += 1;
      continue;
    }
    seenProviderSkus.add(providerSku);
    const sku = provider === "VIPAYMENT" ? `VP-${providerSku}` : providerSku;

    const operator = mapOperator(item, categorySlug);
    // Pascabayar: pakai tipe dari jenis biller agar label & alur benar.
    const type = isPostpaid ? mapPostpaidType(item, categorySlug) : mapProductType(item, categorySlug);
    const family = categorySlug === "game" ? null : resolveFamily(item.name, operator, item.familyHint);
    const costPrice = isPostpaid ? 0 : item.price;
    // Pascabayar: biaya admin provider disimpan sebagai informasi tagihan.
    // Tidak dipakai menghitung harga jual (nominal final dari inquiry biller).
    const adminFee = isPostpaid ? Math.max(0, Number(item.admin ?? 0)) : 0;
    // Game dari Digiflazz hampir selalu butuh Zone ID (server/server ID).
    const requiresZone = Boolean(item.requiresZone) || categorySlug === "game";
    const inStock = item.inStock;
    if (!inStock) unavailable += 1;

    const existing = await prisma.product.findUnique({ where: { sku } });
    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: item.name,
          providerSku,
          brand: item.brand || existing.brand,
          family,
          categoryId: category.id,
          type,
          operator,
          costPrice: D(costPrice),
          adminFee: D(adminFee),
          description: htmlToText(item.description) ?? existing.description,
          inStock,
          provider,
          requiresInquiry: isPostpaid,
          ...(item.requiresZone ? { requiresZone: true } : {}),
        },
      });
      updated += 1;
    } else {
      await prisma.product.create({
        data: {
          categoryId: category.id,
          name: item.name,
          sku,
          providerSku,
          brand: item.brand || null,
          family,
          type,
          operator,
          provider,
          costPrice: D(costPrice),
          adminFee: D(adminFee),
          description: htmlToText(item.description),
          isActive: true,
          inStock,
          requiresInquiry: isPostpaid,
          requiresZone,
          markups: { create: markupDefaults },
        },
      });
      created += 1;
    }
    syncedSkus.push(sku);
  }

  if (syncedSkus.length > 0) {
    // providerSku menyimpan kode asli; kolom sku sudah diberi prefix provider.
    const syncedProviderSkus = syncedSkus.map((value) =>
      provider === "VIPAYMENT" && value.startsWith("VP-") ? value.slice(3) : value
    );
    await prisma.product.updateMany({
      where: {
        provider,
        providerSku: { notIn: syncedProviderSkus },
      },
      data: { inStock: false },
    });
  }

  return {
    created,
    updated,
    skipped,
    unavailable,
    total: syncedSkus.length,
  };
}
