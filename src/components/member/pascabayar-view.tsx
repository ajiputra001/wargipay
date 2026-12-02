"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Loader2,
  ReceiptText,
  Search,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useProducts } from "@/hooks/use-categories";
import { useSession, useWallet } from "@/hooks/use-session";
import { api, getErrorMessage } from "@/lib/client-api";
import { cn, formatIDR } from "@/lib/utils";
import type { ProductDTO } from "@/types/api";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckoutDialog } from "@/components/member/checkout-dialog";
import { MemberEmptyState } from "@/components/member/member-empty-state";

type BillInquiry = {
  kind: "PASCABAYAR";
  productId: string;
  productName: string;
  customerNo: string;
  customerName: string;
  billAmount: number;
  adminFee: number;
  markupAmount: number;
  totalAmount: number;
  period: string;
  biller: string;
  inquiryToken: string;
};

const billerMeta: Record<string, { icon: LucideIcon; bg: string; color: string; short: string }> = {
  PLN_PASCABAYAR: { icon: Zap, bg: "bg-amber-50", color: "text-amber-600", short: "PLN" },
  PDAM: { icon: Droplets, bg: "bg-cyan-50", color: "text-cyan-600", short: "PDAM" },
  BPJS: { icon: HeartPulse, bg: "bg-emerald-50", color: "text-emerald-600", short: "BPJS" },
  INTERNET: { icon: Wifi, bg: "bg-blue-50", color: "text-blue-600", short: "NET" },
  TV: { icon: Wifi, bg: "bg-violet-50", color: "text-violet-600", short: "TV" },
};

