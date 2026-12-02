import { z } from "zod";
import {
  AccountStatus,
  DepositMethod,
  MarkupType,
  ProductProvider,
  ProductType,
  UserRole,
} from "@prisma/client";
import { isValidPhone, normalizePhone } from "@/lib/utils";

const phoneSchema = z
  .string()
  .min(8, "Nomor WhatsApp wajib diisi.")
  .transform((value) => normalizePhone(value))
  .refine((value) => isValidPhone(value), "Format nomor WhatsApp tidak valid (contoh: 081234567890).");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80, "Nama maksimal 80 karakter."),
    phone: phoneSchema,
    email: z
      .string()
      .trim()
      .email("Format email tidak valid.")
      .optional()
      .or(z.literal(""))
      .transform((value) => (value ? value.toLowerCase() : undefined)),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter.")
      .max(72, "Password maksimal 72 karakter."),
    pin: z.string().regex(/^\d{6}$/, "PIN harus 6 digit angka."),
    confirmPin: z.string().regex(/^\d{6}$/, "Konfirmasi PIN harus 6 digit angka."),
    terms: z.literal(true, { error: "Anda harus menyetujui syarat & ketentuan." }),
  })
  .refine((data) => data.pin === data.confirmPin, {
    message: "Konfirmasi PIN tidak sama.",
    path: ["confirmPin"],
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(4, "Nomor WhatsApp atau email wajib diisi."),
  password: z.string().min(1, "Password wajib diisi."),
});

export const pinSchema = z.string().regex(/^\d{6}$/, "PIN harus 6 digit angka.");

export const purchaseSchema = z.object({
  productId: z.string().min(1, "Produk wajib dipilih."),
  customerNo: z.string().trim().min(3, "Nomor tujuan / ID pelanggan wajib diisi.").max(40),
  zoneId: z.string().trim().max(20).optional().or(z.literal("")),
  pin: pinSchema,
  idempotencyKey: z.string().uuid("Idempotency key tidak valid."),
  inquiryToken: z.string().optional(),
});

export const inquirySchema = z.object({
  customerNo: z.string().trim().min(3, "ID pelanggan / nomor meter wajib diisi.").max(40),
  productId: z.string().optional(),
  productSlug: z.string().optional(),
});

export const depositSchema = z.object({
  amount: z
    .number({ error: "Nominal deposit tidak valid." })
    .int("Nominal harus bilangan bulat.")
    .min(10_000, "Minimal deposit Rp10.000.")
    .max(10_000_000, "Maksimal deposit Rp10.000.000."),
  method: z.nativeEnum(DepositMethod),
});

export const receiptPriceSchema = z.object({
  receiptPrice: z
    .number({ error: "Harga jual tidak valid." })
    .int("Harga jual harus bilangan bulat.")
    .min(0, "Harga jual tidak boleh negatif.")
    .max(100_000_000, "Harga jual terlalu besar."),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value.toLowerCase() : undefined)),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi."),
    newPassword: z.string().min(8, "Password baru minimal 8 karakter.").max(72),
    confirmPassword: z.string().min(8, "Konfirmasi password wajib diisi."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password tidak sama.",
    path: ["confirmPassword"],
  });

export const changePinSchema = z
  .object({
    password: z.string().min(1, "Password wajib diisi untuk keamanan."),
    currentPin: z.string().regex(/^\d{6}$/, "PIN lama harus 6 digit.").optional().or(z.literal("")),
    newPin: z.string().regex(/^\d{6}$/, "PIN baru harus 6 digit angka."),
    confirmPin: z.string().regex(/^\d{6}$/, "Konfirmasi PIN harus 6 digit."),
  })
  .refine((data) => data.newPin === data.confirmPin, {
    message: "Konfirmasi PIN tidak sama.",
    path: ["confirmPin"],
  });

export const adminUserUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: phoneSchema.optional(),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value.toLowerCase() : undefined)),
  role: z.nativeEnum(UserRole).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const adminBalanceSchema = z.object({
  amount: z
    .number({ error: "Nominal tidak valid." })
    .int("Nominal harus bilangan bulat.")
    .min(-100_000_000, "Nominal terlalu kecil.")
    .max(100_000_000, "Nominal terlalu besar.")
    .refine((value) => value !== 0, "Nominal tidak boleh 0."),
  reason: z.string().trim().min(5, "Alasan wajib diisi minimal 5 karakter.").max(300),
});

