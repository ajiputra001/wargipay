import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-mesh-light">
      <header className="flex items-center justify-between px-5 py-5">
        <BrandLogo href="/" />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-20">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Compass className="h-6 w-6" />
          </span>
          <p className="mt-5 text-[40px] font-extrabold leading-none tracking-tight text-slate-900">404</p>
          <h1 className="mt-2 text-[15px] font-bold text-slate-800">Halaman tidak ditemukan</h1>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia lagi.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-[11px] font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Beranda
          </Link>
        </div>
      </main>
    </div>
  );
}
