/**
 * Pengelompokan produk prabayar menjadi "grup paket" yang mudah dipahami user.
 * Contoh Indosat: Freedom, Freedom Combo, Freedom Longlife, Jabodetabek, Umroh & Haji, Mini, Apps, Gift Data, Reguler.
 *
 * Fungsi murni (tanpa dependensi server) supaya bisa dipakai saat sinkronisasi
 * katalog maupun di komponen UI.
 */

export type FamilyRule = {
  /** Kata kunci pada nama produk (uppercase). */
  match: string[];
  /** Nama grup yang ditampilkan. */
  family: string;
};

const GLOBAL_RULES: FamilyRule[] = [
  { match: ["UMROH", "HAJI"], family: "Umroh & Haji" },
];

const RULES_BY_OPERATOR: Record<string, FamilyRule[]> = {
  INDOSAT: [
    { match: ["SANSASI", "SANA SINI"], family: "Sansasi" },
    { match: ["RAMADHAN", "RAMADAN"], family: "Ramadhan" },
    { match: ["SATPAM"], family: "Satpam+" },
    { match: ["LEBARAN"], family: "Lebaran" },
    { match: ["JABODETABEK"], family: "Freedom Jabodetabek" },
    { match: ["FREEDOM COMBO"], family: "Freedom Combo" },
    { match: ["FREEDOM LONGLIFE"], family: "Freedom Longlife" },
    { match: ["FREEDOM KUOTA HARIAN"], family: "Freedom Harian" },
    { match: ["FREEDOM INTERNET HARIAN"], family: "Freedom Harian" },
    { match: ["FREEDOM INTERNET"], family: "Freedom Internet" },
    { match: ["FREEDOM U"], family: "Freedom U" },
    { match: ["FREEDOM"], family: "Freedom" },
    { match: ["GIFT DATA"], family: "Gift Data" },
    { match: ["APPS"], family: "Apps Kuota" },
    { match: ["MINI"], family: "Data Mini" },
    { match: ["COMBO"], family: "Combo" },
    { match: ["HARIAN"], family: "Harian" },
  ],
  TELKOMSEL: [
    { match: ["BY.U", "BYU"], family: "By.U" },
    { match: ["SURPRISE"], family: "Surprise Deal" },
    { match: ["COMBO SAKTI"], family: "Combo Sakti" },
    { match: ["ILMUPEDIA"], family: "Ilmupedia" },
    { match: ["OMG"], family: "OMG!" },
    { match: ["ORBIT"], family: "Orbit" },
    { match: ["KETENGAN"], family: "Ketengan" },
    { match: ["MINI"], family: "Data Mini" },
    { match: ["YOUTUBE"], family: "YouTube" },
    { match: ["VIDIO", "NONTON", "SPOTIFY", "NETFLIX"], family: "Aplikasi" },
    { match: ["GAMES", "GAME"], family: "Games" },
    { match: ["BULANAN"], family: "Bulanan" },
    { match: ["HARIAN"], family: "Harian" },
  ],
  XL: [
    { match: ["XTRA COMBO FLEX"], family: "Xtra Combo Flex" },
    { match: ["XTRA COMBO"], family: "Xtra Combo" },
    { match: ["XTRA KUOTA"], family: "Xtra Kuota" },
    { match: ["XTRA HOTROD"], family: "Xtra Hotrod" },
    { match: ["XTRA ON"], family: "Xtra On" },
    { match: ["XTRA"], family: "Xtra" },
    { match: ["COMBO LITE"], family: "Combo Lite" },
    { match: ["VIDIO", "NONTON", "SPOTIFY", "NETFLIX"], family: "Aplikasi" },
    { match: ["GAMES", "GAME"], family: "Games" },
    { match: ["BEBAS"], family: "Bebas" },
  ],
  AXIS: [
    { match: ["KZL"], family: "KZL" },
    { match: ["BRO"], family: "Bronet" },
    { match: ["OWL"], family: "OWL" },
    { match: ["GAMES", "GAME"], family: "Games" },
  ],
  TRI: [
    { match: ["ALWAYS ON", "ALWAYSON", "AON"], family: "AlwaysOn" },
    { match: ["HAPPY"], family: "Happy" },
    { match: ["KETENGAN"], family: "Ketengan" },
    { match: ["GAMES", "GAME"], family: "Games" },
  ],
  SMARTFREN: [
    { match: ["UNLIMITED"], family: "Unlimited" },
    { match: ["NONSTOP"], family: "Nonstop" },
    { match: ["BORONGAN"], family: "Borongan" },
    { match: ["GAMES", "GAME"], family: "Games" },
  ],
  DANA: [
    { match: ["DANA"], family: "DANA" },
  ],
  GOPAY: [
    { match: ["GOPAY", "GOJEK"], family: "GoPay" },
  ],
  OVO: [
    { match: ["OVO"], family: "OVO" },
  ],
  SHOPEEPAY: [
    { match: ["SHOPEE"], family: "ShopeePay" },
  ],
  LINKAJA: [
    { match: ["LINKAJA"], family: "LinkAja" },
  ],
  PLN: [
    { match: ["TOKEN"], family: "Token Listrik" },
    { match: ["PLN"], family: "PLN" },
  ],
};

