"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronRight, Clock3, Headphones, ReceiptText } from "lucide-react";
import { api } from "@/lib/client-api";
import { useSession, useWallet } from "@/hooks/use-session";
import { useCategories } from "@/hooks/use-categories";
import { AppHeader } from "@/components/member/app-header";
import { BannerCarousel } from "@/components/member/banner-carousel";
import { MemberEmptyState } from "@/components/member/member-empty-state";
import { ServiceGrid } from "@/components/member/service-grid";
import { TransactionItem } from "@/components/member/transaction-item";
import { Skeleton } from "@/components/ui/skeleton";
import { formatIDR } from "@/lib/utils";
import { DEPOSIT_METHOD_LABELS, whatsappUrl } from "@/lib/constants";
import type { DepositDTO, Paginated, SessionUserDTO, TransactionDTO } from "@/types/api";

export function DashboardView({ initialUser }: { initialUser: SessionUserDTO }) {
  const session = useSession();
  const user = session.data ?? initialUser;
  const wallet = useWallet();
  const categories = useCategories();
  const recent = useQuery({
    queryKey: ["transactions", "recent"],
    queryFn: () => api.get<Paginated<TransactionDTO>>("/api/transactions?limit=4"),
  });
  const pendingDeposit = useQuery({
    queryKey: ["deposits", "pending"],
    queryFn: () => api.get<Paginated<DepositDTO>>("/api/deposits?status=PENDING&limit=1"),
  });

  const balance = wallet.data?.balance ?? user.wallet?.balance ?? 0;
  const firstName = user.name.trim().split(/\s+/)[0] || "Member";
  const deposit = pendingDeposit.data?.items[0];
  const helpUrl = whatsappUrl();

  return (
    <main className="member-main">
      <AppHeader firstName={firstName} role={user.role} balance={balance} balanceStale={wallet.isError} />

      {deposit ? (
        <Link href={`/deposit/${deposit.refId}`} className="focus-ring flex min-w-0 items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950 hover:border-amber-400 sm:p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800"><Clock3 className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Deposit menunggu pembayaran</p>
            <p className="mt-0.5 break-words text-xs">{formatIDR(deposit.totalAmount)} · {DEPOSIT_METHOD_LABELS[deposit.method] ?? deposit.method}</p>
          </div>
          <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}

      <section className="space-y-3" aria-labelledby="dashboard-services">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="dashboard-services" className="text-lg font-bold tracking-tight">Layanan tersedia</h2>
            <p className="text-sm text-slate-600">Pilih kategori untuk mulai.</p>
          </div>
          <Link href="/layanan" className="focus-ring inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-blue-800 hover:bg-blue-50">
            Lihat semua layanan <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        {categories.isLoading ? <ServiceGrid loading /> : categories.isError && !categories.data ? (
          <MemberEmptyState title="Kategori gagal dimuat" description="Periksa koneksi, lalu coba kembali." busy={categories.isFetching} retry={() => void categories.refetch()} />
        ) : categories.data?.length ? (
          <ServiceGrid categories={categories.data.slice(0, 6)} />
        ) : (
          <MemberEmptyState title="Belum ada layanan tersedia" description="Silakan cek kembali nanti." />
        )}
      </section>

      <BannerCarousel />

      <section className="space-y-3" aria-labelledby="dashboard-transactions">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="dashboard-transactions" className="text-lg font-bold tracking-tight">Transaksi terakhir</h2>
          <Link href="/riwayat" className="focus-ring inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-blue-800 hover:bg-blue-50">
            Buka riwayat <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        {recent.isLoading ? (
          <div className="space-y-2" role="status">
            <span className="sr-only">Memuat transaksi</span>
            {[0, 1, 2].map((index) => <Skeleton key={index} className="h-[72px] rounded-2xl" />)}
          </div>
        ) : recent.isError && !recent.data ? (
          <MemberEmptyState title="Transaksi gagal dimuat" description="Periksa koneksi, lalu coba kembali." busy={recent.isFetching} retry={() => void recent.refetch()} />
        ) : recent.data?.items.length ? (
          <div className="space-y-2">{recent.data.items.map((transaction) => <TransactionItem key={transaction.id} transaction={transaction} href={`/riwayat/${transaction.refId}`} />)}</div>
        ) : (
          <MemberEmptyState title="Belum ada transaksi" description="Setelah membeli, status pesanan akan muncul di sini." icon={ReceiptText} link={{ href: "/layanan", label: "Jelajahi layanan" }} />
        )}
      </section>

      {helpUrl ? (
        <a href={helpUrl} target="_blank" rel="noreferrer" className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-700 hover:bg-white">
          <Headphones className="size-4" aria-hidden="true" /> Bantuan via WhatsApp
        </a>
      ) : null}
    </main>
  );
}
