/* eslint-disable no-console */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const CATEGORIES = [
  {
    slug: "pulsa",
    name: "Pulsa Reguler",
    type: "PRABAYAR" as const,
    icon: "Smartphone",
    accent: "blue",
    sortOrder: 1,
    description: "Pulsa semua operator, proses otomatis.",
  },
  {
    slug: "paket-data",
    name: "Paket Data",
    type: "PRABAYAR" as const,
    icon: "Wifi",
    accent: "sky",
    sortOrder: 2,
    description: "Kuota internet harian, mingguan, bulanan.",
  },
  {
    slug: "masa-aktif",
    name: "Masa Aktif",
    type: "PRABAYAR" as const,
    icon: "Clock",
    accent: "indigo",
    sortOrder: 3,
    description: "Perpanjang masa aktif nomor.",
  },
  {
    slug: "pln",
    name: "Token Listrik PLN",
    type: "PRABAYAR" as const,
    icon: "Zap",
    accent: "amber",
    sortOrder: 4,
    description: "Token listrik prabayar 20 digit.",
  },
  {
    slug: "ewallet",
    name: "Top-Up E-Wallet",
    type: "PRABAYAR" as const,
    icon: "Wallet",
    accent: "violet",
    sortOrder: 5,
    description: "DANA, GoPay, OVO, ShopeePay, LinkAja.",
  },
  {
    slug: "streaming",
    name: "Streaming & Hiburan",
    type: "PRABAYAR" as const,
    icon: "PlayCircle",
    accent: "rose",
    sortOrder: 6,
    description: "Netflix, Spotify, Vidio, dan voucher hiburan lain.",
  },
  {
    slug: "apps",
    name: "Aplikasi Premium",
    type: "PRABAYAR" as const,
    icon: "Sparkles",
    accent: "fuchsia",
    sortOrder: 7,
    description: "ChatGPT, Gemini, Canva, CapCut, dan aplikasi premium lain.",
  },
  {
    slug: "game",
    name: "Voucher Game",
    type: "PRABAYAR" as const,
    icon: "Gamepad2",
    accent: "pink",
    sortOrder: 8,
    description: "Diamond dan voucher game.",
  },
  {
    slug: "pascabayar",
    name: "Pascabayar",
    type: "PASCABAYAR" as const,
    icon: "ReceiptText",
    accent: "emerald",
    sortOrder: 9,
    description: "PLN, PDAM, BPJS, internet, dan TV kabel.",
  },
];

function normalizePhone(value: string) {
  let phone = value.replace(/[\s\-().]/g, "");
  if (phone.startsWith("+62")) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith("62")) phone = `0${phone.slice(2)}`;
  else if (phone.startsWith("8")) phone = `0${phone}`;
  return phone.replace(/\D/g, "");
}

