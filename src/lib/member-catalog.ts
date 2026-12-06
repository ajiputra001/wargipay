import type { ProductCategoryDTO } from "@/types/api";

export type ServiceKind = "phone" | "pln" | "ewallet" | "game" | "voucher" | "generic";
type MemberCategory = Pick<ProductCategoryDTO, "slug" | "name" | "type" | "description" | "icon">;

const services: Record<string, { kind: ServiceKind; description: string; icon: string; tone: string }> = {
  pulsa: { kind: "phone", description: "Isi pulsa nomor prabayar", icon: "Smartphone", tone: "bg-blue-100 text-blue-800" },
  "paket-data": { kind: "phone", description: "Cari kuota sesuai operator", icon: "Wifi", tone: "bg-sky-100 text-sky-800" },
  "masa-aktif": { kind: "phone", description: "Perpanjang masa aktif kartu", icon: "Clock", tone: "bg-indigo-100 text-indigo-800" },
  pln: { kind: "pln", description: "Beli token listrik prabayar", icon: "Zap", tone: "bg-amber-100 text-amber-800" },
  ewallet: { kind: "ewallet", description: "Isi saldo dompet digital", icon: "Wallet", tone: "bg-violet-100 text-violet-800" },
  game: { kind: "game", description: "Top up dan voucher game", icon: "Gamepad2", tone: "bg-pink-100 text-pink-800" },
  streaming: { kind: "voucher", description: "Voucher streaming dan hiburan", icon: "PlayCircle", tone: "bg-rose-100 text-rose-800" },
  apps: { kind: "voucher", description: "Paket dan langganan aplikasi", icon: "Sparkles", tone: "bg-fuchsia-100 text-fuchsia-800" },
  esim: { kind: "generic", description: "eSIM roaming luar negeri", icon: "Signal", tone: "bg-teal-100 text-teal-800" },
  gas: { kind: "generic", description: "Token gas Pertagas", icon: "Flame", tone: "bg-orange-100 text-orange-800" },
  pascabayar: { kind: "generic", description: "Cek dan bayar tagihan bulanan", icon: "ReceiptText", tone: "bg-emerald-100 text-emerald-800" },
};

export function getMemberService(category: MemberCategory) {
  const service = Object.hasOwn(services, category.slug) ? services[category.slug] : null;
  return {
    kind: service?.kind ?? "generic",
    icon: category.icon ?? service?.icon ?? "ReceiptText",
    tone: service?.tone ?? "bg-slate-100 text-slate-700",
    description: category.description?.trim() || service?.description || "Pilih produk yang tersedia",
  };
}

export function getMemberServiceHref(category: Pick<MemberCategory, "type" | "slug">) {
  if (category.type === "PASCABAYAR") {
    return category.slug === "pascabayar" ? "/pascabayar" : `/pascabayar?category=${encodeURIComponent(category.slug)}`;
  }
  return `/layanan/${encodeURIComponent(category.slug)}`;
}