export const adminStatusSchema = z.object({
  status: z.nativeEnum(AccountStatus),
  reason: z.string().trim().min(5, "Alasan wajib diisi minimal 5 karakter.").max(300),
});

export const adminResetSchema = z.object({
  reason: z.string().trim().min(5, "Alasan wajib diisi minimal 5 karakter.").max(300),
});

export const adminProductSchema = z.object({
  categoryId: z.string().min(1, "Kategori wajib dipilih."),
  name: z.string().trim().min(2, "Nama produk wajib diisi.").max(120),
  sku: z.string().trim().min(2, "SKU wajib diisi.").max(80),
  providerSku: z.string().trim().max(80).optional().or(z.literal("")),
  provider: z.nativeEnum(ProductProvider).default("DIGIFLAZZ"),
  type: z.nativeEnum(ProductType),
  operator: z.string().min(1),
  costPrice: z.number().int().min(0, "Harga modal tidak boleh negatif."),
  adminFee: z.number().int().min(0).default(0),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  validity: z.string().trim().max(60).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
  inStock: z.boolean().default(true),
  requiresZone: z.boolean().default(false),
  requiresInquiry: z.boolean().default(false),
  markups: z
    .array(
      z.object({
        role: z.nativeEnum(UserRole),
        type: z.nativeEnum(MarkupType),
        value: z.number().min(0).max(100_000_000),
      })
    )
    .optional(),
});

export const adminProductUpdateSchema = adminProductSchema.partial();

export const adminMarkupSchema = z.object({
  markups: z.array(
    z.object({
      role: z.nativeEnum(UserRole),
      type: z.nativeEnum(MarkupType),
      value: z.number().min(0).max(100_000_000),
    })
  ),
});

export const adminDepositActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(300).optional(),
});

export const adminTransactionActionSchema = z.object({
  action: z.enum(["RETRY", "REFUND"]),
  reason: z.string().trim().min(5, "Alasan wajib diisi minimal 5 karakter.").max(300),
});

export const settingsSchema = z.object({
  brandTagline: z.string().trim().max(120).optional(),
  whatsappGatewayUrl: z.string().trim().max(300).optional().or(z.literal("")),
  whatsappSender: z.string().trim().max(30).optional().or(z.literal("")),
  bankBca: z.string().trim().max(40).optional().or(z.literal("")),
  bankBcaName: z.string().trim().max(120).optional().or(z.literal("")),
  bankBri: z.string().trim().max(40).optional().or(z.literal("")),
  bankBriName: z.string().trim().max(120).optional().or(z.literal("")),
  defaultMarkupMember: z.number().min(0).max(100).optional(),
  defaultMarkupAgen: z.number().min(0).max(100).optional(),
  defaultMarkupVip: z.number().min(0).max(100).optional(),
  maintenanceMode: z.boolean().optional(),
});

// ── Banner & Broadcast (konten aplikasi mobile) ────────────────────────────

const optionalUrl = z.string().trim().max(400).optional().or(z.literal(""));

export const bannerSchema = z.object({
  title: z.string().trim().min(2, "Judul banner minimal 2 karakter.").max(80),
  subtitle: z.string().trim().max(160).optional().or(z.literal("")),
  badge: z.string().trim().max(24).optional().or(z.literal("")),
  imageUrl: optionalUrl,
  linkUrl: optionalUrl,
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().trim().max(40).optional().or(z.literal("")),
  endsAt: z.string().trim().max(40).optional().or(z.literal("")),
});

export const bannerUpdateSchema = bannerSchema.partial();

export const broadcastSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(90),
  body: z.string().trim().min(3, "Isi pesan minimal 3 karakter.").max(600),
  imageUrl: optionalUrl,
  linkUrl: optionalUrl,
  audience: z.enum(["ALL", "MEMBER", "AGEN", "VIP"]).optional(),
  publish: z.boolean().optional(),
});
