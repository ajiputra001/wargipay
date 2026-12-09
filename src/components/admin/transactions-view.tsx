"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Eye,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { Paginated, TransactionDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { TransactionStatusBadge } from "@/components/status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatIDR, initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

type TransactionsResponse = Paginated<TransactionDTO> & {
  summary: { statusCounts: Record<string, number>; pendingValue: number };
};

const typeLabels: Record<string, string> = {
  PULSA: "Pulsa",
  DATA: "Paket Data",
  MASA_AKTIF: "Masa Aktif",
  PLN_TOKEN: "Token PLN",
  E_WALLET: "E-Wallet",
  GAME: "Game",
  VOUCHER: "Voucher",
  PLN_PASCABAYAR: "PLN Pascabayar",
  PDAM: "PDAM",
  BPJS: "BPJS",
  INTERNET: "Internet",
  TV: "TV",
  PBB: "PBB / Pajak",
  GAS: "Gas Negara",
  MULTIFINANCE: "Multifinance",
};

export function AdminTransactionsView() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TransactionDTO | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const reconcile = useMutation({
    mutationFn: () => api.post<{ message: string }>("/api/admin/transactions/reconcile"),
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const query = useQuery({
    queryKey: ["admin-transactions", status, type, search, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "15" });
      if (status !== "ALL") params.set("status", status);
      if (type !== "ALL") params.set("type", type);
      if (search) params.set("search", search);
      return api.get<TransactionsResponse>(`/api/admin/transactions?${params.toString()}`);
    },
    placeholderData: (previous) => previous,
  });

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  }

  const items = query.data?.items ?? [];
  const counts = query.data?.summary.statusCounts ?? {};

  return (
    <div>
      <AdminPageHeading
        title="Monitoring Transaksi H2H"
        description="Pantau seluruh transaksi user. Retry transaksi gantung atau kembalikan dana secara manual."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              loading={reconcile.isPending}
              onClick={() => reconcile.mutate()}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Cek Status Pending
            </Button>
            <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2">
              <Clock3 className="h-3.5 w-3.5 text-blue-600" />
              <div>
                <p className="text-[8px] font-bold uppercase tracking-wider text-blue-500">Nilai Pending</p>
                <p className="text-[11px] font-extrabold text-blue-800">{formatIDR(query.data?.summary.pendingValue ?? 0)}</p>
              </div>
            </div>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Menunggu", value: counts.PENDING ?? 0, icon: Clock3, bg: "bg-amber-50 text-amber-600" },
          { label: "Berhasil", value: counts.SUCCESS ?? 0, icon: CheckCircle2, bg: "bg-emerald-50 text-emerald-600" },
          { label: "Gagal", value: counts.FAILED ?? 0, icon: XCircle, bg: "bg-rose-50 text-rose-600" },
          { label: "Refund", value: counts.REFUNDED ?? 0, icon: RotateCcw, bg: "bg-slate-100 text-slate-600" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="surface-card flex items-center gap-3 p-4">
              <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", item.bg)}><Icon className="h-4 w-4" /></span>
              <div>
                <p className="text-[8.5px] uppercase tracking-wider text-slate-400">{item.label}</p>
                <p className="text-[16px] font-extrabold text-slate-900">{item.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="surface-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_170px_180px]">
          <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Cari Ref ID, produk, tujuan, user…" leadingIcon={<Search className="h-4 w-4" />} className="h-10" />
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="ALL">Semua Status</option>
            <option value="AWAITING_PAYMENT">Belum dibayar</option>
            <option value="PENDING">Menunggu</option>
            <option value="SUCCESS">Berhasil</option>
            <option value="FAILED">Gagal</option>
            <option value="REFUNDED">Refund</option>
          </Select>
          <Select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}>
            <option value="ALL">Semua Tipe</option>
            {Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-[11px] font-extrabold text-slate-800">Semua Transaksi</h2>
            <p className="text-[8.5px] text-slate-400">{query.data?.total ?? 0} transaksi · auto-refund aktif untuk kegagalan provider</p>
          </div>
          {query.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> : null}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5">Ref / User</th>
                <th className="px-3 py-2.5">Produk</th>
                <th className="px-3 py-2.5">Tujuan</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-right">Profit</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {query.isLoading
                ? Array.from({ length: 8 }).map((_, index) => (
                    <tr key={index}><td colSpan={7} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                  ))
                : items.map((tx) => (
                    <tr key={tx.id} className="text-[10px] transition hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <p className="font-mono text-[8.5px] font-semibold text-slate-600">{tx.refId}</p>
                        <Link href={`/admin/users/${tx.user?.id}`} className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-500 hover:text-blue-600">
                          <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-slate-100 text-[6px] font-bold">{initials(tx.user?.name ?? "U")}</span>
                          {tx.user?.name}
                        </Link>
                      </td>
                      <td className="max-w-[160px] px-3 py-2.5">
                        <p className="truncate text-[9.5px] font-semibold text-slate-700">{tx.productName}</p>
                        <p className="text-[8px] text-slate-400">{typeLabels[tx.productType] ?? tx.productType}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[8.5px] text-slate-500">{tx.customerNo}</td>
                      <td className="tabular px-3 py-2.5 text-right text-[9.5px] font-bold text-slate-800">{formatIDR(tx.sellPrice)}</td>
                      <td className={cn("tabular px-3 py-2.5 text-right text-[9px] font-semibold", (tx.profit ?? 0) >= 0 ? "text-emerald-600" : "text-rose-600")}>
                        {tx.profit !== undefined ? formatIDR(tx.profit) : "-"}
                      </td>
                      <td className="px-3 py-2.5"><TransactionStatusBadge status={tx.status} /></td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[9px]" onClick={() => setSelected(tx)}>
                          <Eye className="h-3 w-3" /> {tx.status === "PENDING" ? "Kelola" : "Detail"}
                        </Button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-slate-100 md:hidden">
          {query.isLoading
            ? Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="p-3"><Skeleton className="h-20 w-full" /></div>
              ))
            : items.map((tx) => (
                <button key={tx.id} type="button" onClick={() => setSelected(tx)} className="flex w-full items-start gap-2.5 p-3.5 text-left transition hover:bg-slate-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Wallet className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[10.5px] font-bold text-slate-800">{tx.productName}</p>
                      <TransactionStatusBadge status={tx.status} className="shrink-0 px-1.5 py-0 text-[7.5px]" />
                    </div>
                    <p className="font-mono text-[8px] text-slate-400">{tx.refId}</p>
                    <p className="text-[8.5px] text-slate-500">{tx.user?.name} · {formatDate(tx.createdAt, { short: true })}</p>
                  </div>
                  <p className="tabular shrink-0 text-[10.5px] font-extrabold text-slate-800">{formatIDR(tx.sellPrice)}</p>
                </button>
              ))}
        </div>

        {!query.isLoading && items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Search className="h-5 w-5" /></span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Tidak ada transaksi</p>
            <p className="mt-1 text-[10.5px] text-slate-500">Coba ubah filter atau kata kunci pencarian.</p>
          </div>
        ) : null}

        {query.data ? (
          <AdminPagination page={query.data.page} totalPages={query.data.totalPages} total={query.data.total} limit={query.data.limit} onPageChange={setPage} />
        ) : null}
      </div>

      <TransactionControlDialog transaction={selected} onOpenChange={(open) => !open && setSelected(null)} onSuccess={() => { setSelected(null); refresh(); }} />
    </div>
  );
}

