import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID");

export function formatIDR(value: number | string | null | undefined) {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  return idrFormatter.format(Number.isFinite(n) ? n : 0);
}

export function formatNumber(value: number | string | null | undefined) {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  return numberFormatter.format(Number.isFinite(n) ? n : 0);
}

export function formatCompact(value: number) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} M`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} jt`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)} rb`;
  return String(value);
}

export function formatDate(
  date: Date | string | null | undefined,
  options: { withTime?: boolean; short?: boolean } = {}
) {
  if (!date) return "-";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "-";
  const { withTime = true, short = false } = options;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: short ? "short" : "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export function formatTime(date: Date | string | null | undefined) {
  if (!date) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(date));
}

export function timeAgo(date: Date | string | null | undefined) {
  if (!date) return "-";
  const then = new Date(date).getTime();
  if (Number.isNaN(then)) return "-";
  const diff = Date.now() - then;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return formatDate(date, { short: true, withTime: false });
}

/** Normalize Indonesian phone numbers: +62 / 62 / 0 / 8 → 08xxxxxxxxxx */
export function normalizePhone(input: string) {
  let value = input.replace(/[\s\-().]/g, "");
  if (value.startsWith("+62")) value = `0${value.slice(3)}`;
  else if (value.startsWith("62")) value = `0${value.slice(2)}`;
  else if (value.startsWith("8")) value = `0${value}`;
  return value.replace(/\D/g, "");
}

export function isValidPhone(input: string) {
  const phone = normalizePhone(input);
  return /^08[1-9][0-9]{7,10}$/.test(phone);
}

export function maskPhone(phone: string | null | undefined) {
  if (!phone) return "-";
  if (phone.length < 8) return phone;
  return `${phone.slice(0, 4)}${"•".repeat(Math.max(3, phone.length - 7))}${phone.slice(-3)}`;
}

export function maskEmail(email: string | null | undefined) {
  if (!email) return "-";
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}${"•".repeat(Math.max(2, name.length - 2))}@${domain}`;
}

export function initials(name: string | null | undefined) {
  if (!name) return "WG";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRefId(prefix: "TRX" | "DEP") {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  let random = "";
  for (let i = 0; i < 7; i++) {
    random += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
  }
  return `WGP-${prefix}-${y}${m}${d}-${random}`;
}

export function generateUniqueCode() {
  return Math.floor(100 + Math.random() * 900);
}

export function generateTempPin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function generateTempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${out}!`;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function copyToClipboard(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    return navigator.clipboard.writeText(text);
  }
  return Promise.resolve();
}

/**
 * Bersihkan deskripsi produk dari HTML/entity sisa provider.
 * Data di database sudah dibersihkan saat sinkronisasi; fungsi ini pengaman
 * untuk data lama / provider lain.
 */
export function plainText(
  value: string | null | undefined,
  { inline = false, maxLength = 1200 }: { inline?: boolean; maxLength?: number } = {}
) {
  if (!value) return "";
  let text = String(value)
    .replace(/\r\n?/g, "\n")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|li|ul|ol|tr|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/gi, "'")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();

  if (inline) text = text.replace(/\s*\n\s*/g, " ").trim();
  if (text.length > maxLength) text = `${text.slice(0, maxLength).trimEnd()}…`;
  return text;
}
