"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, QrCode, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import type { ProductDTO, TransactionDTO } from "@/types/api";
import { ApiClientError, api, getErrorMessage } from "@/lib/client-api";
import { newCheckoutKey } from "@/lib/checkout-key";
import { cn, formatIDR } from "@/lib/utils";
import { PinDialog } from "@/components/member/pin-dialog";
import { OperatorLogo } from "@/components/operator-logo";

type AppConfig = { qrisEnabled: boolean };
type PaymentMethod = "saldo" | "qris";

export function CheckoutDialog({
  product,
  customerNo,
  zoneId,
  inquiryToken,
  customerName,
  balance,
  pinSet,
  open,
  onOpenChange,
  priceOverride,
}: {
  product: ProductDTO | null;
  customerNo: string;
  zoneId?: string;
  inquiryToken?: string;
  customerName?: string | null;
  balance: number;
  pinSet: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  priceOverride?: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [methodChoice, setMethodChoice] = useState<PaymentMethod | null>(null);
  const submitting = useRef(false);
  const intents = useRef(new Map<string, string>());

  const configQuery = useQuery({
    queryKey: ["app-config"],
    queryFn: () => api.get<AppConfig>("/api/app/config"),
    staleTime: 5 * 60_000,
    enabled: open,
  });
  const qrisEnabled = configQuery.data?.qrisEnabled === true;

  const amount = priceOverride ?? product?.price ?? 0;
  const enoughBalance = balance >= amount;
  const method = methodChoice ?? (qrisEnabled && !enoughBalance ? "qris" : "saldo");
  const intent = JSON.stringify([product?.id, customerNo, zoneId || "", inquiryToken || ""]);

  useEffect(() => {
    if (open) {
      setError(null);
      setMethodChoice(null);
    }
  }, [open, intent]);

  const mutation = useMutation({
    mutationFn: async ({ pin, idempotencyKey, payment }: { pin: string; idempotencyKey: string; payment: PaymentMethod; intent: string }) => {
      if (!product) throw new Error("Produk tidak dipilih.");
      const payload = {
        productId: product.id,
        customerNo,
        zoneId: zoneId || undefined,
        pin,
        idempotencyKey,
        inquiryToken,
      };
      return api.post<{ transaction: TransactionDTO }>(
        payment === "qris" ? "/api/transactions/direct" : "/api/transactions",
        payload
      );
    },
    onSuccess: ({ transaction }, submitted) => {
      intents.current.delete(submitted.intent);
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["session"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["deposits"] });
      onOpenChange(false);

      if (transaction.status === "AWAITING_PAYMENT") {
        toast.info("Pesanan dibuat — selesaikan pembayaran QRIS.", {
          description: "Pesanan diproses otomatis setelah pembayaran diterima.",
        });
        router.push(`/bayar/${transaction.refId}`);
        return;
      }
      if (transaction.status === "SUCCESS") {
        toast.success("Transaksi berhasil!", { description: transaction.productName });
      } else if (transaction.status === "PENDING") {
        toast.info("Transaksi sedang diproses provider.", {
          description: "Status akan diperbarui otomatis.",
        });
      } else {
        toast.error(transaction.refunded ? "Transaksi gagal. Dana telah dikembalikan ke saldo." : "Transaksi tidak berhasil.", {
          description: transaction.failureReason ?? undefined,
        });
      }
      router.push(`/riwayat/${transaction.refId}?new=1`);
    },
    onError: (err) => {
      if (!(err instanceof ApiClientError) || err.status >= 500 || err.code === "INVALID_RESPONSE") {
        setError("Hasil pengiriman belum dapat dipastikan. Cek riwayat atau coba lagi dari konfirmasi ini untuk memeriksa pesanan yang sama.");
      } else {
        setError(getErrorMessage(err));
      }
    },
    onSettled: () => { submitting.current = false; },
  });

  if (!product) return null;

  const afterBalance = balance - amount;
  const saldoDisabled = !enoughBalance;
  const paymentDisabled = !pinSet || (method === "saldo" ? saldoDisabled : !qrisEnabled);

  return (
    <PinDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Konfirmasi Pembelian"
      description="Pilih metode pembayaran, lalu masukkan PIN 6 digit."
      loading={mutation.isPending}
      error={error}
      disabled={paymentDisabled}
      submitLabel={
        method === "qris" ? `Bayar QRIS ${formatIDR(amount)}` : `Bayar ${formatIDR(amount)}`
      }
      onSubmit={(pin) => {
        if (paymentDisabled || submitting.current) return;
        const idempotencyKey = intents.current.get(intent) ?? newCheckoutKey();
        intents.current.set(intent, idempotencyKey);
        submitting.current = true;
        setMethodChoice(method);
        setError(null);
        mutation.mutate({ pin, idempotencyKey, payment: method, intent });
      }}
    >
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="flex items-center gap-3">
          <OperatorLogo operator={product.operator} size="md" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-bold text-slate-900">{product.name}</p>
            <p className="text-[10.5px] text-slate-500">
              {product.categoryName}
              {product.validity ? ` · ${product.validity}` : ""}
            </p>
          </div>
          <p className="tabular shrink-0 text-[14px] font-extrabold text-blue-700">
            {formatIDR(amount)}
          </p>
        </div>
        <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-[11px]">
          <div className="flex items-start justify-between gap-2">
            <span className="shrink-0 text-slate-500">Nomor / ID Tujuan</span>
            <span className="min-w-0 break-words text-right font-semibold text-slate-800">{customerNo}</span>
          </div>
          {customerName ? (
            <div className="flex justify-between">
              <span className="text-slate-500">Nama Pelanggan</span>
              <span className="font-semibold text-slate-800">{customerName}</span>
            </div>
          ) : null}
          {zoneId ? (
            <div className="flex justify-between">
              <span className="text-slate-500">Zone ID</span>
              <span className="font-semibold text-slate-800">{zoneId}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Metode pembayaran */}
      <div className={cn("grid gap-2", qrisEnabled && "grid-cols-2")} aria-label="Metode pembayaran">
        <button
          type="button"
          onClick={() => setMethodChoice("saldo")}
          aria-pressed={method === "saldo"}
          disabled={mutation.isPending}
          className={cn(
            "rounded-xl border px-3 py-2.5 text-left transition",
            method === "saldo"
              ? "border-blue-600 bg-blue-50"
              : "border-slate-200 bg-white hover:border-slate-300"
          )}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
            <Wallet className="h-3.5 w-3.5" /> Saldo
          </div>
          <p
            className={cn(
              "mt-0.5 text-[10px] font-medium",
              saldoDisabled ? "text-rose-600" : "text-slate-500"
            )}
          >
            {saldoDisabled ? `Kurang ${formatIDR(amount - balance)}` : formatIDR(balance)}
          </p>
        </button>

        {qrisEnabled ? (
          <button
            type="button"
            onClick={() => setMethodChoice("qris")}
            aria-pressed={method === "qris"}
            disabled={mutation.isPending}
            className={cn(
              "rounded-xl border px-3 py-2.5 text-left transition",
              method === "qris"
                ? "border-blue-600 bg-blue-50"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
              <QrCode className="h-3.5 w-3.5" /> QRIS
            </div>
            <p className="mt-0.5 text-[10px] font-medium text-emerald-600">
              Bayar langsung, tanpa top-up
            </p>
          </button>
        ) : null}
      </div>

      {method === "saldo" ? (
        <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3 text-[11px]">
          <div className="flex justify-between">
            <span className="text-slate-500">Saldo saat ini</span>
            <span className="font-semibold text-slate-800">{formatIDR(balance)}</span>
          </div>
          <div className="flex justify-between border-t border-dashed border-slate-200 pt-1.5">
            <span className="font-semibold text-slate-600">Sisa saldo setelah bayar</span>
            <span className={enoughBalance ? "font-bold text-emerald-600" : "font-bold text-rose-600"}>
              {formatIDR(afterBalance)}
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-[10.5px] leading-relaxed text-emerald-800">
          QRIS dibuat setelah PIN dikonfirmasi. Berlaku 15 menit; pesanan diproses otomatis
          setelah pembayaran dikonfirmasi oleh gateway.
        </div>
      )}

      {!pinSet ? (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            PIN transaksi belum dibuat.{" "}
            <Link href="/akun" className="font-bold underline">
              Atur PIN sekarang
            </Link>
            .
          </span>
        </div>
      ) : null}

      {method === "saldo" && !enoughBalance ? (
        <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Saldo tidak cukup.{" "}
            <Link href="/deposit" className="font-bold underline">
              Isi saldo dulu
            </Link>{" "}
            minimal {formatIDR(amount - balance)}
            {qrisEnabled ? ", atau pilih QRIS." : "."}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2.5 text-[10.5px] font-medium text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {method === "qris"
            ? "Pesanan diproses otomatis setelah pembayaran diterima"
            : "Saldo mencukupi untuk pembelian ini"}
        </div>
      )}

      <div className="flex items-center justify-center gap-1 text-[9.5px] text-slate-400">
        <ShieldCheck className="h-3 w-3" />
        Harga sesuai level akun Anda yang tersimpan.
      </div>
    </PinDialog>
  );
}
