"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Copy,
  Landmark,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { api, getErrorMessage } from "@/lib/client-api";
import type { DepositDTO } from "@/types/api";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DepositStatusBadge } from "@/components/status-badge";
import { DEPOSIT_METHOD_LABELS } from "@/lib/constants";
import { copyToClipboard, formatDate, formatIDR } from "@/lib/utils";
import { cn } from "@/lib/utils";

type DepositMethodOption = {
  id: string;
  group: "AUTO" | "MANUAL";
  label: string;
  short: string;
  provider: "TRIPAY" | "AUTOGOPAY" | "MANUAL";
  account: string | null;
  accountName: string | null;
};

function Countdown({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (now === null) {
    return <span className="tabular font-bold text-amber-700">--:--:--</span>;
  }
  const diff = new Date(expiresAt).getTime() - now;
  if (diff <= 0) return <span className="font-bold text-rose-600">Kedaluwarsa</span>;
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return (
    <span className="tabular font-bold text-amber-700">
      {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}:
      {String(seconds).padStart(2, "0")}
    </span>
  );
}

export function DepositDetailView({ refId }: { refId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["deposit", refId],
    queryFn: () => api.get<DepositDTO>(`/api/deposits/${refId}`),
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? 6000 : false),
  });

  const methods = useQuery({
    queryKey: ["deposit-methods"],
    queryFn: () =>
      api.get<DepositMethodOption[]>("/api/deposits/methods"),
    staleTime: 5 * 60 * 1000,
  });

  const syncMutation = useMutation({
    mutationFn: () => api.post<DepositDTO>(`/api/deposits/${refId}/sync`),
    onSuccess: (data) => {
      queryClient.setQueryData(["deposit", refId], data);
      toast.success(
        data.status === "SUCCESS" ? "Pembayaran diterima, saldo sudah masuk." : "Status diperbarui."
      );
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => api.post<DepositDTO>(`/api/deposits/${refId}/cancel`),
    onSuccess: (data) => {
      queryClient.setQueryData(["deposit", refId], data);
      queryClient.invalidateQueries({ queryKey: ["deposits"] });
      toast.success("QRIS dibatalkan. Anda bisa membuat deposit baru.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const deposit = query.data;
  const method = methods.data?.find((item) => item.id === deposit?.method);
  const isManual = deposit?.provider === "MANUAL";
  const isPending = deposit?.status === "PENDING";
  const isSuccess = deposit?.status === "SUCCESS";
  const isFailed = deposit?.status === "FAILED" || deposit?.status === "EXPIRED";

  function copy(value: string | null | undefined, label: string) {
    if (!value) return;
    void copyToClipboard(value).then(() => toast.success(`${label} disalin.`));
  }

  if (query.isLoading) {
    return (
      <div className="min-h-screen">
        <PageHeader title="Detail Deposit" backHref="/deposit" />
        <div className="space-y-4 p-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (query.isError || !deposit) {
    return (
      <div className="min-h-screen">
        <PageHeader title="Detail Deposit" backHref="/deposit" />
        <div className="px-6 py-20 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <XCircle className="h-6 w-6" />
          </span>
          <p className="mt-4 text-[15px] font-bold text-slate-800">Deposit tidak ditemukan</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {query.isError ? getErrorMessage(query.error) : "Periksa kembali referensi deposit."}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/deposit">Kembali</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Detail Deposit"
        subtitle={deposit.refId}
        backHref="/deposit"
        right={<DepositStatusBadge status={deposit.status} />}
      />

      <main className="space-y-4 p-4">
        <section
          className={cn(
            "relative overflow-hidden rounded-2xl p-5 text-white shadow-lg",
            isSuccess
              ? "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-600"
              : isPending
                ? "bg-gradient-to-br from-amber-500 to-orange-500"
                : "bg-gradient-to-br from-slate-600 to-slate-700"
          )}
        >
          <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/15 blur-sm" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              {isSuccess ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : isPending ? (
                <Clock3 className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/75">
                {isSuccess
                  ? "Deposit berhasil"
                  : isPending
                    ? "Menunggu pembayaran"
                    : deposit.status === "EXPIRED"
                      ? "Tagihan kedaluwarsa"
                      : "Deposit gagal"}
              </p>
              <p className="tabular mt-1 text-[26px] font-extrabold leading-none">
                {formatIDR(deposit.totalAmount)}
              </p>
              <p className="mt-1.5 text-[10.5px] text-white/85">
                {DEPOSIT_METHOD_LABELS[deposit.method] ?? deposit.method}
                {isManual ? " · transfer manual" : " · otomatis"}
              </p>
            </div>
          </div>
          {isPending ? (
            <div className="relative mt-4 flex items-center justify-between border-t border-white/20 pt-3 text-[10px] text-white/85">
              <span>{isManual ? "Menunggu validasi admin" : "Selesaikan sebelum"}</span>
              {isManual ? <span>± 1×24 jam</span> : <Countdown expiresAt={deposit.expiresAt} />}
            </div>
          ) : null}
          {isSuccess ? (
            <div className="relative mt-4 border-t border-white/20 pt-3 text-[10px] text-white/85">
              Saldo masuk otomatis pada {formatDate(deposit.paidAt)}
            </div>
          ) : null}
        </section>

        {isPending ? (
          <>
            {!isManual && deposit.qrString ? (
              <section className="apk-surface p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                      <QrCode className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[12px] font-extrabold text-slate-900">Scan QRIS</p>
                      <p className="text-[9.5px] text-slate-500">
                        Semua e-wallet & m-banking
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-bold text-violet-600">
                    QRIS
                  </span>
                </div>
                <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-4">
                  <QRCodeSVG value={deposit.qrString} size={184} level="M" fgColor="#0f172a" />
                </div>
                <p className="mt-2 text-center text-[9.5px] text-slate-500">
                  Nominal {formatIDR(deposit.totalAmount)} · jangan ubah nominal
                </p>
                {deposit.payUrl ? (
                  <a
                    href={deposit.payUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-[11px] font-bold text-white transition hover:bg-blue-700"
                  >
                    Buka Halaman Pembayaran <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </section>
            ) : null}

            {!isManual && deposit.vaNumber ? (
              <section className="apk-surface p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Landmark className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[12px] font-extrabold text-slate-900">
                      Virtual Account {method?.short ?? ""}
                    </p>
                    <p className="text-[9.5px] text-slate-500">Transfer dari m-banking mana pun</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copy(deposit.vaNumber, "Nomor VA")}
                  className="mt-3 flex w-full items-center justify-between rounded-xl border border-dashed border-blue-200 bg-blue-50/60 px-4 py-3"
                >
                  <span className="font-mono text-[18px] font-extrabold tracking-[0.06em] text-blue-800">
                    {deposit.vaNumber}
                  </span>
                  <Copy className="h-4 w-4 text-blue-500" />
                </button>
                <p className="mt-2 text-center text-[9.5px] text-slate-500">
                  a.n. Wargipay · nominal {formatIDR(deposit.totalAmount)}
                </p>
              </section>
            ) : null}

            {isManual ? (
              <section className="apk-surface p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Landmark className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[12px] font-extrabold text-slate-900">
                      Transfer Manual {method?.short ?? ""}
                    </p>
                    <p className="text-[9.5px] text-slate-500">
                      Transfer tepat sesuai total di bawah
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Nomor Rekening
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-[17px] font-extrabold tracking-wide text-slate-900">
                        {method?.account || "Hubungi admin"}
                      </span>
                      {method?.account ? (
                        <button type="button" onClick={() => copy(method.account, "Nomor rekening")}>
                          <Copy className="h-4 w-4 text-slate-400" />
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[9.5px] text-slate-500">
                      a.n. {method?.accountName || "Wargipay"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => copy(String(deposit.totalAmount), "Total transfer")}
                    className="flex w-full items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5"
                  >
                    <div className="text-left">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-amber-600">
                        Total transfer
                      </p>
                      <p className="tabular text-[18px] font-extrabold text-amber-900">
                        {formatIDR(deposit.totalAmount)}
                      </p>
                      <p className="text-[9px] text-amber-600">
                        Termasuk kode unik {deposit.uniqueCode}
                      </p>
                    </div>
                    <Copy className="h-4 w-4 text-amber-500" />
                  </button>
                </div>

                <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[9px] leading-relaxed text-slate-500">
                  Setelah transfer, tidak perlu upload bukti. Admin akan memverifikasi dan saldo masuk
                  otomatis. Simpan bukti transfer untuk berjaga-jaga.
                </div>
              </section>
            ) : null}

            {deposit.instructions ? (
              <section className="apk-surface p-4">
                <h2 className="text-[12px] font-extrabold text-slate-900">Cara Pembayaran</h2>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-[10px] leading-relaxed text-slate-600">
                  {deposit.instructions}
                </pre>
              </section>
            ) : null}

            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => syncMutation.mutate()}
                loading={syncMutation.isPending}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Cek Status
              </Button>
              {deposit.provider === "AUTOGOPAY" && deposit.status === "PENDING" ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                  loading={cancelMutation.isPending}
                  onClick={() => {
                    if (window.confirm("Batalkan QRIS ini? Anda bisa membuat QRIS baru setelahnya.")) {
                      cancelMutation.mutate();
                    }
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" /> Batalkan QRIS
                </Button>
              ) : null}
              <Link
                href="/deposit"
                className="text-[10px] font-bold text-blue-600 underline-offset-2 hover:underline"
              >
                Buat deposit baru
              </Link>
            </div>
          </>
        ) : null}

        {isSuccess ? (
          <section className="apk-surface p-4">
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <p className="text-[10.5px] font-medium text-emerald-800">
                Saldo {formatIDR(deposit.totalAmount)} sudah ditambahkan ke Wargipay Wallet Anda.
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button asChild variant="brand" className="h-11">
                <Link href="/deposit">Isi Saldo Lagi</Link>
              </Button>
              <Button asChild variant="outline" className="h-11">
                <Link href="/riwayat">
                  Lihat Riwayat <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </section>
        ) : null}

        {isFailed ? (
          <section className="apk-surface p-4">
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-500" />
              <div>
                <p className="text-[10.5px] font-bold text-rose-800">
                  {deposit.status === "EXPIRED" ? "Tagihan kedaluwarsa" : "Deposit tidak berhasil"}
                </p>
                <p className="mt-0.5 text-[9.5px] leading-relaxed text-rose-600">
                  {deposit.note || "Silakan buat tagihan deposit baru atau hubungi CS jika dana sudah terpotong."}
                </p>
              </div>
            </div>
            <Button asChild variant="brand" className="mt-3 h-11 w-full">
              <Link href="/deposit">Buat Deposit Baru</Link>
            </Button>
          </section>
        ) : null}

        <section className="apk-surface overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-[12px] font-extrabold text-slate-900">Rincian Deposit</h2>
          </div>
          <div className="space-y-2.5 p-4 text-[11px]">
            <Row label="Ref ID" value={deposit.refId} mono />
            <Row label="Metode" value={DEPOSIT_METHOD_LABELS[deposit.method] ?? deposit.method} />
            <Row label="Provider" value={deposit.provider} />
            <Row label="Nominal" value={formatIDR(deposit.amount)} />
            {deposit.uniqueCode > 0 ? (
              <Row label="Kode unik" value={String(deposit.uniqueCode)} mono />
            ) : null}
            <Row label="Total" value={formatIDR(deposit.totalAmount)} strong />
            <Row label="Dibuat" value={formatDate(deposit.createdAt)} />
            {deposit.paidAt ? <Row label="Dibayar" value={formatDate(deposit.paidAt)} /> : null}
            <Row label="Status" value={deposit.status} />
          </div>
        </section>

        <div className="flex items-center justify-center gap-1.5 pb-2 text-[9px] text-slate-400">
          <ShieldCheck className="h-3 w-3" />
          Deposit aman & tercatat di buku besar Wargipay
          {query.isFetching && isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        </div>
      </main>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
  strong,
}: {
  label: string;
  value: string;
  mono?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span
        className={cn(
          "text-right font-semibold text-slate-800",
          mono && "font-mono text-[10.5px]",
          strong && "text-[13px] font-extrabold text-blue-700"
        )}
      >
        {value}
      </span>
    </div>
  );
}
