import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock3,
  Download,
  Gamepad2,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { getSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

const services = [
  { name: "Pulsa", icon: Smartphone, color: "bg-blue-50 text-blue-600" },
  { name: "Paket Data", icon: Wifi, color: "bg-sky-50 text-sky-600" },
  { name: "Token PLN", icon: Zap, color: "bg-amber-50 text-amber-600" },
  { name: "E-Wallet", icon: Wallet, color: "bg-violet-50 text-violet-600" },
  { name: "Voucher Game", icon: Gamepad2, color: "bg-pink-50 text-pink-600" },
  { name: "Tagihan", icon: ReceiptText, color: "bg-emerald-50 text-emerald-600" },
  { name: "Masa Aktif", icon: Clock3, color: "bg-indigo-50 text-indigo-600" },
];

const features = [
  {
    icon: Zap,
    title: "Proses instan 24/7",
    description: "Terhubung ke H2H VIP Reseller & Digiflazz serta payment gateway Tripay. Token dan pulsa dikirim otomatis.",
  },
  {
    icon: ShieldCheck,
    title: "Keamanan berlapis",
    description: "PIN 6 digit ter-hash, rate-limit percobaan, dan audit trail untuk setiap aksi admin.",
  },
  {
    icon: BadgeCheck,
    title: "Harga bertingkat",
    description: "Member, Agen, dan VIP mendapatkan harga berbeda. Semakin tinggi level, semakin hemat.",
  },
  {
    icon: ReceiptText,
    title: "Struk agen custom",
    description: "Ubah harga jual ke pembeli, unduh PNG resolusi tinggi, atau cetak ke thermal 58mm.",
  },
];

const steps = [
  { number: "01", title: "Daftar & buat PIN", description: "Cukup nomor WhatsApp dan password. PIN 6 digit mengamankan transaksi." },
  { number: "02", title: "Deposit saldo", description: "QRIS, virtual account, atau transfer manual dengan kode unik." },
  { number: "03", title: "Transaksi & untung", description: "Beli produk, bagikan struk, dan pantau margin dari mana saja." },
];

export default async function LandingPage() {
  const session = await getSession();
  const isAdmin = session?.role === "ADMIN" || session?.role === "SUPERADMIN";
  const dashboardHref = isAdmin ? "/admin" : "/dashboard";

  return (
    <div className="min-h-screen overflow-hidden bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo href="/" />
          <nav className="hidden items-center gap-7 text-[12px] font-semibold text-slate-600 md:flex">
            <a href="#layanan" className="transition hover:text-blue-600">Layanan</a>
            <a href="#fitur" className="transition hover:text-blue-600">Fitur</a>
            <a href="#cara-kerja" className="transition hover:text-blue-600">Cara Kerja</a>
            <a href="#agen" className="transition hover:text-blue-600">Jadi Agen</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/download"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-[11.5px] font-bold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Unduh APK</span>
              <span className="sm:hidden">APK</span>
            </Link>
            {session ? (
              <Link
                href={dashboardHref}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-[11.5px] font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                Buka Dashboard <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-[11.5px] font-bold text-slate-700 transition hover:border-blue-200 hover:text-blue-700 sm:flex"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-[11.5px] font-bold text-white shadow-sm transition hover:bg-blue-700"
                >
                  Daftar Gratis <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-mesh-light" />
          <div className="pointer-events-none absolute -right-32 top-10 h-96 w-96 rounded-full bg-blue-200/30 blur-3xl" />
          <div className="pointer-events-none absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-sky-200/30 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-20">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700 shadow-sm">
                <Sparkles className="h-3 w-3" />
                PPOB & dompet digital warga
              </span>
              <h1 className="mt-5 max-w-xl text-[40px] font-extrabold leading-[1.06] tracking-tight text-slate-900 sm:text-[52px]">
                Bayar & isi ulang,{" "}
                <span className="bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500 bg-clip-text text-transparent">
                  semudah itu.
                </span>
              </h1>
              <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-slate-600">
                Pulsa, paket data, token listrik PLN, top-up e-wallet, voucher game, hingga tagihan
                bulanan. Satu saldo untuk semua kebutuhan digital keluarga.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <Link
                  href={session ? dashboardHref : "/register"}
                  className="flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-600 px-5 text-[13px] font-bold text-white shadow-lift transition hover:from-blue-800 hover:to-blue-700"
                >
                  {session ? "Buka Wargipay" : "Mulai Gratis Sekarang"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/download"
                  className="flex h-12 items-center gap-2 rounded-xl border border-blue-200 bg-white px-5 text-[13px] font-bold text-blue-700 shadow-sm transition hover:border-blue-400 hover:bg-blue-50"
                >
                  <Download className="h-4 w-4" />
                  Unduh Aplikasi Android
                </Link>
                <a
                  href="#layanan"
                  className="flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-[13px] font-bold text-slate-700 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
                >
                  Lihat Layanan
                </a>
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-4 text-[10px] font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Tanpa biaya bulanan
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Proses otomatis 24/7
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Auto-refund
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[360px] lg:ml-auto lg:mr-0">
              <span className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.16em] text-slate-400 shadow-sm">
                Ilustrasi tampilan
              </span>
              <div className="absolute -inset-5 rounded-[40px] bg-gradient-to-br from-blue-600/15 to-sky-400/15 blur-2xl" />
              <div className="relative rounded-[36px] border-[7px] border-slate-900 bg-slate-50 p-3 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.45)]">
                <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-slate-900" />
                <div className="overflow-hidden rounded-[26px] bg-slate-50">
                  <div className="brand-gradient p-4 pb-7 text-white">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] font-extrabold">
                        <img src="/logo-mark-white.png" alt="" className="h-3.5 w-auto" />
                        Wargi<span className="text-orange-300">pay</span>
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-[8px] font-bold">WP</span>
                    </div>
                    <p className="mt-5 text-[9px] text-blue-100">Saldo Wargipay</p>
                    <p className="mt-0.5 text-[23px] font-extrabold tracking-tight">Rp ••••••</p>
                    <div className="mt-3 flex gap-1.5">
                      <span className="rounded-lg bg-white px-2.5 py-1 text-[8px] font-bold text-blue-700">+ Isi Saldo</span>
                      <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[8px] font-bold text-white">Riwayat</span>
                    </div>
                  </div>
                  <div className="-mt-4 rounded-t-[22px] bg-slate-50 p-3.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      {services.slice(0, 7).map((service) => {
                        const Icon = service.icon;
                        return (
                          <div key={service.name} className="flex flex-col items-center gap-1 rounded-xl bg-white px-1 py-2 shadow-sm">
                            <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", service.color)}>
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[6.5px] font-semibold text-slate-600">{service.name}</span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mb-1.5 mt-3 text-[8px] font-bold text-slate-800">Transaksi terakhir</p>
                    <div className="flex items-center gap-2 rounded-xl bg-white p-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Smartphone className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[7.5px] font-bold text-slate-700">Telkomsel 20.000</p>
                        <p className="text-[6.5px] text-slate-400">Nomor tujuan • • • · Berhasil</p>
                      </div>
                      <span className="text-[7.5px] font-extrabold text-slate-800">Rp21.525</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-white p-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                        <Zap className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[7.5px] font-bold text-slate-700">Token PLN 100.000</p>
                        <p className="text-[6.5px] text-slate-400">ID pelanggan • • • · Berhasil</p>
                      </div>
                      <span className="text-[7.5px] font-extrabold text-slate-800">Rp102.850</span>
                    </div>
                    <div className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-slate-900 py-1 text-[6px] font-bold text-white">
                      <LockKeyhole className="h-2 w-2" /> Transaksi aman dengan PIN
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute -right-4 top-24 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg">
                <p className="text-[8px] text-slate-400">Token PLN</p>
                <p className="mt-0.5 font-mono text-[9px] font-bold text-slate-900">2847 3910 5628 3947</p>
                <p className="text-[7px] font-bold text-emerald-600">✓ Terkirim instan</p>
              </div>
              <div className="absolute -left-5 bottom-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <BadgeCheck className="h-3 w-3" />
                </span>
                <div>
                  <p className="text-[7.5px] font-bold text-slate-800">Auto-refund aktif</p>
                  <p className="text-[6.5px] text-slate-400">Dana aman jika gagal</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative border-y border-slate-200/70 bg-white/70 backdrop-blur">
            <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-slate-200 px-4 sm:grid-cols-4 sm:px-6">
              {[
                ["6", "Operator seluler"],
                ["24/7", "Layanan otomatis"],
                ["Auto", "Refund gagal"],
                ["100%", "Saldo transparan"],
              ].map(([value, label]) => (
                <div key={label} className="px-3 py-5 text-center">
                  <p className="text-[20px] font-extrabold tracking-tight text-blue-700">{value}</p>
                  <p className="mt-0.5 text-[9px] font-medium text-slate-500">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="layanan" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-600">Layanan lengkap</p>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-tight text-slate-900">
              Semua kebutuhan digital, satu aplikasi.
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">
              Harga kompetitif, proses otomatis, dan struk digital untuk agen.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {services.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.name}
                  className="group flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-center shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-card"
                >
                  <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", service.color)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700">{service.name}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section id="fitur" className="relative overflow-hidden bg-slate-900 py-20 text-white">
          <div className="pointer-events-none absolute -right-32 top-0 h-96 w-96 rounded-full bg-blue-600/25 blur-3xl" />
          <div className="pointer-events-none absolute -left-32 bottom-0 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-start gap-12 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">Dibangun serius</p>
                <h2 className="mt-2 text-[32px] font-extrabold leading-tight tracking-tight">
                  Bukan sekadar aplikasi PPOB.
                </h2>
                <p className="mt-3 max-w-md text-[12.5px] leading-relaxed text-slate-400">
                  Wargipay dirancang dengan standar fintech: buku besar mutasi saldo, row-level locking,
                  webhook idempoten, dan admin audit trail.
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {["VIP Reseller H2H", "Digiflazz H2H", "Tripay", "WhatsApp Webhook", "Native Flutter", "Thermal 58mm"].map((tag) => (
                    <span key={tag} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[9.5px] font-semibold text-slate-300">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <p className="text-[11px] font-bold">Saldo tidak pernah minus</p>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">
                    Setiap pembelian dan penyesuaian saldo admin memakai transaksi database dengan
                    <span className="font-mono text-slate-300"> SELECT … FOR UPDATE</span>, sehingga aman dari race condition.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {features.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <div key={feature.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:bg-white/[0.07]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-sky-400 text-white">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <h3 className="mt-3 text-[13px] font-bold">{feature.title}</h3>
                      <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">{feature.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="cara-kerja" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-600">Cara kerja</p>
            <h2 className="mt-2 text-[30px] font-extrabold tracking-tight text-slate-900">
              Tiga langkah, langsung jalan.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.number} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                {index < steps.length - 1 ? (
                  <div className="absolute -right-2.5 top-1/2 hidden h-px w-5 bg-slate-300 md:block" />
                ) : null}
                <span className="text-[26px] font-extrabold tracking-tight text-blue-100">{step.number}</span>
                <h3 className="mt-2 text-[15px] font-extrabold text-slate-900">{step.title}</h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="agen" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="brand-gradient relative overflow-hidden rounded-3xl p-7 text-white shadow-lift sm:p-10">
            <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/15 bg-white/10" />
            <div className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-sky-300/15 blur-2xl" />
            <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.14em]">
                  <Sparkles className="h-3 w-3 text-sky-200" /> Program agen Wargipay
                </span>
                <h2 className="mt-3 max-w-xl text-[30px] font-extrabold leading-tight tracking-tight">
                  Jual pulsa & token, ambil untung sendiri.
                </h2>
                <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-blue-100">
                  Upgrade level Agen atau VIP untuk harga modal lebih murah. Edit harga jual di struk,
                  kirim ke pembeli via WhatsApp, cetak thermal 58mm.
                </p>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[10px] text-blue-50/90">
                  <span className="flex items-center gap-1"><Check className="h-3 w-3 text-sky-200" /> Harga khusus agen</span>
                  <span className="flex items-center gap-1"><Check className="h-3 w-3 text-sky-200" /> Struk custom</span>
                  <span className="flex items-center gap-1"><Check className="h-3 w-3 text-sky-200" /> Dashboard admin</span>
                </div>
              </div>
                <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                <Link
                  href={session ? dashboardHref : "/register"}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-white px-5 text-[12px] font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
                >
                  {session ? "Buka aplikasi" : "Daftar jadi agen"} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/download"
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-5 text-[11px] font-semibold text-white transition hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5" /> Unduh APK Android
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo href="/" />
            <span className="hidden text-[10px] text-slate-400 sm:inline">
              © {new Date().getFullYear()} Wargipay
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-[10px] font-medium text-slate-500">
            <Link href="/login" className="hover:text-blue-600">Masuk</Link>
            <Link href="/register" className="hover:text-blue-600">Daftar</Link>
            <Link href="/download" className="flex items-center gap-1 hover:text-blue-600">
              <Download className="h-3 w-3" /> Unduh APK
            </Link>
            <span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-emerald-500" /> Aman & terenkripsi</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
