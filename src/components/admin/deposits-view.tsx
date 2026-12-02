"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownToLine,
  Banknote,
  CheckCircle2,
  Clock3,
  Eye,
  Landmark,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { DepositDTO, Paginated } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { DepositStatusBadge } from "@/components/status-badge";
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
import { DEPOSIT_METHOD_LABELS } from "@/lib/constants";
import { formatDate, formatIDR, initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

type DepositsResponse = Paginated<DepositDTO> & {
  summary: { pendingCount: number; pendingValue: number };
};

export function AdminDepositsView() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("PENDING");
  const [method, setMethod] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<DepositDTO | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["admin-deposits", status, method, search, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "15" });
      if (status !== "ALL") params.set("status", status);
      if (method !== "ALL") params.set("method", method);
      if (search) params.set("search", search);
      return api.get<DepositsResponse>(`/api/admin/deposits?${params.toString()}`);
    },
    placeholderData: (previous) => previous,
  });

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["admin-deposits"] });
    queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  }

  const items = query.data?.items ?? [];
  const summary = query.data?.summary;

  return (
    <div>
      <AdminPageHeading
        title="Validasi Deposit"
        description="Setujui transfer manual untuk menambah saldo user secara otomatis dan aman."
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
            <Clock3 className="h-3.5 w-3.5 text-amber-600" />
            <div>
              <p className="text-[8px] font-bold uppercase tracking-wider text-amber-500">Antrean</p>
              <p className="text-[11px] font-extrabold text-amber-800">
                {summary?.pendingCount ?? 0} deposit · {formatIDR(summary?.pendingValue ?? 0)}
              </p>
            </div>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Clock3 className="h-4 w-4" /></span>
          <div>
            <p className="text-[8.5px] uppercase tracking-wider text-slate-400">Menunggu Validasi</p>
            <p className="text-[15px] font-extrabold text-slate-900">{summary?.pendingCount ?? 0}</p>
          </div>
        </div>
        <div className="surface-card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Banknote className="h-4 w-4" /></span>
          <div>
            <p className="text-[8.5px] uppercase tracking-wider text-slate-400">Nilai Pending</p>
            <p className="text-[15px] font-extrabold text-slate-900">{formatIDR(summary?.pendingValue ?? 0)}</p>
          </div>
        </div>
        <div className="surface-card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><ArrowDownToLine className="h-4 w-4" /></span>
          <div>
            <p className="text-[8.5px] uppercase tracking-wider text-slate-400">Data Ditampilkan</p>
            <p className="text-[15px] font-extrabold text-slate-900">{query.data?.total ?? 0}</p>
          </div>
        </div>
      </div>

      <div className="surface-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_170px_190px]">
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Cari ref deposit, nama, atau nomor user…"
            leadingIcon={<Search className="h-4 w-4" />}
            className="h-10"
          />
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="PENDING">Menunggu</option>
            <option value="ALL">Semua Status</option>
            <option value="SUCCESS">Berhasil</option>
            <option value="FAILED">Gagal</option>
            <option value="EXPIRED">Kedaluwarsa</option>
          </Select>
          <Select value={method} onChange={(event) => { setMethod(event.target.value); setPage(1); }}>
            <option value="ALL">Semua Metode</option>
            {Object.entries(DEPOSIT_METHOD_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-[11px] font-extrabold text-slate-800">Antrean Deposit</h2>
            <p className="text-[8.5px] text-slate-400">Tombol setujui mengunci baris deposit sebelum menambah saldo.</p>
          </div>
          {query.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> : null}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[900px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5">Ref / User</th>
                <th className="px-3 py-2.5">Metode</th>
                <th className="px-3 py-2.5 text-right">Nominal</th>
                <th className="px-3 py-2.5 text-right">Total Transfer</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Dibuat</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {query.isLoading
                ? Array.from({ length: 7 }).map((_, index) => (
                    <tr key={index}><td colSpan={7} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                  ))
                : items.map((deposit) => (
                    <tr key={deposit.id} className="text-[10px] transition hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <p className="font-mono text-[9px] font-semibold text-slate-700">{deposit.refId}</p>
                        <Link href={`/admin/users/${deposit.userId}`} className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-500 hover:text-blue-600">
                          <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-slate-100 text-[6px] font-bold text-slate-500">
                            {initials(deposit.userName ?? "U")}
                          </span>
                          {deposit.userName} · {deposit.userPhone}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-[9px] font-semibold text-slate-600">{DEPOSIT_METHOD_LABELS[deposit.method] ?? deposit.method}</td>
                      <td className="tabular px-3 py-2.5 text-right text-[9.5px] text-slate-600">{formatIDR(deposit.amount)}</td>
                      <td className="tabular px-3 py-2.5 text-right">
                        <p className="text-[10px] font-extrabold text-slate-800">{formatIDR(deposit.totalAmount)}</p>
                        {deposit.uniqueCode > 0 ? <p className="text-[8px] text-amber-600">kode {deposit.uniqueCode}</p> : null}
                      </td>
                      <td className="px-3 py-2.5"><DepositStatusBadge status={deposit.status} /></td>
                      <td className="px-3 py-2.5 text-[8.5px] text-slate-400">{formatDate(deposit.createdAt, { short: true })}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant={deposit.status === "PENDING" ? "default" : "outline"} size="sm" className="h-7 px-2 text-[9px]" onClick={() => setSelected(deposit)}>
                          <Eye className="h-3 w-3" /> {deposit.status === "PENDING" ? "Review" : "Lihat"}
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
            : items.map((deposit) => (
                <button key={deposit.id} type="button" onClick={() => setSelected(deposit)} className="flex w-full items-center gap-2.5 p-3.5 text-left transition hover:bg-slate-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Landmark className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10.5px] font-bold text-slate-800">{deposit.userName}</p>
                      <DepositStatusBadge status={deposit.status} className="px-1.5 py-0 text-[8px]" />
                    </div>
                    <p className="font-mono text-[8px] text-slate-400">{deposit.refId}</p>
                    <p className="text-[8.5px] text-slate-500">{DEPOSIT_METHOD_LABELS[deposit.method]} · {formatDate(deposit.createdAt, { short: true })}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-[11px] font-extrabold text-slate-800">{formatIDR(deposit.totalAmount)}</p>
                    {deposit.uniqueCode > 0 ? <p className="text-[8px] text-amber-600">kode {deposit.uniqueCode}</p> : null}
                  </div>
                </button>
              ))}
        </div>

        {!query.isLoading && items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-500"><CheckCircle2 className="h-5 w-5" /></span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Tidak ada deposit di antrean</p>
            <p className="mt-1 text-[10.5px] text-slate-500">
              {status === "PENDING" ? "Semua deposit sudah diproses. Kerja bagus!" : "Coba ubah filter status."}
            </p>
          </div>
        ) : null}

        {query.data ? (
          <AdminPagination page={query.data.page} totalPages={query.data.totalPages} total={query.data.total} limit={query.data.limit} onPageChange={setPage} />
        ) : null}
      </div>

      <DepositReviewDialog
        deposit={selected}
        onOpenChange={(open) => !open && setSelected(null)}
        onSuccess={() => { setSelected(null); refresh(); }}
      />
    </div>
  );
}

function DepositReviewDialog({
  deposit,
  onOpenChange,
  onSuccess,
}: {
  deposit: DepositDTO | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<"APPROVE" | "REJECT">("APPROVE");

  useEffect(() => {
    if (deposit) {
      setReason("");
      setError(null);
      setAction("APPROVE");
    }
  }, [deposit?.id]);

  const mutation = useMutation({
    mutationFn: () =>
      api.post(`/api/admin/deposits/${deposit?.refId}/${action === "APPROVE" ? "approve" : "reject"}`, {
        reason: reason || undefined,
      }),
    onSuccess: () => {
      toast.success(
        action === "APPROVE"
          ? `Deposit ${deposit?.refId} disetujui. Saldo user otomatis ditambahkan.`
          : `Deposit ${deposit?.refId} ditolak.`
      );
      onSuccess();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (!deposit) return null;
  const isPending = deposit.status === "PENDING";

  return (
    <Dialog open={Boolean(deposit)} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review Deposit</DialogTitle>
          <DialogDescription>
            {isPending ? "Periksa detail transfer sebelum menyetujui. Aksi tercatat di audit log." : "Deposit ini sudah diproses dan tidak dapat diubah."}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm"><Landmark className="h-4 w-4" /></span>
              <div>
                <p className="text-[11px] font-bold text-slate-800">{deposit.userName}</p>
                <p className="text-[9px] text-slate-500">{deposit.userPhone}</p>
              </div>
            </div>
            <DepositStatusBadge status={deposit.status} />
          </div>
          <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-[10px]">
            <Row label="Ref" value={deposit.refId} mono />
            <Row label="Metode" value={DEPOSIT_METHOD_LABELS[deposit.method]} />
            <Row label="Nominal" value={formatIDR(deposit.amount)} />
            <Row label="Kode unik" value={String(deposit.uniqueCode || "-")} mono />
            <Row label="Total transfer" value={formatIDR(deposit.totalAmount)} strong />
            <Row label="Dibuat" value={formatDate(deposit.createdAt)} />
            <Row label="Kedaluwarsa" value={formatDate(deposit.expiresAt)} />
          </div>
        </div>

        {deposit.instructions ? (
          <details className="rounded-xl border border-slate-200 p-3">
            <summary className="cursor-pointer text-[10px] font-bold text-slate-700">Instruksi pembayaran user</summary>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-[9px] leading-relaxed text-slate-500">{deposit.instructions}</pre>
          </details>
        ) : null}

        {isPending ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAction("APPROVE")} className={cn("flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[10.5px] font-bold transition", action === "APPROVE" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-500")}>
                <ShieldCheck className="h-3.5 w-3.5" /> Setujui Deposit
              </button>
              <button type="button" onClick={() => setAction("REJECT")} className={cn("flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[10.5px] font-bold transition", action === "REJECT" ? "border-rose-500 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-500")}>
                <XCircle className="h-3.5 w-3.5" /> Tolak Deposit
              </button>
            </div>

            <div className="space-y-1.5">
              <Label>Catatan {action === "REJECT" ? <span className="text-rose-500">(wajib)</span> : <span className="font-normal text-slate-400">(opsional)</span>}</Label>
              <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder={action === "APPROVE" ? "Contoh: Transfer sesuai nominal unik." : "Contoh: Bukti transfer tidak valid."} />
            </div>

            {action === "APPROVE" ? (
              <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[10px] leading-relaxed text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Saldo user akan bertambah {formatIDR(deposit.totalAmount)} secara atomik. Deposit row dikunci untuk mencegah double credit.
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[10px] leading-relaxed text-rose-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Deposit ditolak tidak menambah saldo. Pastikan alasan jelas untuk audit.
              </div>
            )}

            {error ? <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-[10.5px] text-rose-700">{error}</div> : null}

            <DialogFooter>
              <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Batal</Button>
              <Button
                variant={action === "APPROVE" ? "success" : "destructive"}
                loading={mutation.isPending}
                onClick={() => {
                  setError(null);
                  if (action === "REJECT" && reason.trim().length < 5) {
                    setError("Alasan penolakan wajib diisi minimal 5 karakter.");
                    return;
                  }
                  mutation.mutate();
                }}
              >
                {action === "APPROVE" ? <><CheckCircle2 className="h-4 w-4" /> Setujui & Tambah Saldo</> : <><XCircle className="h-4 w-4" /> Tolak Deposit</>}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Tutup</Button></DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, mono, strong }: { label: string; value: string; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className={cn("text-right font-semibold text-slate-800", mono && "font-mono text-[8.5px]", strong && "text-[13px] font-extrabold text-blue-700")}>{value}</span>
    </div>
  );
}