function TransactionControlDialog({
  transaction,
  onOpenChange,
  onSuccess,
}: {
  transaction: TransactionDTO | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [action, setAction] = useState<"RETRY" | "REFUND">("RETRY");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (transaction) {
      setAction("RETRY");
      setReason("");
      setError(null);
    }
  }, [transaction?.id]);

  const mutation = useMutation({
    mutationFn: () =>
      api.post<TransactionDTO>(`/api/admin/transactions/${transaction?.refId}/action`, { action, reason }),
    onSuccess: (updated) => {
      if (action === "RETRY") {
        toast.success(
          updated.status === "SUCCESS"
            ? "Transaksi berhasil disinkronkan sebagai SUCCESS."
            : updated.status === "FAILED"
              ? "Provider menyatakan transaksi gagal. Dana otomatis direfund."
              : "Transaksi masih pending di provider."
        );
      } else {
        toast.success("Dana transaksi berhasil direfund ke saldo user.");
      }
      onSuccess();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (!transaction) return null;
  const isPending = transaction.status === "PENDING";

  return (
    <Dialog open={Boolean(transaction)} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Kontrol Transaksi</DialogTitle>
          <DialogDescription>
            {isPending ? "Transaksi gantung dapat di-retry ke provider atau direfund manual." : "Transaksi final. Detail lengkap untuk keperluan audit dan CS."}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11.5px] font-bold text-slate-900">{transaction.productName}</p>
              <p className="font-mono text-[8.5px] text-slate-400">{transaction.refId}</p>
            </div>
            <TransactionStatusBadge status={transaction.status} />
          </div>
          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[10px]">
            <Row label="User" value={transaction.user?.name ?? "-"} />
            <Row label="Nomor tujuan" value={transaction.customerNo} mono />
            {transaction.customerName ? <Row label="Nama pelanggan" value={transaction.customerName} /> : null}
            {transaction.zoneId ? <Row label="Zone ID" value={transaction.zoneId} /> : null}
            <Row label="Dibuat" value={formatDate(transaction.createdAt)} />
            <Row label="Provider" value={transaction.provider} />
            {transaction.providerRef ? <Row label="Provider Ref" value={transaction.providerRef} mono /> : null}
            {transaction.sn ? <Row label="SN / Token" value={transaction.sn} mono /> : null}
            <Row label="Total bayar" value={formatIDR(transaction.sellPrice)} strong />
            {transaction.profit !== undefined ? <Row label="Profit" value={formatIDR(transaction.profit)} /> : null}
            {transaction.refunded ? <Row label="Refund" value="Sudah direfund" /> : null}
          </div>
          {transaction.failureReason ? (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[9px] text-rose-700">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {transaction.failureReason}
            </div>
          ) : null}
        </div>

        {isPending ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAction("RETRY")} className={cn("flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[10.5px] font-bold transition", action === "RETRY" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500")}>
                <RefreshCw className="h-3.5 w-3.5" /> Manual Retry
              </button>
              <button type="button" onClick={() => setAction("REFUND")} className={cn("flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[10.5px] font-bold transition", action === "REFUND" ? "border-rose-500 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-500")}>
                <RotateCcw className="h-3.5 w-3.5" /> Force Refund
              </button>
            </div>

            <div className="space-y-1.5">
              <Label>Alasan tindakan (wajib)</Label>
              <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder={action === "RETRY" ? "Contoh: Sinkronisasi status provider karena callback tidak masuk." : "Contoh: Transaksi gantung > 1 jam, dana dikembalikan ke user."} />
            </div>

            <div className={cn("flex items-start gap-2 rounded-xl px-3 py-2.5 text-[10px] leading-relaxed", action === "RETRY" ? "bg-blue-50 text-blue-700" : "bg-rose-50 text-rose-700")}>
              {action === "RETRY" ? <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              {action === "RETRY"
                ? "Status provider akan dicek ulang. Jika sukses, SN disimpan. Jika gagal, refund otomatis dijalankan."
                : `Saldo ${formatIDR(transaction.sellPrice)} akan dikembalikan ke user. Aksi ini tercatat di audit log.`}
            </div>

            {error ? <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-[10.5px] text-rose-700">{error}</div> : null}

            <DialogFooter>
              <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Batal</Button>
              <Button
                variant={action === "RETRY" ? "default" : "destructive"}
                loading={mutation.isPending}
                onClick={() => {
                  setError(null);
                  if (reason.trim().length < 5) {
                    setError("Alasan wajib diisi minimal 5 karakter.");
                    return;
                  }
                  mutation.mutate();
                }}
              >
                {action === "RETRY" ? <><RefreshCw className="h-4 w-4" /> Retry Sekarang</> : <><RotateCcw className="h-4 w-4" /> Refund Sekarang</>}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <div className="space-y-2">
            {transaction.status === "FAILED" && transaction.refunded ? (
              <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2.5 text-[10px] text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Dana sudah dikembalikan otomatis ke user.
              </div>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Tutup</Button>
              {transaction.user?.id ? (
                <Button asChild variant="brand">
                  <Link href={`/admin/users/${transaction.user.id}`}>Lihat User <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              ) : null}
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, mono, strong }: { label: string; value: string; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className={cn("max-w-[65%] break-all text-right font-semibold text-slate-800", mono && "font-mono text-[8.5px]", strong && "text-[12px] font-extrabold text-blue-700")}>{value}</span>
    </div>
  );
}