export function PascabayarView({
  category = "pascabayar",
  initialBalance,
  initialPinSet,
}: {
  category?: string;
  initialBalance: number;
  initialPinSet: boolean;
}) {
  const session = useSession();
  const wallet = useWallet();
  const products = useProducts({ category });
  const [selected, setSelected] = useState<ProductDTO | null>(null);
  const [customerNo, setCustomerNo] = useState("");
  const [inquiry, setInquiry] = useState<BillInquiry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const balance = wallet.data?.balance ?? initialBalance;
  const pinSet = session.data?.pinSet ?? initialPinSet;

  const inquiryMutation = useMutation({
    mutationFn: () =>
      api.post<BillInquiry>("/api/inquiry/pascabayar", {
        customerNo,
        productId: selected?.id,
      }),
    onSuccess: (data) => {
      setInquiry(data);
      setError(null);
      toast.success("Tagihan ditemukan", { description: `Total ${formatIDR(data.totalAmount)}` });
    },
    onError: (err) => {
      setInquiry(null);
      setError(getErrorMessage(err));
    },
  });

  function chooseBiller(product: ProductDTO) {
    setSelected(product);
    setCustomerNo("");
    setInquiry(null);
    setError(null);
  }

  const list = products.data ?? [];

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Pembayaran Tagihan"
        subtitle="Pascabayar · 2 langkah aman"
        backHref="/dashboard"
        right={
          <div className="flex h-9 items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-700">
            <ReceiptText className="h-3.5 w-3.5" />
            Pascabayar
          </div>
        }
      />

      <main className="mx-auto max-w-5xl space-y-5 p-4 sm:px-6 lg:px-8">
        <section className="relative overflow-hidden rounded-2xl bg-slate-900 p-4 text-white shadow-lg shadow-slate-900/10">
          <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-emerald-400/20 blur-2xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
              <ReceiptText className="h-5 w-5 text-emerald-300" />
            </span>
            <div>
              <p className="text-[13px] font-extrabold">Cek dulu, bayar kemudian</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-300">
                Sistem melakukan inquiry tagihan ke biller. Nominal final baru ditampilkan setelah
                tagihan ditemukan, lalu bayar dengan PIN.
              </p>
            </div>
          </div>
          <div className="relative mt-3 flex items-center gap-3 text-[9px] font-semibold text-slate-400">
            <span className="flex items-center gap-1 text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> 1. Pilih biller
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" /> 2. Cek tagihan
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" /> 3. Bayar
            </span>
          </div>
        </section>

        <section className="space-y-2.5">
          <div>
            <h2 className="text-[14px] font-extrabold text-slate-900">Pilih Layanan</h2>
            <p className="text-[10.5px] text-slate-500">Tagihan resmi langsung dari biller.</p>
          </div>

          {products.isLoading ? (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-[82px] rounded-2xl" />
              ))}
            </div>
          ) : products.isError ? (
            <MemberEmptyState
              title="Daftar tagihan belum dapat dimuat"
              description="Periksa koneksi, lalu coba muat ulang daftar biller."
              retry={() => void products.refetch()}
              busy={products.isFetching}
            />
          ) : list.length === 0 ? (
            <MemberEmptyState
              title="Layanan pascabayar belum tersedia"
              description="Belum ada biller aktif yang dapat dipilih saat ini. Coba lagi nanti atau hubungi admin jika seharusnya sudah tersedia."
              icon={ReceiptText}
              retry={() => void products.refetch()}
              busy={products.isFetching}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {list.map((product) => {
                const meta = billerMeta[product.type] ?? {
                  icon: ReceiptText,
                  bg: "bg-slate-100",
                  color: "text-slate-600",
                  short: "BILL",
                };
                const Icon = meta.icon;
                const active = selected?.id === product.id;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => chooseBiller(product)}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-card",
                      active ? "border-blue-500 ring-2 ring-blue-500/10" : "border-slate-200/80"
                    )}
                  >
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", meta.bg, meta.color)}>
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-[11.5px] font-bold leading-snug text-slate-800">
                        {product.name}
                      </p>
                      <p className="mt-0.5 text-[9.5px] text-slate-500">
                        Biaya admin {formatIDR(product.adminFee)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {selected ? (
          <section className="apk-surface animate-slide-up space-y-3 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {(() => {
                  const meta = billerMeta[selected.type] ?? {
                    icon: ReceiptText,
                    bg: "bg-slate-100",
                    color: "text-slate-600",
                    short: "BILL",
                  };
                  const Icon = meta.icon;
                  return (
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", meta.bg, meta.color)}>
                      <Icon className="h-4 w-4" />
                    </span>
                  );
                })()}
                <div>
                  <p className="text-[12px] font-bold text-slate-900">{selected.name}</p>
                  <p className="text-[10px] text-slate-500">Masukkan nomor pelanggan</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setInquiry(null);
                  setCustomerNo("");
                  setError(null);
                }}
                className="text-[10.5px] font-bold text-blue-600"
              >
                Ganti
              </button>
            </div>

            <div className="flex gap-2">
              <Input
                inputMode="numeric"
                placeholder="Nomor pelanggan / ID"
                value={customerNo}
                onChange={(event) => {
                  setCustomerNo(event.target.value.replace(/[^0-9A-Za-z]/g, "").slice(0, 24));
                  setInquiry(null);
                  setError(null);
                }}
                className="h-12 text-[14px] font-semibold tracking-wide"
              />
              <Button
                type="button"
                className="h-12 shrink-0"
                onClick={() => inquiryMutation.mutate()}
                disabled={customerNo.length < 6 || inquiryMutation.isPending}
              >
                {inquiryMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Cek Tagihan
              </Button>
            </div>

            {error ? (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {error}
              </div>
            ) : null}

            {inquiry ? (
              <div className="animate-slide-up overflow-hidden rounded-2xl border border-emerald-100">
                <div className="flex items-center justify-between bg-emerald-50 px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Tagihan ditemukan
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-emerald-600">
                    {inquiry.period}
                  </span>
                </div>
                <div className="space-y-2 bg-white p-3.5">
                  <div className="flex justify-between gap-3 text-[11px]">
                    <span className="text-slate-500">Nama pelanggan</span>
                    <span className="text-right font-bold text-slate-800">{inquiry.customerName}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-[11px]">
                    <span className="text-slate-500">Nomor pelanggan</span>
                    <span className="font-semibold text-slate-800">{inquiry.customerNo}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-[11px]">
                    <span className="text-slate-500">Tagihan pokok</span>
                    <span className="font-semibold text-slate-800">{formatIDR(inquiry.billAmount)}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-[11px]">
                    <span className="text-slate-500">Biaya admin & layanan</span>
                    <span className="font-semibold text-slate-800">
                      {formatIDR(inquiry.adminFee + inquiry.markupAmount)}
                    </span>
                  </div>
                  <div className="dashed-line flex justify-between gap-3 pt-2.5">
                    <span className="text-[12px] font-bold text-slate-700">Total bayar</span>
                    <span className="tabular text-[16px] font-extrabold text-blue-700">
                      {formatIDR(inquiry.totalAmount)}
                    </span>
                  </div>
                  <Button
                    variant="brand"
                    className="mt-1 h-11 w-full"
                    onClick={() => setCheckoutOpen(true)}
                  >
                    Bayar Sekarang
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <p className="text-center text-[9px] text-slate-400">
                    Saldo Wargipay: {formatIDR(balance)} · verifikasi PIN diperlukan
                  </p>
                </div>
              </div>
            ) : null}
          </section>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-8 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ReceiptText className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Pilih layanan tagihan</p>
            <p className="mt-1 text-[10.5px] text-slate-500">
              Listrik, air, BPJS, atau internet & TV kabel.
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-3 text-[9.5px] leading-relaxed text-slate-500">
          <strong className="text-slate-700">Catatan:</strong> pastikan nomor pelanggan benar. Tagihan
          yang sudah dibayar tidak dapat dibatalkan. Jika transaksi gagal, saldo dikembalikan otomatis.
        </div>
      </main>

      <CheckoutDialog
        product={selected}
        customerNo={inquiry?.customerNo ?? customerNo}
        inquiryToken={inquiry?.inquiryToken}
        customerName={inquiry?.customerName ?? null}
        balance={balance}
        pinSet={pinSet}
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        priceOverride={inquiry?.totalAmount}
      />
    </div>
  );
}
