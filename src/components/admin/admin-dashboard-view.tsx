"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock3,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { api } from "@/lib/client-api";
import type { AnalyticsDTO } from "@/types/api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AdminStatCard } from "@/components/admin/stat-card";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { TransactionStatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatDate, formatIDR, initials } from "@/lib/utils";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}

export function AdminDashboardView() {
  const [greet, setGreet] = useState("Selamat datang");
  useEffect(() => setGreet(greeting()), []);
  const query = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => api.get<AnalyticsDTO>("/api/admin/analytics"),
  });

  const data = query.data;
  const chart = data?.chart ?? [];
  const firstWeek = chart.slice(0, 7);
  const secondWeek = chart.slice(7, 14);
  const sum = (items: typeof chart, key: "omzet" | "profit") =>
    items.reduce((total, item) => total + item[key], 0);
  const omzetTrend =
    sum(firstWeek, "omzet") > 0
      ? ((sum(secondWeek, "omzet") - sum(firstWeek, "omzet")) / sum(firstWeek, "omzet")) * 100
      : 0;
  const profitTrend =
    sum(firstWeek, "profit") > 0
      ? ((sum(secondWeek, "profit") - sum(firstWeek, "profit")) / sum(firstWeek, "profit")) * 100
      : 0;

  return (
    <div>
      <AdminPageHeading
        eyebrow="Ringkasan Operasional"
        title={`${greet}, Admin 👋`}
        description={`Pantau kesehatan keuangan dan antrean operasional Wargipay per ${formatDate(new Date(), {
          withTime: false,
        })}.`}
        actions={
          <>
            <Button asChild variant="outline" size="sm" className="h-9">
              <Link href="/admin/deposits?status=PENDING">
                <ArrowDownToLine className="h-3.5 w-3.5" /> Validasi Deposit
              </Link>
            </Button>
            <Button asChild variant="brand" size="sm" className="h-9">
              <Link href="/admin/products">
                <Zap className="h-3.5 w-3.5" /> Kelola Produk
              </Link>
            </Button>
          </>
        }
      />

      {query.isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[118px] rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <Skeleton className="h-[350px] rounded-2xl lg:col-span-2" />
            <Skeleton className="h-[350px] rounded-2xl" />
          </div>
        </div>
      ) : query.isError || !data ? (
        <div className="surface-card p-10 text-center">
          <p className="text-[13px] font-bold text-slate-800">Gagal memuat analitik</p>
          <p className="mt-1 text-[11px] text-slate-500">Periksa koneksi database lalu coba lagi.</p>
          <Button variant="outline" className="mt-4" onClick={() => query.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AdminStatCard
              label="Saldo Mengendap"
              value={formatIDR(data.totalUserBalance)}
              hint={`Milik ${data.totalUsers.toLocaleString("id-ID")} pengguna terdaftar`}
              icon={Wallet}
              iconClass="bg-blue-50 text-blue-600"
            />
            <AdminStatCard
              label="Total Deposit Masuk"
              value={formatIDR(data.totalDeposit)}
              hint="Deposit sukses (all time)"
              icon={ArrowDownToLine}
              iconClass="bg-emerald-50 text-emerald-600"
            />
            <AdminStatCard
              label="Omzet Transaksi"
              value={formatIDR(data.totalOmzet)}
              hint={`${data.successTransactions.toLocaleString("id-ID")} transaksi sukses`}
              icon={TrendingUp}
              iconClass="bg-sky-50 text-sky-600"
              trend={omzetTrend}
              trendLabel="7 hari terakhir"
            />
            <AdminStatCard
              label="Profit Bersih"
              value={formatIDR(data.totalProfit)}
              hint={`Bulan ini ${formatIDR(data.profitMonth)}`}
              icon={Banknote}
              iconClass="bg-violet-50 text-violet-600"
              highlight
            />
          </div>

          <div className="surface-card flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Zap className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  Saldo Pusat H2H · VIP Reseller
                </p>
                <p className="tabular text-[15px] font-extrabold text-slate-900">
                  {data.vipaymentBalance !== null
                    ? formatIDR(data.vipaymentBalance)
                    : "Tidak tersedia"}
                </p>
                {data.vipaymentBalanceMessage ? (
                  <p className="text-[8.5px] text-slate-400">{data.vipaymentBalanceMessage}</p>
                ) : null}
                {data.providerConfigured ? (
                  <p className="text-[8.5px] text-slate-400">
                    Digiflazz:{" "}
                    {data.providerBalance !== null ? formatIDR(data.providerBalance) : "tidak tersedia"}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={
                  data.vipaymentConfigured || data.providerConfigured
                    ? "rounded-full bg-emerald-50 px-2.5 py-1 text-[8.5px] font-extrabold text-emerald-700"
                    : "rounded-full bg-rose-50 px-2.5 py-1 text-[8.5px] font-extrabold text-rose-700"
                }
              >
                {data.vipaymentConfigured || data.providerConfigured ? "TERHUBUNG" : "BELUM AKTIF"}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[8.5px] font-semibold text-slate-500">
                <CheckCircle2
                  className={
                    data.vipaymentConfigured || data.providerConfigured
                      ? "h-2.5 w-2.5 text-emerald-500"
                      : "h-2.5 w-2.5 text-slate-400"
                  }
                />{" "}
                {data.vipaymentConfigured || data.providerConfigured
                  ? "API siap"
                  : "Atur kredensial"}
              </span>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-2">
              <RevenueChart data={data.chart} />

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Profit Hari Ini", value: data.profitToday, icon: CalendarDays },
                  { label: "Profit Minggu Ini", value: data.profitWeek, icon: Clock3 },
                  { label: "Profit Bulan Ini", value: data.profitMonth, icon: CheckCircle2 },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="surface-card flex items-center gap-3 p-3.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[9px] font-semibold text-slate-400">{item.label}</p>
                        <p className="tabular mt-0.5 truncate text-[13px] font-extrabold text-slate-900">
                          {formatIDR(item.value)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div className="surface-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                  <h2 className="text-[12px] font-extrabold text-slate-900">Perlu Tindakan</h2>
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-50 px-1.5 text-[9px] font-bold text-amber-700">
                    {data.pendingDeposits + data.pendingTransactions}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  <Link href="/admin/deposits?status=PENDING" className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <ArrowDownToLine className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-slate-800">Validasi Deposit Manual</p>
                      <p className="text-[9px] text-slate-500">
                        {data.pendingDeposits} antrean · {formatIDR(data.pendingDepositValue)}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  </Link>
                  <Link href="/admin/transactions?status=PENDING" className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Clock3 className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-slate-800">Transaksi Gantung</p>
                      <p className="text-[9px] text-slate-500">
                        {data.pendingTransactions} transaksi menunggu provider
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  </Link>
                  <Link href="/admin/users" className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                      <Users className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-slate-800">Manajemen Pengguna</p>
                      <p className="text-[9px] text-slate-500">
                        {data.totalUsers} user · kelola level & saldo
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  </Link>
                </div>
              </div>

              <div className="surface-card p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[12px] font-extrabold text-slate-900">Kesehatan Sistem</h2>
                  <span className="flex items-center gap-1 text-[8.5px] font-bold text-emerald-600">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Normal
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 text-[9.5px]">
                  {[
                    ["Database PostgreSQL", "Terhubung"],
                    ["Wallet row-lock", "Aktif"],
                    ["Webhook Digiflazz", "Rute tersedia"],
                    ["Callback Tripay", "Rute tersedia"],
                  ].map(([label, status]) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-slate-500">{label}</span>
                      <span className="flex items-center gap-1 font-semibold text-emerald-600">
                        <CheckCircle2 className="h-3 w-3" /> {status}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[8.5px] leading-relaxed text-slate-400">
                  Semua mutasi saldo dicatat dengan saldo sebelum & sesudah untuk audit.
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.55fr_1fr]">
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                <div>
                  <h2 className="text-[12px] font-extrabold text-slate-900">Transaksi Terbaru</h2>
                  <p className="text-[9px] text-slate-500">6 transaksi terakhir dari semua user</p>
                </div>
                <Link href="/admin/transactions" className="flex items-center gap-0.5 text-[10px] font-bold text-blue-600">
                  Lihat semua <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-2.5">Pengguna</th>
                      <th className="px-3 py-2.5">Produk</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.recentTransactions.map((tx) => (
                      <tr key={tx.id} className="text-[10.5px] transition hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <Link href={`/admin/users/${tx.user?.id}`} className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-[8px] font-bold text-slate-600">
                              {initials(tx.user?.name ?? "User")}
                            </span>
                            <div className="min-w-0">
                              <p className="max-w-[120px] truncate text-[10px] font-bold text-slate-800">
                                {tx.user?.name}
                              </p>
                              <p className="text-[8px] text-slate-400">{tx.user?.phone}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="max-w-[160px] px-3 py-2.5">
                          <p className="truncate text-[10px] font-semibold text-slate-700">{tx.productName}</p>
                          <p className="font-mono text-[8px] text-slate-400">{tx.refId}</p>
                        </td>
                        <td className="tabular px-3 py-2.5 text-right text-[10px] font-bold text-slate-800">
                          {formatIDR(tx.sellPrice)}
                        </td>
                        <td className="px-3 py-2.5">
                          <TransactionStatusBadge status={tx.status} className="px-2 py-0.5 text-[8.5px]" />
                        </td>
                        <td className="px-4 py-2.5 text-right text-[8.5px] text-slate-400">
                          {formatDate(tx.createdAt, { short: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                <div>
                  <h2 className="text-[12px] font-extrabold text-slate-900">Deposit Terbaru</h2>
                  <p className="text-[9px] text-slate-500">Termasuk antrean manual</p>
                </div>
                <Link href="/admin/deposits" className="text-[10px] font-bold text-blue-600">
                  Kelola
                </Link>
              </div>
              <div className="divide-y divide-slate-50">
                {data.recentDeposits.map((deposit) => (
                  <div key={deposit.id} className="flex items-center gap-2.5 px-4 py-2.5">
                    <span
                      className={
                        deposit.status === "PENDING"
                          ? "flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600"
                          : "flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"
                      }
                    >
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-bold text-slate-800">{deposit.userName}</p>
                      <p className="text-[8px] text-slate-400">
                        {deposit.method.replace(/_/g, " ")} · {formatDate(deposit.createdAt, { short: true })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tabular text-[10px] font-bold text-slate-800">
                        {formatIDR(deposit.totalAmount)}
                      </p>
                      <p
                        className={
                          deposit.status === "PENDING"
                            ? "text-[8px] font-bold text-amber-600"
                            : "text-[8px] font-bold text-emerald-600"
                        }
                      >
                        {deposit.status}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="pb-1 text-center text-[9px] text-slate-400">
            Profit dihitung dari harga jual − harga modal. Semua angka mengikuti transaksi berstatus
            SUCCESS.
            <ArrowUpRight className="ml-1 inline h-2.5 w-2.5" />
          </p>
        </div>
      )}
    </div>
  );
}