/** Fallback ketika tidak ada kata kunci yang cocok. */
export const DEFAULT_FAMILY = "Reguler";

/**
 * Deteksi paket 5G. Pakai word-boundary supaya "5G 9GB" cocok, tetapi
 * "75GB" / "50GB" tidak dianggap 5G.
 */
const FIVE_G_PATTERN = /\b5g\b/i;

/**
 * Tandai family dengan generasi jaringan (5G) supaya paket 5G terpisah
 * dari paket reguler di filter web maupun aplikasi native.
 */
function withNetworkGeneration(name: string, family: string): string {
  if (!FIVE_G_PATTERN.test(name ?? "")) return family;
  if (FIVE_G_PATTERN.test(family)) return family;
  return `${family} 5G`;
}

const GENERIC_CATEGORIES = new Set([
  "",
  "UMUM",
  "PULSA",
  "PAKET DATA",
  "DATA",
  "VOUCHER",
  "GAME",
  "GAMES",
  "EWALLET",
  "E-MONEY",
  "E MONEY",
  "PASCABAYAR",
]);

const CATEGORY_LABELS: Record<string, string> = {
  "UMROH HAJI": "Umroh & Haji",
  "UMROH HAJI COMBO": "Umroh & Haji Combo",
  "UMROH HAJI INTERNET": "Umroh & Haji Internet",
  UMROH: "Umroh & Haji",
  "UMROH PLUS": "Umroh Plus",
  "PULSA TRANSFER": "Pulsa Transfer",
  "MASA AKTIF": "Masa Aktif",
  YOUTUBE: "YouTube",
  "TIKTOK": "TikTok",
  KZL: "KZL",
};

/**
 * Tentukan grup paket sebuah produk.
 * Prioritas: kategori resmi provider (mis. "Freedom Combo") → kata kunci nama.
 */
export function resolveFamily(
  name: string,
  operator: string,
  providerCategory?: string | null
): string {
  const raw = (providerCategory ?? "").trim();
  const key = raw.toUpperCase();

  const family =
    raw && !GENERIC_CATEGORIES.has(key)
      ? CATEGORY_LABELS[key] ?? raw
      : deriveFamily(name, operator);

  return withNetworkGeneration(name, family);
}

export /** Aturan cadangan: hanya dipakai bila tidak ada aturan operator yang cocok. */
const LOW_PRIORITY_RULES: FamilyRule[] = [
  { match: ["PROMO", "DISKON"], family: "Promo" },
];

function deriveFamily(name: string, operator: string): string {
  const upper = (name ?? "").toUpperCase();

  for (const rule of GLOBAL_RULES) {
    if (rule.match.some((keyword) => upper.includes(keyword))) return rule.family;
  }

  const rules = RULES_BY_OPERATOR[operator] ?? [];
  for (const rule of rules) {
    if (rule.match.some((keyword) => upper.includes(keyword))) return rule.family;
  }

  for (const rule of LOW_PRIORITY_RULES) {
    if (rule.match.some((keyword) => upper.includes(keyword))) return rule.family;
  }

  return DEFAULT_FAMILY;
}

/** Urutan tampil grup: Reguler/Lainnya ditaruh paling akhir. */
export function familySortWeight(family: string): number {
  if (family === DEFAULT_FAMILY) return 1000;
  if (family === "Umroh & Haji") return 900;
  return 0;
}
