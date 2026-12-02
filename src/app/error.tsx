"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand-logo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Wargipay]", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-mesh-light">
      <header className="flex items-center justify-between px-5 py-5">
        <BrandLogo href="/" />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-20">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-[16px] font-extrabold text-slate-900">Terjadi kendala teknis</h1>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Halaman gagal dimuat. Coba muat ulang; jika masih berulang hubungi CS Wargipay.
          </p>
          <Button variant="brand" className="mt-5" onClick={reset}>
            <RefreshCw className="h-4 w-4" /> Muat Ulang
          </Button>
        </div>
      </main>
    </div>
  );
}