async function main() {
  console.log("🌱 Menyiapkan database produksi Wargipay…");

  // ── Kategori ─────────────────────────────────────────────────────────────
  for (const category of CATEGORIES) {
    await prisma.productCategory.upsert({
      where: { slug: category.slug },
      create: {
        slug: category.slug,
        name: category.name,
        type: category.type,
        icon: category.icon,
        accent: category.accent,
        sortOrder: category.sortOrder,
        description: category.description,
        isActive: true,
      },
      update: {
        name: category.name,
        type: category.type,
        icon: category.icon,
        accent: category.accent,
        sortOrder: category.sortOrder,
      },
    });
  }
  console.log(`✅ ${CATEGORIES.length} kategori siap.`);

  // ── Pengaturan awal (tidak menimpa perubahan admin) ──────────────────────
  const settingsExist = await prisma.appSetting.findUnique({ where: { key: "app_settings" } });
  if (!settingsExist) {
    await prisma.appSetting.create({
      data: {
        key: "app_settings",
        value: {
          brandTagline: "Bayar & Isi Ulang, Semudah Itu.",
          whatsappGatewayUrl: process.env.WHATSAPP_GATEWAY_URL ?? "",
          whatsappSender: process.env.WHATSAPP_GATEWAY_SENDER ?? "",
          bankBca: process.env.MANUAL_BANK_BCA ?? "",
          bankBcaName: process.env.MANUAL_BANK_BCA_NAME ?? "",
          bankBri: process.env.MANUAL_BANK_BRI ?? "",
          bankBriName: process.env.MANUAL_BANK_BRI_NAME ?? "",
          defaultMarkupMember: 5,
          defaultMarkupAgen: 3,
          defaultMarkupVip: 1.5,
          maintenanceMode: false,
        },
      },
    });
    console.log("✅ Pengaturan awal dibuat.");
  } else {
    console.log("ℹ️  Pengaturan sudah ada, tidak ditimpa.");
  }

  // ── Akun admin pertama ───────────────────────────────────────────────────
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
  const adminPhoneRaw = process.env.ADMIN_PHONE?.trim() || "";
  const adminPhone = adminPhoneRaw ? normalizePhone(adminPhoneRaw) : "";
  const existingAdmin = await prisma.user.findFirst({
    where: {
      OR: [
        ...(adminEmail ? [{ email: adminEmail }] : []),
        ...(adminPhone ? [{ phone: adminPhone }] : []),
        { role: "SUPERADMIN" },
        { role: "ADMIN" },
      ],
    },
    orderBy: { createdAt: "asc" },
  });

  if (existingAdmin) {
    console.log(`ℹ️  Admin sudah ada: ${existingAdmin.email ?? existingAdmin.phone} (${existingAdmin.role}).`);
    console.log("   Password tidak diubah oleh seed. Gunakan reset password dari panel admin bila perlu.");
  } else {
    const name = process.env.ADMIN_NAME?.trim() || "Administrator Wargipay";
    const password = process.env.ADMIN_PASSWORD ?? "";
    const pin = process.env.ADMIN_PIN ?? "";

    if (!adminPhone || !password || !pin) {
      throw new Error(
        [
          "Belum ada akun admin di database.",
          "Set environment berikut sebelum menjalankan seed:",
          "  ADMIN_NAME=...",
          "  ADMIN_EMAIL=...",
          "  ADMIN_PHONE=08xxxxxxxxxx",
          "  ADMIN_PASSWORD=password-kuat-minimal-10-karakter",
          "  ADMIN_PIN=6digit",
        ].join("\n")
      );
    }
    if (password.length < 10) {
      throw new Error("ADMIN_PASSWORD minimal 10 karakter.");
    }
    if (!/^\d{6}$/.test(pin)) {
      throw new Error("ADMIN_PIN harus 6 digit angka.");
    }
    if (!/^08[1-9][0-9]{7,10}$/.test(adminPhone)) {
      throw new Error("ADMIN_PHONE tidak valid. Gunakan format 08xxxxxxxxxx.");
    }

    const [passwordHash, pinHash] = await Promise.all([
      bcrypt.hash(password, 12),
      bcrypt.hash(pin, 10),
    ]);

    const admin = await prisma.user.create({
      data: {
        name,
        email: adminEmail,
        phone: adminPhone,
        passwordHash,
        pinHash,
        role: "SUPERADMIN",
        status: "ACTIVE",
        wallet: { create: { balance: 0 } },
      },
    });
    console.log(`✅ Super Admin dibuat: ${admin.email ?? admin.phone}`);
  }

  const [users, products, categories] = await Promise.all([
    prisma.user.count(),
    prisma.product.count(),
    prisma.productCategory.count(),
  ]);
  console.log("");
  console.log("✅ Database produksi siap.");
  console.log(`   User: ${users} · Kategori: ${categories} · Produk: ${products}`);
  if (products === 0) {
    console.log("");
    console.log("Langkah selanjutnya:");
    console.log("  1. Isi DIGIFLAZZ_USERNAME & DIGIFLAZZ_API_KEY di .env server.");
    console.log("  2. Login sebagai admin → Produk & Markup → Sinkron H2H.");
    console.log("  3. Atur rekening manual & kredensial Tripay/WhatsApp di .env / Pengaturan.");
  }
}

main()
  .catch((error) => {
    console.error("");
    console.error("❌ Seed gagal:");
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
