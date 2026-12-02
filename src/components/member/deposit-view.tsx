"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronRight,
  Clock3,
  Info,
  Landmark,
  Loader2,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { api, getErrorMessage } from "@/lib/client-api";
import { useWallet } from "@/hooks/use-session";
import type { DepositDTO, Paginated } from "@/types/api";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DepositItem } from "@/components/member/deposit-item";
import { DEPOSIT_METHOD_LABELS, DEPOSIT_PRESETS, MAX_DEPOSIT, MIN_DEPOSIT } from "@/lib/constants";
import { cn, formatIDR, formatNumber } from "@/lib/utils";

type DepositMethodOption = {
  id: keyof typeof DEPOSIT_METHOD_LABELS;
  group: "AUTO" | "MANUAL";
  label: string;
  short: string;
  provider: "TRIPAY" | "MANUAL";
  account: string | null;
  accountName: string | null;
  icon: string;
  note: string;
};

export function DepositView({ initialBalance }: { initialBalance: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const wallet = useWallet();
  const [amount, setAmount] = useState(100000);
  const [amountInput, setAmountInput] = useState("100000");
  const [method, setMethod] = useState<string>("QRIS");
  const [error, setError] = useState<string | null>(null);

  const methods = useQuery({
    queryKey: ["deposit-methods"],
    queryFn: () => api.get<DepositMethodOption[]>("/api/deposits/methods"),
    staleTime: 5 * 60 * 1000,
  });

  const history = useQuery({
    queryKey: ["deposits", "history"],
    queryFn: () => api.get<Paginated<DepositDTO>>("/api/deposits?limit=6"),
  });

  // QRIS aktif (belum dibayar) — dipakai untuk mencegah generate QRIS baru.
  const activeQris = useQuery({
    queryKey: ["deposits", "active-qris"],
    queryFn: () => api.get<Paginated<DepositDTO>>("/api/deposits?status=PENDING&limit=10"),
  });
  const activeDeposit = activeQris.data?.items.find(
    (item) => item.provider === "AUTOGOPAY" && item.status === "PENDING"
  );

  useEffect(() => {
    if (methods.data && !methods.data.some((item) => item.id === method)) {
      setMethod(methods.data[0]?.id ?? "QRIS");
    }
  }, [methods.data, method]);

  const selectedMethod = methods.data?.find((item) => item.id === method);
  const isManual = selectedMethod?.group === "MANUAL";
  const balance = wallet.data?.balance ?? initialBalance;

  const mutation = useMutation({
    mutationFn: () =>
      api.post<DepositDTO>("/api/deposits", {
        amount: Number(amountInput || 0),
        method,
      }),
    onSuccess: (deposit) => {
      queryClient.invalidateQueries({ queryKey: ["deposits"] });
      toast.success("Tagihan deposit dibuat", {
        description: deposit.provider === "MANUAL" ? "Transfer sesuai nominal unik." : "Selesaikan pembayaran.",
      });
      router.push(`/deposit/${deposit.refId}`);
    },
    onError: (err) => {
      setError(getErrorMessage(err));
      toast.error(getErrorMessage(err));
    },
  });

  function choosePreset(value: number) {
    setAmount(value);
    setAmountInput(String(value));
    setError(null);
  }

  function handleAmountChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 9);
    setAmountInput(digits);
    setAmount(Number(digits || 0));
    setError(null);
  }

  function submit() {
    const value = Number(amountInput || 0);
    if (value < MIN_DEPOSIT) {
      setError(`Minimal deposit ${formatIDR(MIN_DEPOSIT)}.`);
      return;
    }
    if (value > MAX_DEPOSIT) {
      setError(`Maksimal deposit ${formatIDR(MAX_DEPOSIT)} per transaksi.`);
      return;
    }
    setError(null);
    mutation.mutate();
  }

  const autoMethods = methods.data?.filter((item) => item.group === "AUTO") ?? [];
  const manualMethods = methods.data?.filter((item) => item.group === "MANUAL") ?? [];

  return (
    <div className="min-h-screen">
      <PageHeader title="Isi Saldo" subtitle="Deposit saldo Wargipay" backHref="/dashboard" />

      <main className="space-y-4 p-4">
        <section className="brand-gradient relative overflow-hidden rounded-2xl p-4 text-white">
          <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-white/10" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-[10px] font-medium text-blue-100">Saldo Wargipay saat ini</p>
              <p className="tabular mt-1 text-[22px] font-extrabold">{formatIDR(balance)}</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <div className="relative mt-3 flex items-center gap-3 border-t border-white/15 pt-2.5 text-[9.5px] text-blue-100">
            <span className="flex items-center gap-1">
              <Zap className="h-3 w-3 text-sky-200" /> Otomatis 24/7
            </span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-300" /> Aman & terenkripsi
            </span>
          </div>
        </section>

        {activeDeposit ? (
          <Link
            href={`/deposit/${activeDeposit.refId}`}
            className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
              <Clock3 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold text-amber-900">
                QRIS aktif {formatIDR(activeDeposit.totalAmount)} belum dibayar
              </p>
              <p className="text-[9.5px] leading-relaxed text-amber-700">
                Selesaikan atau batalkan dulu — jangan buat QRIS baru agar akun merchant tetap aman.
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-amber-500" />
          </Link>
        ) : null}

        <section className="apk-surface space-y-3.5 p-4">
          <div>
            <h2 className="text-[13px] font-extrabold text-slate-900">Nominal Deposit</h2>
            <p className="text-[10px] text-slate-500">Minimal {formatIDR(MIN_DEPOSIT)}</p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5">
            <div className="flex items-center gap-2">
              <span className="text-[16px] font-bold text-blue-700">Rp</span>
              <input
                inputMode="numeric"
                value={formatNumber(Number(amountInput || 0))}
                onChange={(event) => handleAmountChange(event.target.value)}
                className="tabular w-full bg-transparent text-[24px] font-extrabold tracking-tight text-slate-900 outline-none placeholder:text-slate-300"
                placeholder="0"
                aria-label="Nominal deposit"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {DEPOSIT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => choosePreset(preset)}
                className={cn(
                  "rounded-xl border px-2 py-2 text-[10.5px] font-bold transition",
                  amount === preset
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700"
                )}
              >
                {preset >= 1_000_000 ? `${preset / 1_000_000} jt` : `${preset / 1000} rb`}
              </button>
            ))}
          </div>

          <div>
            <h3 className="text-[12px] font-extrabold text-slate-900">Metode Pembayaran</h3>
            <p className="mt-0.5 text-[10px] text-slate-500">Pilih pembayaran instan atau transfer manual.</p>
          </div>

          {methods.isLoading ? (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : methods.isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[10px] text-rose-700">
              <p>Metode deposit belum dapat dimuat.</p>
              <button
                type="button"
                className="mt-2 font-bold underline"
                onClick={() => void methods.refetch()}
              >
                Coba lagi
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {autoMethods.length > 0 ? (
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-600">
                    <Zap className="h-3 w-3" /> Otomatis · saldo langsung masuk
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {autoMethods.map((item) => (
                      <MethodCard
                        key={item.id}
                        item={item}
                        selected={method === item.id}
                        onClick={() => setMethod(item.id)}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-[9.5px] leading-relaxed text-amber-800">
                  Pembayaran otomatis belum aktif. Gunakan transfer manual di bawah ini; saldo
                  ditambahkan setelah admin memvalidasi.
                </div>
              )}
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-amber-600">
                  <Landmark className="h-3 w-3" /> Transfer manual · validasi admin
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {manualMethods.map((item) => (
                    <MethodCard
                      key={item.id}
                      item={item}
                      selected={method === item.id}
                      onClick={() => setMethod(item.id)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {selectedMethod ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                <p className="text-[10px] leading-relaxed text-slate-600">{selectedMethod.note}</p>
              </div>
              {isManual ? (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-white px-2.5 py-2 text-[10px]">
                  <span className="text-slate-500">Kode unik 3 digit</span>
                  <span className="font-bold text-slate-800">Dibuat otomatis</span>
                </div>
              ) : (
                <p className="mt-2 text-[9px] text-slate-400">
                  Biaya layanan gratis. Kode unik hanya berlaku untuk transfer manual.
                </p>
              )}
            </div>
          ) : null}

          {error ? (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[10.5px] text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <Button
            variant="brand"
            className="h-12 w-full"
            onClick={submit}
            loading={mutation.isPending}
            disabled={!method || Number(amountInput || 0) <= 0}
          >
            <LockKeyhole className="h-4 w-4" />
            Buat Tagihan Deposit
            <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="flex items-center justify-center gap-1 text-center text-[9px] text-slate-400">
            <BadgeCheck className="h-3 w-3 text-emerald-500" />
            Saldo hanya masuk setelah pembayaran terverifikasi.
          </p>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-extrabold text-slate-900">Deposit Terakhir</h2>
            <span className="text-[9.5px] text-slate-400">
              {history.data?.total ?? 0} total deposit
            </span>
          </div>
          {history.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-[66px] rounded-2xl" />
              ))}
            </div>
          ) : history.isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-[10px] text-rose-700">
              Riwayat deposit gagal dimuat. <button className="font-bold underline" onClick={() => void history.refetch()}>Coba lagi</button>
            </div>
          ) : history.data && history.data.items.length > 0 ? (
            <div className="space-y-2">
              {history.data.items.map((deposit) => (
                <DepositItem key={deposit.id} deposit={deposit} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-8 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <QrCode className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[12px] font-bold text-slate-700">Belum ada deposit</p>
              <p className="mt-1 text-[10.5px] text-slate-500">
                Deposit pertama Anda akan muncul di sini.
              </p>
            </div>
          )}
        </section>

        <div className="flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-[9.5px] leading-relaxed text-amber-800">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Tips:</strong> untuk transfer manual, transfer tepat hingga 3 digit terakhir (kode
            unik) agar deposit cepat diverifikasi admin.
          </span>
        </div>
      </main>
    </div>
  );
}

function MethodCard({
  item,
  selected,
  onClick,
}: {
  item: DepositMethodOption;
  selected: boolean;
  onClick: () => void;
}) {
  const isQris = item.id === "QRIS";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-2.5 rounded-xl border bg-white p-2.5 text-left transition",
        selected
          ? "border-blue-500 ring-2 ring-blue-500/10"
          : "border-slate-200 hover:border-blue-200"
      )}
    >
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
          isQris
            ? "bg-violet-50 text-violet-600"
            : item.provider === "MANUAL"
              ? "bg-amber-50 text-amber-600"
              : "bg-blue-50 text-blue-600"
        )}
      >
        {isQris ? (
          <QrCode className="h-4 w-4" />
        ) : item.provider === "MANUAL" ? (
          <Building2 className="h-4 w-4" />
        ) : (
          <Landmark className="h-4 w-4" />
        )}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[10.5px] font-bold text-slate-800">{item.short}</p>
        <p className="truncate text-[8.5px] text-slate-500">
          {item.provider === "MANUAL" ? "Manual · 1x24 jam" : "Otomatis · instan"}
        </p>
      </div>
      {selected ? <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-blue-500" /> : null}
    </button>
  );
}
