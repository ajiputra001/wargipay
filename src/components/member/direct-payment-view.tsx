"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import {
  Clock3,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import type { TransactionDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { copyToClipboard, formatDate, formatIDR } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionStatusBadge } from "@/components/status-badge";

/**
 * Layar pembayaran langsung (QRIS) di web — padanan layar di aplikasi.
 * Polling status gateway tiap 15 detik + tombol cek status/batalkan.
 */
export function DirectPaymentView({ refId }: { refId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());

  const query = useQuery({
    queryKey: ["transaction", refId],
    queryFn: async () => {
      const transaction = await api.get<TransactionDTO>(`/api/transactions/${refId}`);
      return transaction.status === "AWAITING_PAYMENT"
        ? api.post<TransactionDTO>(`/api/transactions/${refId}/payment-sync`)
        : transaction;
    },
    refetchInterval: (q) =>
      (q.state.data as TransactionDTO | undefined)?.status === "AWAITING_PAYMENT" ? 15_000 : false,
  });

  const transaction = query.data;

  useEffect(() => {
    if (transaction?.status !== "AWAITING_PAYMENT") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [transaction?.status]);

  const sync = useMutation({
    mutationFn: () => api.post<TransactionDTO>(`/api/transactions/${refId}/payment-sync`),
    onSuccess: (data) => {
      queryClient.setQueryData(["transaction", refId], data);
      if (data.status === "AWAITING_PAYMENT") toast.info("Pembayaran belum diterima.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const cancel = useMutation({
    mutationFn: () => api.post<TransactionDTO>(`/api/transactions/${refId}/payment-cancel`),
    onSuccess: (data) => {
      queryClient.setQueryData(["transaction", refId], data);
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("Pembayaran dibatalkan.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  // Setelah lunas, pindah ke detail transaksi (sekali saja).
  const settled = transaction?.status === "SUCCESS" || transaction?.status === "PENDING";
  useEffect(() => {
    if (!settled) return;
    queryClient.invalidateQueries({ queryKey: ["wallet"] });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    const timer = setTimeout(() => router.replace(`/riwayat/${refId}?new=1`), 1500);
    return () => clearTimeout(timer);
  }, [settled, refId, router, queryClient]);

  const remaining = useMemo(() => {
    if (!transaction?.expiresAt) return null;
    const end = new Date(transaction.expiresAt).getTime();
    if (Number.isNaN(end)) return null;
    return end - now;
  }, [transaction?.expiresAt, now]);

  if (query.isLoading) {
    return (
      <div className="min-h-screen">
        <PageHeader title="Pembayaran" backHref="/riwayat" />
        <div className="space-y-3 p-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (query.isError || !transaction) {
    return (
      <div className="min-h-screen">
        <PageHeader title="Pembayaran" backHref="/riwayat" />
        <div className="p-6 text-center text-[12px] text-slate-500">
          {query.isError ? getErrorMessage(query.error) : "Transaksi tidak ditemukan."}
        </div>
      </div>
    );
  }

  const awaiting = transaction.status === "AWAITING_PAYMENT";
  const minutes = remaining != null && remaining > 0 ? Math.floor(remaining / 60000) : 0;
  const seconds = remaining != null && remaining > 0 ? Math.floor((remaining % 60000) / 1000) : 0;

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Pembayaran"
        subtitle={transaction.refId}
        backHref="/riwayat"
        right={<TransactionStatusBadge status={transaction.status} />}
      />

      <main className="space-y-4 p-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Total pembayaran</p>
          <p className="tabular mt-1 text-[28px] font-extrabold text-blue-700">
            {formatIDR(transaction.sellPrice)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-slate-700">{transaction.productName}</p>
          <p className="text-[10.5px] text-slate-500">{transaction.customerNo}</p>
          {awaiting && remaining != null ? (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-700">
              <Clock3 className="h-3 w-3" />
              {remaining > 0
                ? `Sisa ${minutes} menit ${String(seconds).padStart(2, "0")} detik`
                : "Pembayaran kedaluwarsa"}
            </p>
          ) : null}
        </section>

        {awaiting && transaction.qrString ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-center text-[12px] font-bold text-slate-800">Scan QRIS</p>
            <div className="mt-3 flex justify-center">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <QRCodeSVG value={transaction.qrString} size={208} level="M" includeMargin={false} />
              </div>
            </div>
            <p className="mt-3 text-center text-[10px] text-slate-500">
              Bayar tepat {formatIDR(transaction.sellPrice)} · semua e-wallet & m-banking
            </p>
            {transaction.payUrl ? (
              <div className="mt-3 flex justify-center">
                <a
                  href={transaction.payUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-bold text-blue-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Buka Halaman Pembayaran
                </a>
              </div>
            ) : null}
          </section>
        ) : null}

        {awaiting && transaction.vaNumber ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] text-slate-500">Nomor Virtual Account</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="tabular text-[18px] font-extrabold text-slate-900">
                {transaction.vaNumber}
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await copyToClipboard(transaction.vaNumber ?? "");
                    toast.success("Nomor VA disalin.");
                  } catch {
                    toast.error("Gagal menyalin.");
                  }
                }}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-blue-600"
                aria-label="Salin nomor VA"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </section>
        ) : null}

        {awaiting ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => sync.mutate()}
                disabled={sync.isPending}
                className="h-11"
              >
                {sync.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Cek Status
              </Button>
              <Button
                variant="outline"
                onClick={() => cancel.mutate()}
                disabled={cancel.isPending || transaction.paymentProvider !== "AUTOGOPAY"}
                className="h-11 text-rose-600"
              >
                {cancel.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Batalkan
              </Button>
            </div>
            <p className="text-center text-[10px] text-slate-500">
              Pesanan diproses otomatis setelah pembayaran diterima.
            </p>
          </>
        ) : null}

        <div className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[10px] text-slate-500">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Dibuat {formatDate(transaction.createdAt)} · Jika transaksi gagal setelah dibayar, dana
            dikembalikan ke saldo.
          </span>
        </div>
      </main>
    </div>
  );
}
