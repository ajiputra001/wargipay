"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  HelpCircle,
  Loader2,
  Printer,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { TransactionDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { copyToClipboard, formatDate, formatIDR, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionStatusBadge } from "@/components/status-badge";
import { operatorName } from "@/lib/operator-name";
import { ReceiptPreview } from "@/components/member/receipt-preview";
import { whatsappUrl } from "@/lib/constants";
import { cn } from "@/lib/utils";

const categoryHref: Record<string, string> = {
  PULSA: "/layanan/pulsa",
  DATA: "/layanan/paket-data",
  MASA_AKTIF: "/layanan/masa-aktif",
  PLN_TOKEN: "/layanan/pln",
  E_WALLET: "/layanan/ewallet",
  GAME: "/layanan/game",
  VOUCHER: "/layanan/game",
  PLN_PASCABAYAR: "/pascabayar",
  PDAM: "/pascabayar",
  BPJS: "/pascabayar",
  INTERNET: "/pascabayar",
  TV: "/pascabayar",
};

export function TransactionDetailView({ refId, agentName }: { refId: string; agentName: string }) {
  const queryClient = useQueryClient();
  const receiptRef = useRef<HTMLDivElement | null>(null);
  const [priceInput, setPriceInput] = useState("");
  const [exporting, setExporting] = useState<"download" | "print" | "share" | null>(null);
  const notified = useRef(false);

  const query = useQuery({
    queryKey: ["transaction", refId],
    queryFn: async () => {
      const transaction = await api.get<TransactionDTO>(`/api/transactions/${refId}`);
      if (transaction.status !== "PENDING") return transaction;
      return api.post<TransactionDTO>(`/api/transactions/${refId}/status-check`);
    },
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? 15_000 : false),
  });

  const transaction = query.data;

  useEffect(() => {
    if (transaction) {
      setPriceInput(String(transaction.receiptPrice ?? transaction.sellPrice));
    }
  }, [transaction?.id, transaction?.receiptPrice, transaction?.sellPrice]);

  useEffect(() => {
    if (notified.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1" && transaction) {
      notified.current = true;
      if (transaction.status === "SUCCESS") {
        toast.success("Transaksi berhasil 🎉", { description: transaction.productName });
      } else if (transaction.status === "PENDING") {
        toast.info("Transaksi sedang diproses.", { description: "Status diperbarui otomatis." });
      }
    }
  }, [transaction]);

  const savePrice = useMutation({
    mutationFn: (value: number) =>
      api.patch<TransactionDTO>(`/api/transactions/${refId}/receipt`, { receiptPrice: value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transaction", refId] });
    },
  });

  const price = Number(priceInput || 0);
  const validPrice = Number.isFinite(price) && price >= 0 && Number.isInteger(price);
  const margin = transaction ? price - transaction.sellPrice : 0;

  async function persistPrice() {
    if (!transaction || !validPrice) return;
    if (transaction.receiptPrice === price) return;
    try {
      await savePrice.mutateAsync(price);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function getPng() {
    if (!receiptRef.current) throw new Error("Struk belum siap.");
    const { toPng } = await import("html-to-image");
    return toPng(receiptRef.current, {
      pixelRatio: 3,
      cacheBust: true,
      backgroundColor: "#ffffff",
    });
  }

  async function handleDownload() {
    if (!transaction) return;
    if (!validPrice) {
      toast.error("Harga jual tidak valid.");
      return;
    }
    setExporting("download");
    try {
      await persistPrice();
      const dataUrl = await getPng();
      const link = document.createElement("a");
      link.download = `struk-wargipay-${transaction.refId}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Struk berhasil diunduh sebagai PNG.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(null);
    }
  }

  async function handleShare() {
    if (!transaction) return;
    if (!validPrice) {
      toast.error("Harga jual tidak valid.");
      return;
    }
    setExporting("share");
    try {
      await persistPrice();
      const dataUrl = await getPng();
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `struk-wargipay-${transaction.refId}.png`, {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Struk ${transaction.refId}`,
          text: "Struk transaksi Wargipay",
        });
      } else {
        const link = document.createElement("a");
        link.download = `struk-wargipay-${transaction.refId}.png`;
        link.href = dataUrl;
        link.click();
        toast.success("Perangkat tidak mendukung share langsung. Struk diunduh sebagai PNG.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error(getErrorMessage(error));
      }
    } finally {
      setExporting(null);
    }
  }

  async function handlePrint() {
    if (!transaction) return;
    if (!validPrice) {
      toast.error("Harga jual tidak valid.");
      return;
    }
    const printWindow = window.open("", "_blank", "width=440,height=760");
    if (!printWindow) {
      toast.error("Izinkan popup untuk mencetak struk thermal.");
      return;
    }
    setExporting("print");
    try {
      await persistPrice();
      const dataUrl = await getPng();
      printWindow.document.write(`<!doctype html><html><head><title>Struk ${transaction.refId}</title>
        <style>
          @page { size: 58mm auto; margin: 0; }
          html,body { margin:0; padding:0; background:#fff; }
          img { width:58mm; display:block; }
        </style></head>
        <body><img src="${dataUrl}" alt="Struk Wargipay" />
        <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
        </body></html>`);
      printWindow.document.close();
      toast.success("Dialog cetak dibuka. Pilih printer thermal 58mm.");
    } catch (error) {
      printWindow.close();
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(null);
    }
  }

  function copyToken() {
    if (!transaction?.sn) return;
    void copyToClipboard(transaction.sn).then(() => toast.success("Token disalin ke clipboard."));
  }

  if (query.isLoading) {
    return (
      <div className="min-h-screen">
        <PageHeader title="Detail Transaksi" backHref="/riwayat" />
        <div className="space-y-4 p-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (query.isError || !transaction) {
    return (
      <div className="min-h-screen">
        <PageHeader title="Detail Transaksi" backHref="/riwayat" />
        <div className="px-6 py-20 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <XCircle className="h-6 w-6" />
          </span>
          <p className="mt-4 text-[15px] font-bold text-slate-800">Transaksi tidak ditemukan</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {query.isError ? getErrorMessage(query.error) : "Periksa kembali referensi transaksi."}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/riwayat">Kembali ke riwayat</Link>
          </Button>
        </div>
      </div>
    );
  }

  const isSuccess = transaction.status === "SUCCESS";
  const isPending = transaction.status === "PENDING";
  const isAwaiting = transaction.status === "AWAITING_PAYMENT";
  const isToken = transaction.productType === "PLN_TOKEN" && Boolean(transaction.sn);
  const tokenGroups = transaction.sn?.replace(/\s/g, "").match(/.{1,4}/g) ?? [];

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Detail Transaksi"
        subtitle={transaction.refId}
        backHref="/riwayat"
        right={<TransactionStatusBadge status={transaction.status} />}
      />

      <main className="space-y-4 p-4">
        {isAwaiting ? (
          <Link
            href={`/bayar/${transaction.refId}`}
            className="flex items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4"
          >
            <div>
              <p className="text-[12px] font-bold text-orange-800">Pembayaran belum selesai</p>
              <p className="text-[10.5px] text-orange-700">
                {transaction.expiresAt
                  ? `Selesaikan sebelum ${formatDate(transaction.expiresAt)}`
                  : "Selesaikan pembayaran untuk memproses pesanan."}
              </p>
            </div>
            <span className="shrink-0 rounded-xl bg-orange-600 px-3 py-2 text-[11px] font-bold text-white">
              Bayar
            </span>
          </Link>
        ) : null}

        <section
          className={cn(
            "relative overflow-hidden rounded-2xl p-5 text-white shadow-lg",
            isSuccess
              ? "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-600"
              : isPending
                ? "bg-gradient-to-br from-amber-500 via-amber-500 to-orange-500"
                : isAwaiting
                  ? "bg-gradient-to-br from-orange-500 via-orange-500 to-amber-600"
                  : "bg-gradient-to-br from-rose-500 via-rose-500 to-red-600"
          )}
        >
          <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/15 blur-sm" />
          <div className="pointer-events-none absolute -bottom-16 right-16 h-32 w-32 rounded-full bg-white/10 blur-xl" />
          <div className="relative flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              {isSuccess ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : isPending || isAwaiting ? (
                <Clock3 className="h-6 w-6" />
              ) : (
                <XCircle className="h-6 w-6" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">
                {isSuccess
                  ? "Transaksi berhasil"
                  : isAwaiting
                    ? "Menunggu pembayaran"
                    : isPending
                      ? "Sedang diproses"
                      : "Transaksi gagal"}
              </p>
              <p className="tabular mt-1 text-[26px] font-extrabold leading-none">
                {formatIDR(transaction.sellPrice)}
              </p>
              <p className="mt-1.5 truncate text-[10.5px] text-white/85">{transaction.productName}</p>
            </div>
          </div>
          <div className="relative mt-4 flex items-center justify-between border-t border-white/20 pt-3 text-[10px] text-white/80">
            <span>{formatDate(transaction.createdAt)}</span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" />
              {isSuccess
                ? "Dikonfirmasi provider"
                : isAwaiting
                  ? "Menunggu pembayaran"
                  : isPending
                    ? "Menunggu provider"
                    : transaction.refunded
                      ? "Dana dikembalikan"
                      : "Hubungi bantuan"}
            </span>
          </div>
        </section>

        {isPending ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
            <p className="text-[10.5px] leading-relaxed text-amber-800">
              Status dicek ke provider setiap 15 detik. Jika belum terkonfirmasi, pesanan tetap menunggu—tidak dianggap berhasil.
            </p>
            <button
              type="button"
              onClick={() => query.refetch()}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-amber-600"
              aria-label="Refresh status"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", query.isFetching && "animate-spin")} />
            </button>
          </div>
        ) : null}

        {!isSuccess && transaction.refunded ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="text-[11px] font-bold text-emerald-800">
                Dana {formatIDR(transaction.sellPrice)} telah dikembalikan
              </p>
              <p className="mt-0.5 text-[10px] text-emerald-600">
                Otomatis masuk ke saldo Wargipay Anda. Tidak ada dana yang hilang.
              </p>
            </div>
          </div>
        ) : null}

        {isToken ? (
          <section className="overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4">
            <div className="flex items-center gap-2 text-amber-700">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                <Zap className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-extrabold">Token Listrik / Stroom</p>
                <p className="text-[9.5px] text-amber-600">20 digit · masukkan ke meteran PLN</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {tokenGroups.map((group, index) => (
                <span
                  key={index}
                  className="rounded-lg border border-amber-200 bg-white py-2 text-center font-mono text-[15px] font-extrabold tracking-wider text-slate-900 shadow-sm"
                >
                  {group}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={copyToken}
              className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-[11px] font-bold text-white transition hover:bg-slate-800 active:scale-[0.99]"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Token
            </button>
            <p className="mt-2 text-center text-[9px] text-amber-600">
              Jangan bagikan token ke orang lain sebelum digunakan.
            </p>
          </section>
        ) : null}

        <section className="apk-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-[12.5px] font-extrabold text-slate-900">Rincian Transaksi</h2>
            <TransactionStatusBadge status={transaction.status} />
          </div>
          <div className="space-y-2.5 p-4 text-[11px]">
            <DetailRow label="Produk" value={transaction.productName} />
            <DetailRow label="Operator" value={operatorName(transaction.operator)} />
            <DetailRow label="Nomor / ID Tujuan" value={transaction.customerNo} mono />
            {transaction.customerName ? (
              <DetailRow label="Nama Pelanggan" value={transaction.customerName} />
            ) : null}
            {transaction.zoneId ? <DetailRow label="Zone ID" value={transaction.zoneId} /> : null}
            <DetailRow label="Metode Bayar" value={transaction.paymentMethod ?? "Saldo Wargipay"} />
            <DetailRow
              label="Provider produk"
              value={
                transaction.provider === "DIGIFLAZZ"
                  ? "Digiflazz"
                  : transaction.provider === "VIPAYMENT"
                    ? "VIP Reseller"
                    : "Manual"
              }
            />
            {transaction.adminFee > 0 ? (
              <DetailRow label="Termasuk Biaya Admin" value={formatIDR(transaction.adminFee)} />
            ) : null}
            {transaction.sn && !isToken ? (
              <DetailRow label="Serial Number" value={transaction.sn} mono />
            ) : null}
            <DetailRow
              label="Waktu"
              value={formatDate(transaction.createdAt)}
            />
            {transaction.completedAt ? (
              <DetailRow label="Selesai" value={formatDate(transaction.completedAt)} />
            ) : null}
            <div className="flex items-center justify-between gap-3 border-t border-dashed border-slate-200 pt-2.5">
              <span className="text-[11px] font-bold text-slate-700">Total Pembayaran</span>
              <span className="tabular text-[16px] font-extrabold text-blue-700">
                {formatIDR(transaction.sellPrice)}
              </span>
            </div>
            {transaction.failureReason ? (
              <div
                className={cn(
                  "flex items-start gap-2 rounded-xl px-3 py-2.5 text-[10px]",
                  isPending ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-700"
                )}
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {transaction.failureReason}
              </div>
            ) : null}
            <button
              type="button"
              onClick={() =>
                void copyToClipboard(transaction.refId).then(() =>
                  toast.success("Ref ID disalin.")
                )
              }
              className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-left"
            >
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Ref ID</p>
                <p className="mt-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                  {transaction.refId}
                </p>
              </div>
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>
        </section>

        <section className="apk-surface p-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[12.5px] font-extrabold text-slate-900">Status Transaksi</h2>
            <span className="text-[9.5px] text-slate-400">Realtime</span>
          </div>
          <div className="flex items-start">
            {[
              { label: "Dibuat", done: true, active: isPending && false },
              {
                label: "Diproses",
                done: !isPending,
                active: isPending,
              },
              {
                label: isSuccess ? "Selesai" : transaction.refunded ? "Refund" : "Gagal",
                done: !isPending,
                active: false,
                danger: !isSuccess && !isPending,
              },
            ].map((step, index) => (
              <div key={step.label} className="flex flex-1 items-start">
                <div className="flex flex-1 flex-col items-center">
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold",
                      step.danger
                        ? "bg-rose-100 text-rose-600"
                        : step.active
                          ? "bg-amber-100 text-amber-600 ring-4 ring-amber-50"
                          : step.done
                            ? "bg-emerald-100 text-emerald-600"
                            : "bg-slate-100 text-slate-400"
                    )}
                  >
                    {step.danger ? (
                      <XCircle className="h-3.5 w-3.5" />
                    ) : step.active ? (
                      <Clock3 className="h-3.5 w-3.5" />
                    ) : step.done ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="mt-1.5 text-[9px] font-semibold text-slate-500">{step.label}</span>
                </div>
                {index < 2 ? (
                  <span
                    className={cn(
                      "mt-3.5 h-[2px] flex-1 rounded-full",
                      step.done ? "bg-emerald-200" : "bg-slate-100"
                    )}
                  />
                ) : null}
              </div>
            ))}
          </div>
        </section>

        {isSuccess ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[14px] font-extrabold text-slate-900">Struk Agen Wargipay</h2>
                <p className="text-[10px] text-slate-500">
                  Edit harga jual ke pembeli sebelum mengunduh.
                </p>
              </div>
              <Sparkles className="h-4 w-4 text-amber-400" />
            </div>

            <div className="apk-surface space-y-3 p-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-700">
                  Harga jual ke pembeli
                </label>
                <div className="mt-1.5 flex gap-2">
                  <Input
                    inputMode="numeric"
                    value={priceInput}
                    onChange={(event) => setPriceInput(event.target.value.replace(/\D/g, ""))}
                    className="h-11 text-[15px] font-bold tabular"
                  />
                  <div className="flex shrink-0 items-center rounded-xl bg-slate-100 px-3 text-[10px] font-bold text-slate-500">
                    {formatIDR(price)}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    {[1000, 2000, 3000, 5000].map((increment) => (
                      <button
                        key={increment}
                        type="button"
                        onClick={() =>
                          setPriceInput(String((Number(priceInput || 0) || 0) + increment))
                        }
                        className="rounded-lg bg-slate-100 px-2 py-1 text-[9.5px] font-bold text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                      >
                        +{formatNumber(increment)}
                      </button>
                    ))}
                  </div>
                  <p
                    className={cn(
                      "text-[9.5px] font-bold",
                      margin >= 0 ? "text-emerald-600" : "text-rose-600"
                    )}
                  >
                    Margin {formatIDR(margin)}
                  </p>
                </div>
              </div>

              <ReceiptPreview
                ref={receiptRef}
                transaction={transaction}
                price={validPrice ? price : transaction.sellPrice}
                agentName={agentName}
              />

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="brand"
                  className="h-11"
                  onClick={handleDownload}
                  loading={exporting === "download"}
                  disabled={!validPrice || savePrice.isPending}
                >
                  <Download className="h-4 w-4" />
                  Unduh PNG
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={handlePrint}
                  loading={exporting === "print"}
                  disabled={!validPrice || savePrice.isPending}
                >
                  <Printer className="h-4 w-4" />
                  Cetak 58mm
                </Button>
                <Button
                  variant="outline"
                  className="col-span-2 h-10"
                  onClick={handleShare}
                  loading={exporting === "share"}
                  disabled={!validPrice || savePrice.isPending}
                >
                  <Share2 className="h-4 w-4" />
                  Bagikan ke WhatsApp
                </Button>
              </div>
              <p className="text-center text-[9px] leading-relaxed text-slate-400">
                Struk yang diunduh adalah gambar PNG resolusi tinggi. Untuk printer Bluetooth thermal,
                pilih ukuran kertas 58mm.
              </p>
            </div>
          </section>
        ) : null}

        <div className="grid grid-cols-2 gap-2 pb-2">
          <Button asChild variant="outline" className="h-11">
            <Link href={categoryHref[transaction.productType] ?? "/dashboard"}>
              Beli Lagi <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          {whatsappUrl(
            `Halo CS Wargipay, saya butuh bantuan untuk transaksi ${transaction.refId}.`
          ) ? (
            <Button asChild variant="secondary" className="h-11">
              <a
                href={
                  whatsappUrl(
                    `Halo CS Wargipay, saya butuh bantuan untuk transaksi ${transaction.refId}.`
                  ) as string
                }
                target="_blank"
                rel="noreferrer"
              >
                <HelpCircle className="h-4 w-4" />
                Hubungi CS
              </a>
            </Button>
          ) : null}
        </div>

        <div className="flex items-center justify-center gap-1.5 pb-2 text-[9px] text-slate-400">
          <ShieldCheck className="h-3 w-3" />
          Transaksi tercatat aman di sistem Wargipay
            {query.isFetching && isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        </div>
      </main>
    </div>
  );
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className={cn("text-right font-semibold text-slate-800", mono && "font-mono text-[10.5px]")}>
        {value}
      </span>
    </div>
  );
}
