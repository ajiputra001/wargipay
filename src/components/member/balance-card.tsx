"use client";

import Link from "next/link";
import { BookOpen, Eye, EyeOff, History, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { useUIStore } from "@/store/ui-store";
import { formatIDR } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export function BalanceCard({
  balance,
  loading,
  name,
}: {
  balance: number;
  loading?: boolean;
  name?: string;
}) {
  const balanceHidden = useUIStore((state) => state.balanceHidden);
  const toggleBalance = useUIStore((state) => state.toggleBalance);

  return (
    <div className="brand-gradient relative overflow-hidden rounded-[24px] p-5 text-white shadow-[0_24px_60px_-24px_rgba(29,78,216,0.8)]">
      <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full border border-white/15 bg-white/10 blur-[1px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-10 h-44 w-44 rounded-full bg-sky-300/15 blur-2xl" />
      <div className="pointer-events-none absolute right-10 top-10 h-2 w-2 rounded-full bg-sky-200" />
      <div className="pointer-events-none absolute right-20 top-20 h-1 w-1 rounded-full bg-white/60" />

      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/15">
            <ShieldCheck className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-semibold tracking-wide text-blue-50">
            Saldo Wargipay
          </span>
        </div>
        <button
          type="button"
          onClick={toggleBalance}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-blue-50 transition hover:bg-white/20"
          aria-label={balanceHidden ? "Tampilkan saldo" : "Sembunyikan saldo"}
        >
          {balanceHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="relative mt-3">
        {loading ? (
          <Skeleton className="h-9 w-44 bg-white/20" />
        ) : (
          <p className="tabular text-[31px] font-extrabold leading-none tracking-tight">
            {balanceHidden ? "Rp••••••" : formatIDR(balance)}
          </p>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-blue-100/90">
          <Sparkles className="h-3 w-3 text-sky-200" />
          {name ? `Hai ${name.split(" ")[0]}, saldo siap dipakai.` : "Saldo siap dipakai kapan saja."}
        </p>
      </div>

      <div className="relative mt-5 flex items-center gap-2.5">
        <Link
          href="/deposit"
          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white text-[12px] font-bold text-blue-700 shadow-sm transition hover:bg-blue-50 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Isi Saldo
        </Link>
        <Link
          href="/riwayat"
          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 text-[12px] font-semibold text-white backdrop-blur transition hover:bg-white/15 active:scale-[0.98]"
        >
          <History className="h-3.5 w-3.5" />
          Riwayat
        </Link>
        <Link
          href="/mutasi"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur transition hover:bg-white/15"
          aria-label="Mutasi saldo"
        >
          <BookOpen className="h-4 w-4" />
        </Link>
      </div>

      <div className="relative mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-[10px] text-blue-100/80">
        <span className="font-semibold tracking-[0.18em]">WARGIPAY WALLET</span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
          Aktif & terenkripsi
        </span>
      </div>
    </div>
  );
}
