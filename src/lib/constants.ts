import type { DepositMethod, UserRole } from "@prisma/client";

export const APP_NAME = "Wargipay";
export const APP_TAGLINE = "Bayar & Isi Ulang, Semudah Itu.";
export const APP_DESCRIPTION =
  "Wargipay adalah aplikasi PPOB all-in-one untuk pulsa, paket data, token listrik, top-up e-wallet, voucher game, dan pembayaran tagihan.";

export const ROLE_LABELS: Record<UserRole, string> = {
  MEMBER: "Member",
  AGEN: "Agen",
  VIP: "VIP",
  ADMIN: "Admin",
  SUPERADMIN: "Super Admin",
};

export const PRICE_LEVELS: UserRole[] = ["MEMBER", "AGEN", "VIP"];

export const DEPOSIT_METHODS: {
  id: DepositMethod;
  group: "AUTO" | "MANUAL";
  label: string;
  short: string;
  provider: "TRIPAY" | "AUTOGOPAY" | "MANUAL";
  account?: string;
  accountName?: string;
  icon: string;
  note: string;
}[] = [
  {
    id: "QRIS",
    group: "AUTO",
    label: "QRIS (semua e-wallet & bank)",
    short: "QRIS",
    provider: "TRIPAY",
    icon: "qris",
    note: "Scan sekali, saldo masuk otomatis.",
  },
  {
    id: "VA_BCA",
    group: "AUTO",
    label: "Virtual Account BCA",
    short: "VA BCA",
    provider: "TRIPAY",
    icon: "bca",
    note: "Nomor VA dibuat otomatis & unik.",
  },
  {
    id: "VA_BRI",
    group: "AUTO",
    label: "Virtual Account BRI",
    short: "VA BRI",
    provider: "TRIPAY",
    icon: "bri",
    note: "Nomor VA dibuat otomatis & unik.",
  },
  {
    id: "VA_BNI",
    group: "AUTO",
    label: "Virtual Account BNI",
    short: "VA BNI",
    provider: "TRIPAY",
    icon: "bni",
    note: "Nomor VA dibuat otomatis & unik.",
  },
  {
    id: "VA_MANDIRI",
    group: "AUTO",
    label: "Virtual Account Mandiri",
    short: "VA Mandiri",
    provider: "TRIPAY",
    icon: "mandiri",
    note: "Nomor VA dibuat otomatis & unik.",
  },
  {
    id: "MANUAL_BCA",
    group: "MANUAL",
    label: "Transfer Manual BCA",
    short: "BCA",
    provider: "MANUAL",
    account: process.env.MANUAL_BANK_BCA,
    accountName: process.env.MANUAL_BANK_BCA_NAME,
    icon: "bca",
    note: "Kode unik 3 digit ditambahkan otomatis.",
  },
  {
    id: "MANUAL_BRI",
    group: "MANUAL",
    label: "Transfer Manual BRI",
    short: "BRI",
    provider: "MANUAL",
    account: process.env.MANUAL_BANK_BRI,
    accountName: process.env.MANUAL_BANK_BRI_NAME,
    icon: "bri",
    note: "Kode unik 3 digit ditambahkan otomatis.",
  },
];

export const DEPOSIT_METHOD_LABELS: Record<DepositMethod, string> = {
  QRIS: "QRIS",
  VA_BCA: "VA BCA",
  VA_BRI: "VA BRI",
  VA_BNI: "VA BNI",
  VA_MANDIRI: "VA Mandiri",
  MANUAL_BCA: "Transfer BCA",
  MANUAL_BRI: "Transfer BRI",
};

export const STATUS_LABELS: Record<string, string> = {
  AWAITING_PAYMENT: "Belum dibayar",
  PENDING: "Menunggu",
  SUCCESS: "Berhasil",
  FAILED: "Gagal",
  REFUNDED: "Dana Dikembalikan",
  EXPIRED: "Kedaluwarsa",
  ACTIVE: "Aktif",
  SUSPENDED: "Diblokir",
  UNVERIFIED: "Belum Verifikasi",
};

export const TRANSACTION_STATUS_STYLE: Record<string, string> = {
  AWAITING_PAYMENT: "bg-orange-50 text-orange-700 ring-orange-200",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  SUCCESS: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  REFUNDED: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const ACCOUNT_STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  SUSPENDED: "bg-rose-50 text-rose-700 ring-rose-200",
  UNVERIFIED: "bg-amber-50 text-amber-700 ring-amber-200",
};

export const DEPOSIT_STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  SUCCESS: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  EXPIRED: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const MEMBER_NAV = [
  { href: "/dashboard", label: "Beranda", icon: "home" },
  { href: "/riwayat", label: "Riwayat", icon: "history" },
  { href: "/deposit", label: "Deposit", icon: "wallet" },
  { href: "/akun", label: "Akun", icon: "user" },
] as const;

export const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: "layout-dashboard" },
  { href: "/admin/users", label: "Pengguna", icon: "users" },
  { href: "/admin/products", label: "Produk & Markup", icon: "package" },
  { href: "/admin/deposits", label: "Deposit", icon: "arrow-down-to-line" },
  { href: "/admin/transactions", label: "Transaksi", icon: "receipt-text" },
  { href: "/admin/banners", label: "Banner Promo", icon: "image" },
  { href: "/admin/broadcasts", label: "Broadcast", icon: "megaphone" },
  { href: "/admin/audit", label: "Audit Log", icon: "shield-check" },
  { href: "/admin/settings", label: "Pengaturan", icon: "settings" },
] as const;

export const DEPOSIT_PRESETS = [20000, 50000, 100000, 200000, 500000, 1000000];

export const MIN_DEPOSIT = 10_000;
export const MAX_DEPOSIT = 10_000_000;
export const MIN_TRANSFER = 10_000;

export const WHATSAPP_HELP = (process.env.NEXT_PUBLIC_CS_WHATSAPP ?? "").replace(/\D/g, "");
export const APP_VERSION = "1.0.0";

export function whatsappUrl(message?: string) {
  if (!WHATSAPP_HELP) return null;
  const base = `https://wa.me/${WHATSAPP_HELP}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const ADMIN_ROLES = new Set(["ADMIN", "SUPERADMIN"]);
