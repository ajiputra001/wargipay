"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Eye, EyeOff, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/status-badge";
import { formatIDR } from "@/lib/utils";
import { useUIStore } from "@/store/ui-store";

export function AppHeader({ firstName, role, balance, balanceStale }: {
  firstName: string;
  role: string;
  balance: number;
  balanceStale: boolean;
}) {
  const balanceHidden = useUIStore((state) => state.balanceHidden);
  const toggleBalance = useUIStore((state) => state.toggleBalance);

  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] md:gap-4">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 p-5 text-white shadow-sm sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 -z-10 size-72 rounded-full border-[36px] border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-8 -z-10 size-48 rounded-full bg-sky-400/25 blur-3xl" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.19em] text-sky-100">Wargipay</span>
          <RoleBadge role={role} />
        </div>
        <h1 className="mt-3 break-words text-2xl font-extrabold tracking-tight sm:text-3xl">Halo, {firstName}</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-blue-100">Isi ulang dan bayar tagihan dari satu tempat.</p>
        <Button asChild variant="outline" className="mt-5 border-white bg-white text-blue-950 hover:bg-blue-50">
          <Link href="/layanan">Jelajahi layanan <ArrowRight aria-hidden="true" /></Link>
        </Button>
      </header>

      <section aria-label="Saldo Wargipay" className="flex min-w-0 flex-col justify-between rounded-3xl border bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800"><Wallet className="size-5" aria-hidden="true" /></span>
          <h2 className="flex-1 text-sm font-semibold text-slate-700">Saldo Wargipay</h2>
          <button type="button" onClick={toggleBalance} aria-label={balanceHidden ? "Tampilkan saldo" : "Sembunyikan saldo"} className="focus-ring grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-slate-100">
            {balanceHidden ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
          </button>
        </div>
        <div className="my-3">
          <p className="break-words text-2xl font-extrabold tracking-tight tabular-nums text-slate-950 sm:text-3xl">
            {balanceHidden ? <><span aria-hidden="true">Rp ••••••</span><span className="sr-only">Saldo disembunyikan</span></> : formatIDR(balance)}
          </p>
          {balanceStale ? <p className="mt-1 text-xs text-amber-800" role="status">Saldo terakhir. Pembaruan belum berhasil.</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild><Link href="/deposit"><Plus aria-hidden="true" /> Isi saldo</Link></Button>
          <Button asChild variant="ghost"><Link href="/mutasi">Mutasi <ArrowUpRight aria-hidden="true" /></Link></Button>
        </div>
      </section>
    </div>
  );
}
