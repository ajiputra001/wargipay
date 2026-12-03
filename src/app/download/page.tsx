import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  Download,
  ShieldCheck,
  Smartphone,
  Zap,
} from "lucide-react";
import { APP_VERSION } from "@/lib/app-version";

export const metadata: Metadata = { title: "Unduh Aplikasi" };

function currentVersion() {
  try {
    const file = path.join(process.cwd(), "public", "app-version.json");
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<typeof APP_VERSION>;
    if (typeof parsed.version === "string" && typeof parsed.versionCode === "number") {
      return { ...APP_VERSION, ...parsed } as typeof APP_VERSION;
    }
  } catch {
    // fallback ke konstanta build
  }
  return APP_VERSION;
}

const highlights = [
  { icon: Zap, title: "Proses instan", description: "Pulsa, data, token PLN, e-wallet, dan tagihan otomatis 24/7." },
  { icon: ShieldCheck, title: "Transaksi aman", description: "Konfirmasi PIN 6 digit dan pencatatan mutasi transparan." },
  { icon: BadgeCheck, title: "Harga bertingkat", description: "Level Member, Agen, dan VIP mendapatkan harga terbaik." },
];

const steps = [
  "Unduh APK Wargipay dari perangkat Android Anda.",
  "Buka file APK lalu izinkan instalasi dari sumber tidak dikenal bila diminta.",
  "Masuk dengan nomor WhatsApp/email dan password yang sama.",
];

export default function DownloadPage() {
  const version = currentVersion();
  const sizeLabel = version.size > 0 ? `${(version.size / 1_000_000).toFixed(1)} MB` : "±59 MB";

  return (
    <main className="min-h-screen bg-slate-50">
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-800 via-blue-700 to-sky-500 pb-24 pt-10 text-white">
        <div className="pointer-events-none absolute -right-32 top-0 h-96 w-96 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="relative mx-auto max-w-3xl px-5 text-center">
          <Image src="/logo-wargipay-dark.png" alt="Wargipay" width={180} height={44} className="mx-auto h-11 w-auto object-contain" priority />
          <h1 className="mt-6 text-[34px] font-extrabold leading-tight tracking-tight sm:text-[40px]">
            Wargipay Native {version.version}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[13.5px] leading-relaxed text-blue-100">
            Aplikasi Android native Flutter — lebih cepat, ringan, dan aman. Satu akun untuk
            pulsa, paket data, token PLN, e-wallet, voucher game, dan tagihan.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="/api/app/download"
              className="flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-8 py-4 text-[14px] font-extrabold text-blue-700 shadow-xl transition hover:bg-blue-50 sm:w-auto"
            >
              <Download className="h-4.5 w-4.5" />
              Unduh APK ({sizeLabel})
            </a>
            <Link
              href="/"
              className="flex h-13 w-full items-center justify-center rounded-2xl border border-white/25 bg-white/10 px-6 py-4 text-[12.5px] font-semibold text-white transition hover:bg-white/20 sm:w-auto"
            >
              Beranda
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10.5px] text-blue-100/90">
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-300" /> Versi {version.version} (build {version.versionCode})</span>
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-300" /> Native Flutter</span>
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-300" /> Gratis tanpa langganan</span>
          </div>
        </div>
      </section>

      <section className="relative mx-auto -mt-14 max-w-3xl px-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-3 text-[12.5px] font-bold text-slate-900">{item.title}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{item.description}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
            <Smartphone className="h-4 w-4 text-blue-600" /> Cara instal
          </p>
          <ol className="mt-4 space-y-3">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3 text-[12px] leading-relaxed text-slate-600">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-extrabold text-white">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="mt-5 rounded-xl bg-slate-50 p-3.5 text-[10.5px] leading-relaxed text-slate-500">
            <strong className="text-slate-700">Catatan:</strong> jika versi lama terpasang dengan
            kunci berbeda, hapus instalasi lama sekali agar APK {version.version} bisa dipasang.
            Data akun, saldo, dan transaksi tersimpan di server — aman.
          </p>
        </div>

        <div className="mt-6 mb-12 rounded-2xl border border-blue-100 bg-blue-50 p-5 text-center">
          <p className="text-[12px] font-semibold text-blue-900">Ada kendala instalasi?</p>
          <p className="mt-1 text-[11px] text-blue-700">
            Hubungi admin Wargipay melalui halaman bantuan di aplikasi atau panel web.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-4 py-2 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100"
          >
            Masuk Panel Admin (web)
          </Link>
        </div>
      </section>
    </main>
  );
}
