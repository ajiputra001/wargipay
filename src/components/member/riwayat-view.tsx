"use client";

import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { History, Loader2, ReceiptText, Search, X } from "lucide-react";
import { api } from "@/lib/client-api";
import type { Paginated, TransactionDTO } from "@/types/api";
import { PageHeader } from "@/components/page-header";
import { TransactionItem } from "@/components/member/transaction-item";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatIDR } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

const filters = [
  { id: "ALL", label: "Semua" },
  { id: "AWAITING_PAYMENT", label: "Belum bayar" },
  { id: "PENDING", label: "Menunggu" },
  { id: "SUCCESS", label: "Berhasil" },
  { id: "FAILED", label: "Gagal" },
  { id: "REFUNDED", label: "Direfund" },
  { id: "EXPIRED", label: "Kedaluwarsa" },
];

function dayKey(date: string) {
  return format(new Date(date), "yyyy-MM-dd");
}

function dayLabel(date: string) {
  const today = format(new Date(), "yyyy-MM-dd");
  const yesterday = format(new Date(Date.now() - 86_400_000), "yyyy-MM-dd");
  const key = dayKey(date);
  if (key === today) return "Hari ini";
  if (key === yesterday) return "Kemarin";
  return format(new Date(date), "EEEE, d MMMM yyyy", { locale: localeId });
}

export function RiwayatView() {
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState(() => {
    const requested = searchParams.get("status");
    return filters.some((item) => item.id === requested) ? requested! : "ALL";
  });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const query = useInfiniteQuery({
    queryKey: ["transactions", "list", filter, search],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        page: String(pageParam),
        limit: "15",
      });
      if (filter !== "ALL") params.set("status", filter);
      if (search) params.set("search", search);
      return api.get<Paginated<TransactionDTO>>(`/api/transactions?${params.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data]
  );
  const total = query.data?.pages[0]?.total ?? 0;

  const grouped = useMemo(() => {
    const map = new Map<string, TransactionDTO[]>();
    for (const item of items) {
      const key = dayKey(item.createdAt);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [items]);

  const successAmount = useMemo(
    () =>
      items
        .filter((item) => item.status === "SUCCESS")
        .reduce((totalValue, item) => totalValue + item.sellPrice, 0),
    [items]
  );

  return (
    <div className="min-h-screen">
      <PageHeader title="Riwayat Transaksi" subtitle={`${total} transaksi tercatat`} backHref="/dashboard" />

      <main className="mx-auto max-w-5xl space-y-5 p-4 sm:px-6 lg:px-8">
        <section className="brand-gradient relative overflow-hidden rounded-2xl p-4 text-white">
          <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10.5px] text-blue-100">Total transaksi berhasil (halaman ini)</p>
              <p className="tabular mt-0.5 text-[20px] font-extrabold">{formatIDR(successAmount)}</p>
            </div>
          </div>
        </section>

        <div className="relative">
          <Input
            placeholder="Cari ref ID, produk, atau nomor tujuan…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            leadingIcon={<Search className="h-4 w-4" />}
            trailingIcon={
              searchInput ? (
                <button type="button" onClick={() => setSearchInput("")} aria-label="Hapus pencarian">
                  <X className="h-4 w-4" />
                </button>
              ) : undefined
            }
            className="h-11 bg-white"
          />
        </div>

        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-2 text-[11px] font-bold transition",
                filter === item.id
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {query.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 rounded-2xl bg-white p-3.5">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-2.5 w-1/2" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-rose-500">
              <History className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[13px] font-bold text-rose-800">Riwayat belum dapat dimuat</p>
            <p className="mt-1 text-[11px] text-rose-700">
              Periksa koneksi Anda. Transaksi tidak dihapus.
            </p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-[11px] font-bold text-rose-700"
            >
              Coba lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <History className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[13px] font-bold text-slate-700">Tidak ada transaksi</p>
            <p className="mt-1 text-[11px] text-slate-500">
              {search
                ? `Tidak ada hasil untuk “${search}”.`
                : filter === "ALL"
                  ? "Transaksi Anda nanti akan muncul di sini."
                  : "Coba pilih status transaksi lain."}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(([key, list]) => (
              <section key={key} className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <h2 className="text-[11px] font-bold text-slate-500">{dayLabel(list[0].createdAt)}</h2>
                  <span className="text-[9.5px] text-slate-400">{list.length} transaksi</span>
                </div>
                {list.map((transaction) => (
                  <TransactionItem
                    key={transaction.id}
                    transaction={transaction}
                    href={`/riwayat/${transaction.refId}`}
                    showRef
                  />
                ))}
              </section>
            ))}

            {query.hasNextPage ? (
              <button
                type="button"
                onClick={() => query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[12px] font-bold text-blue-600 shadow-sm transition hover:bg-blue-50 disabled:opacity-60"
              >
                {query.isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Muat lebih banyak
              </button>
            ) : null}
          </div>
        )}

        <p className="pt-2 text-center text-[9.5px] text-slate-400">
          Transaksi sukses dapat dicetak ulang menjadi struk agen.
        </p>
      </main>
    </div>
  );
}
