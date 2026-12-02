"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Loader2,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import type { Paginated, WalletMutationDTO } from "@/types/api";
import { api } from "@/lib/client-api";
import { useWallet } from "@/hooks/use-session";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatDate, formatIDR, formatTime } from "@/lib/utils";

type MutationPage = Paginated<WalletMutationDTO>;

const filters = [
  { id: "ALL", label: "Semua" },
  { id: "DEPOSIT", label: "Deposit" },
  { id: "PURCHASE", label: "Pembelian" },
  { id: "REFUND", label: "Refund" },
  { id: "ADMIN_ADJUSTMENT", label: "Penyesuaian" },
];

const iconMap = {
  DEPOSIT: ArrowDownToLine,
  PURCHASE: ShoppingBag,
  REFUND: RotateCcw,
  ADMIN_ADJUSTMENT: SlidersHorizontal,
} as const;

const styleMap = {
  DEPOSIT: "bg-emerald-50 text-emerald-600",
  PURCHASE: "bg-blue-50 text-blue-600",
  REFUND: "bg-sky-50 text-sky-600",
  ADMIN_ADJUSTMENT: "bg-violet-50 text-violet-600",
} as const;

export function MutationView() {
  const [type, setType] = useState("ALL");
  const wallet = useWallet();

  const query = useInfiniteQuery({
    queryKey: ["wallet-mutations", type],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), limit: "20" });
      if (type !== "ALL") params.set("type", type);
      return api.get<MutationPage>(`/api/wallet/mutations?${params.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data]
  );
  const total = query.data?.pages[0]?.total ?? 0;

  const grouped = useMemo(() => {
    const map = new Map<string, WalletMutationDTO[]>();
    for (const item of items) {
      const key = format(new Date(item.createdAt), "yyyy-MM-dd");
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return Array.from(map.entries());
  }, [items]);

  const incoming = items
    .filter((item) => item.amount > 0)
    .reduce((sum, item) => sum + item.amount, 0);
  const outgoing = items
    .filter((item) => item.amount < 0)
    .reduce((sum, item) => sum + Math.abs(item.amount), 0);

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Mutasi Saldo"
        subtitle="Buku besar transparan"
        backHref="/akun"
      />

      <main className="space-y-4 p-4">
        <section className="brand-gradient relative overflow-hidden rounded-2xl p-4 text-white">
          <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-white/10" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10px] text-blue-100">Saldo Wargipay saat ini</p>
              <p className="tabular mt-1 text-[24px] font-extrabold">
                {formatIDR(wallet.data?.balance ?? 0)}
              </p>
              <p className="mt-1 flex items-center gap-1 text-[9.5px] text-blue-100/80">
                <BookOpen className="h-3 w-3" /> Setiap pergerakan dana tercatat permanen
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <div className="relative mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-3">
            <div>
              <p className="text-[8.5px] text-blue-100/80">Dana Masuk (halaman ini)</p>
              <p className="tabular text-[12px] font-bold text-emerald-200">+{formatIDR(incoming)}</p>
            </div>
            <div>
              <p className="text-[8.5px] text-blue-100/80">Dana Keluar (halaman ini)</p>
              <p className="tabular text-[12px] font-bold text-rose-200">-{formatIDR(outgoing)}</p>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-1.5">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setType(filter.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-[10.5px] font-bold transition",
                type === filter.id
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-200"
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between px-0.5">
          <p className="text-[10px] text-slate-500">{total} mutasi tercatat</p>
          <Link href="/deposit" className="flex items-center gap-0.5 text-[10px] font-bold text-blue-600">
            Isi saldo <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {query.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-[78px] rounded-2xl" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-[12px] font-bold text-rose-800">Mutasi saldo gagal dimuat</p>
            <p className="mt-1 text-[10px] text-rose-700">Transaksi Anda tidak dihapus.</p>
            <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <BookOpen className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Belum ada mutasi saldo</p>
            <p className="mt-1 text-[10.5px] text-slate-500">
              Mutasi akan muncul setelah deposit, pembelian, atau refund.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(([key, list]) => (
              <section key={key} className="space-y-2">
                <h2 className="px-0.5 text-[10.5px] font-bold text-slate-500">
                  {format(new Date(list[0].createdAt), "EEEE, d MMMM yyyy", { locale: localeId })}
                </h2>
                {list.map((mutation) => {
                  const Icon = iconMap[mutation.type as keyof typeof iconMap] ?? Wallet;
                  const positive = mutation.amount >= 0;
                  return (
                    <div
                      key={mutation.id}
                      className="rounded-2xl border border-slate-200/70 bg-white p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                            styleMap[mutation.type as keyof typeof styleMap] ?? "bg-slate-100 text-slate-500"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold leading-snug text-slate-800">
                            {mutation.description}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[8.5px] text-slate-400">
                            <span>{formatTime(mutation.createdAt)}</span>
                            <span>•</span>
                            <span className="tabular">
                              Saldo {formatIDR(mutation.balanceBefore)} → {formatIDR(mutation.balanceAfter)}
                            </span>
                          </div>
                          {mutation.referenceId ? (
                            <p className="mt-1 font-mono text-[8px] text-slate-400">
                              {mutation.referenceId}
                            </p>
                          ) : null}
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className={cn(
                              "tabular text-[12px] font-extrabold",
                              positive ? "text-emerald-600" : "text-slate-800"
                            )}
                          >
                            {positive ? "+" : ""}
                            {formatIDR(mutation.amount)}
                          </p>
                          <p className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-slate-400">
                            {mutation.type.replace(/_/g, " ")}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}

            {query.hasNextPage ? (
              <Button
                variant="outline"
                className="h-11 w-full"
                onClick={() => query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                Muat lebih banyak
              </Button>
            ) : null}
          </div>
        )}

        <p className="flex items-center justify-center gap-1 pb-2 text-[9px] text-slate-400">
          <ArrowUpRight className="h-3 w-3" />
          Buku besar tidak dapat diubah dari aplikasi.
        </p>
      </main>
    </div>
  );
}
