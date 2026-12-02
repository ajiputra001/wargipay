import Link from "next/link";
import { CheckCircle2, ShieldCheck, Sparkles, Wallet, Zap } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const benefits = [
  "Pulsa & paket data semua operator, proses instan.",
  "Token PLN 20 digit & tagihan pascabayar.",
  "Top-up e-wallet dan voucher game favorit.",
  "Deposit aman, auto-refund, dan struk agen.",
];

export function AuthShell({
  children,
  eyebrow,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  eyebrow?: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="min-h-screen bg-mesh-light lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="brand-gradient relative hidden min-h-screen overflow-hidden p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -right-24 -top-32 h-[420px] w-[420px] rounded-full border border-white/10 bg-white/5" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-[420px] w-[420px] rounded-full bg-sky-300/10 blur-3xl" />
        <div className="pointer-events-none absolute right-16 top-1/3 h-3 w-3 rounded-full bg-sky-200/80" />
        <div className="pointer-events-none absolute right-1/3 top-16 h-1.5 w-1.5 rounded-full bg-white/60" />

        <div className="relative">
          <BrandLogo href="/" variant="light" />
          <div className="mt-20 max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-50">
              <Sparkles className="h-3 w-3 text-sky-200" />
              PPOB All-in-One
            </span>
            <h1 className="mt-5 text-[38px] font-extrabold leading-[1.1] tracking-tight xl:text-[44px]">
              Satu aplikasi untuk semua kebutuhan digital warga.
            </h1>
            <p className="mt-4 max-w-md text-[13px] leading-relaxed text-blue-100/90">
              Bayar listrik, isi pulsa, top-up e-wallet, dan beli voucher game dengan harga terbaik.
              Cepat, aman, dan transparan.
            </p>
            <ul className="mt-7 space-y-3">
              {benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-[12px] text-blue-50/95">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative mt-12">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[10px] font-semibold text-blue-50">
                <Wallet className="h-3.5 w-3.5" /> Wargipay Wallet
              </span>
              <span className="flex items-center gap-1 text-[9px] text-emerald-200">
                <ShieldCheck className="h-3 w-3" /> Terenkripsi
              </span>
            </div>
            <p className="mt-3 text-[26px] font-extrabold tracking-tight">Rp ••••••</p>
            <div className="mt-3 flex items-center gap-2 text-[9px] text-blue-100/80">
              <span className="rounded-lg bg-white/15 px-2 py-1">Isi Saldo</span>
              <span className="rounded-lg bg-white/15 px-2 py-1">Token PLN</span>
              <span className="rounded-lg bg-white/15 px-2 py-1">Voucher Game</span>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-[10px] text-blue-100/70">
            <Zap className="h-3 w-3 text-amber-300" />
            Aman, transparan, dan siap digunakan untuk transaksi harian.
          </div>
        </div>

        <div className="relative mt-10 flex items-center justify-between border-t border-white/15 pt-5 text-[10px] text-blue-100/60">
          <span>© {new Date().getFullYear()} Wargipay</span>
          <span className="flex items-center gap-3">
            <Link href="/" className="hover:text-white">Beranda</Link>
            <span>Privasi</span>
            <span>Ketentuan</span>
          </span>
        </div>
      </aside>

      <main className="apk-gradient relative flex min-h-screen flex-col overflow-hidden lg:bg-white lg:bg-none">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl lg:hidden" />
        <div className="pointer-events-none absolute -left-16 bottom-16 h-52 w-52 rounded-full bg-cyan-300/10 blur-2xl lg:hidden" />
        <header className="relative flex items-center justify-between p-5 lg:hidden">
          <BrandLogo href="/" variant="light" />
          <Link href="/" className="text-[11px] font-semibold text-white/80">
            Beranda
          </Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-4 pb-10 pt-2 lg:px-10">
          <div className="w-full max-w-[420px] animate-slide-up">
            <div className="mb-6">
              {eyebrow ? (
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/75 lg:text-blue-600">
                  {eyebrow}
                </p>
              ) : null}
              <h2 className="mt-1 text-[26px] font-extrabold tracking-tight text-white lg:text-slate-900">{title}</h2>
              <p className="mt-1.5 text-[12px] leading-relaxed text-white/80 lg:text-slate-500">{subtitle}</p>
            </div>
            {children}
            <div className="mt-8 flex items-center justify-center gap-1.5 text-[9.5px] text-white/70 lg:text-slate-400">
              <ShieldCheck className="h-3 w-3" />
              Dilindungi enkripsi & verifikasi PIN 6 digit
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
