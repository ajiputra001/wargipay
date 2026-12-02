"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Loader2, LockKeyhole, Search, ShieldCheck, UserCog } from "lucide-react";
import type { AuditLogDTO, Paginated } from "@/types/api";
import { api } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

const actions = [
  "ADJUST_BALANCE", "UPDATE_PROFILE", "UPDATE_ROLE", "SUSPEND_USER", "ACTIVATE_USER",
  "RESET_PIN", "RESET_PASSWORD", "UPDATE_PRODUCT", "CREATE_PRODUCT", "DELETE_PRODUCT",
  "TOGGLE_PRODUCT", "SYNC_PRODUCTS", "APPROVE_DEPOSIT", "REJECT_DEPOSIT",
  "RETRY_TRANSACTION", "REFUND_TRANSACTION", "UPDATE_SETTINGS",
] as const;

const actionLabels: Record<string, string> = {
  ADJUST_BALANCE: "Adjust Saldo", UPDATE_PROFILE: "Ubah Profil", UPDATE_ROLE: "Ubah Level",
  SUSPEND_USER: "Blokir User", ACTIVATE_USER: "Aktifkan User", RESET_PIN: "Reset PIN",
  RESET_PASSWORD: "Reset Password", UPDATE_PRODUCT: "Ubah Produk", CREATE_PRODUCT: "Tambah Produk",
  DELETE_PRODUCT: "Nonaktifkan Produk", TOGGLE_PRODUCT: "Toggle Produk", SYNC_PRODUCTS: "Sinkron Produk",
  APPROVE_DEPOSIT: "Setujui Deposit", REJECT_DEPOSIT: "Tolak Deposit", RETRY_TRANSACTION: "Retry Transaksi",
  REFUND_TRANSACTION: "Refund Transaksi", UPDATE_SETTINGS: "Ubah Pengaturan",
};

const actionStyle: Record<string, string> = {
  ADJUST_BALANCE: "bg-violet-50 text-violet-700", UPDATE_PROFILE: "bg-blue-50 text-blue-700",
  UPDATE_ROLE: "bg-indigo-50 text-indigo-700", SUSPEND_USER: "bg-rose-50 text-rose-700",
  ACTIVATE_USER: "bg-emerald-50 text-emerald-700", RESET_PIN: "bg-amber-50 text-amber-700",
  RESET_PASSWORD: "bg-amber-50 text-amber-700", UPDATE_PRODUCT: "bg-sky-50 text-sky-700",
  CREATE_PRODUCT: "bg-emerald-50 text-emerald-700", DELETE_PRODUCT: "bg-rose-50 text-rose-700",
  TOGGLE_PRODUCT: "bg-slate-100 text-slate-600", SYNC_PRODUCTS: "bg-cyan-50 text-cyan-700",
  APPROVE_DEPOSIT: "bg-emerald-50 text-emerald-700", REJECT_DEPOSIT: "bg-rose-50 text-rose-700",
  RETRY_TRANSACTION: "bg-blue-50 text-blue-700", REFUND_TRANSACTION: "bg-orange-50 text-orange-700",
  UPDATE_SETTINGS: "bg-slate-100 text-slate-600",
};

export function AdminAuditView() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("ALL");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["admin-audit", action, search, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (action !== "ALL") params.set("action", action);
      if (search) params.set("search", search);
      return api.get<Paginated<AuditLogDTO>>(`/api/admin/audit?${params.toString()}`);
    },
    placeholderData: (previous) => previous,
  });

  const items = query.data?.items ?? [];

  return (
    <div>
      <AdminPageHeading
        title="Admin Audit Trail"
        description="Jejak permanen setiap aksi sensitif: perubahan saldo, level, produk, keamanan, dan validasi deposit."
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Immutable audit record
          </div>
        }
      />

      <div className="mb-4 rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3">
        <div className="flex items-start gap-2">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p className="text-[10px] leading-relaxed text-blue-800">
            Setiap entri menyimpan <strong>admin_id</strong>, <strong>target_user_id</strong>,{" "}
            <strong>action</strong>, <strong>old_value</strong>, <strong>new_value</strong>,{" "}
            <strong>reason</strong>, dan waktu. Data audit tidak dapat diedit dari UI.
          </p>
        </div>
      </div>

      <div className="surface-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_220px_auto]">
          <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Cari admin, target, atau alasan…" leadingIcon={<Search className="h-4 w-4" />} className="h-10" />
          <Select value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}>
            <option value="ALL">Semua Aksi</option>
            {actions.map((value) => <option key={value} value={value}>{actionLabels[value]}</option>)}
          </Select>
          <div className="flex items-center rounded-xl bg-slate-50 px-3 text-[9.5px] font-semibold text-slate-500">
            {query.data?.total ?? 0} entri audit
          </div>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-[11px] font-extrabold text-slate-800">Riwayat Aksi Admin</h2>
            <p className="text-[8.5px] text-slate-400">Terbaru di atas · klik untuk melihat perubahan data</p>
          </div>
          {query.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> : null}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[920px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5">Waktu</th>
                <th className="px-3 py-2.5">Admin</th>
                <th className="px-3 py-2.5">Aksi</th>
                <th className="px-3 py-2.5">Target</th>
                <th className="px-3 py-2.5">Alasan</th>
                <th className="px-4 py-2.5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {query.isLoading
                ? Array.from({ length: 8 }).map((_, index) => (
                    <tr key={index}><td colSpan={6} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                  ))
                : items.map((log) => (
                    <tr key={log.id} className="align-top text-[10px] transition hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-[8.5px] text-slate-500">{formatDate(log.createdAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><UserCog className="h-3 w-3" /></span>
                          <span className="text-[9.5px] font-semibold text-slate-700">{log.adminName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[8px] font-bold", actionStyle[log.action] ?? "bg-slate-100 text-slate-600")}>
                          {actionLabels[log.action] ?? log.action}
                        </span>
                        <details className="mt-1">
                          <summary className="cursor-pointer text-[8px] font-semibold text-blue-600">Lihat data</summary>
                          <div className="mt-1 flex gap-1">
                            <pre className="max-h-24 w-1/2 overflow-auto rounded bg-slate-50 p-1.5 text-[7px] text-slate-500">{JSON.stringify(log.oldValue)}</pre>
                            <pre className="max-h-24 w-1/2 overflow-auto rounded bg-emerald-50 p-1.5 text-[7px] text-emerald-700">{JSON.stringify(log.newValue)}</pre>
                          </div>
                        </details>
                      </td>
                      <td className="px-3 py-3">
                        {log.targetUserId ? (
                          <Link href={`/admin/users/${log.targetUserId}`} className="text-[9px] font-semibold text-blue-600 hover:underline">
                            {log.targetUserName ?? log.targetUserId.slice(0, 10)}
                          </Link>
                        ) : <span className="text-[8.5px] text-slate-400">Sistem / Produk</span>}
                      </td>
                      <td className="max-w-[240px] px-3 py-3 text-[9px] text-slate-500"><p className="line-clamp-2">{log.reason ?? "-"}</p></td>
                      <td className="px-4 py-3 font-mono text-[8px] text-slate-400">{log.ipAddress ?? "-"}</td>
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
            : items.map((log) => (
                <div key={log.id} className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("rounded-full px-2 py-0.5 text-[8px] font-bold", actionStyle[log.action] ?? "bg-slate-100 text-slate-600")}>
                      {actionLabels[log.action] ?? log.action}
                    </span>
                    <span className="text-[8px] text-slate-400">{formatDate(log.createdAt, { short: true })}</span>
                  </div>
                  <p className="mt-1.5 text-[10px] font-bold text-slate-800">{log.adminName}</p>
                  {log.targetUserId ? (
                    <Link href={`/admin/users/${log.targetUserId}`} className="text-[8.5px] font-semibold text-blue-600">→ {log.targetUserName ?? log.targetUserId.slice(0, 12)}</Link>
                  ) : null}
                  {log.reason ? <p className="mt-1 text-[9px] text-slate-500">{log.reason}</p> : null}
                  <details className="mt-1">
                    <summary className="flex cursor-pointer items-center gap-0.5 text-[8px] font-semibold text-slate-400">Detail JSON <ChevronDown className="h-2.5 w-2.5" /></summary>
                    <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2 text-[7px] text-slate-500">{JSON.stringify({ old: log.oldValue, new: log.newValue }, null, 2)}</pre>
                  </details>
                </div>
              ))}
        </div>

        {!query.isLoading && items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><ShieldCheck className="h-5 w-5" /></span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Belum ada audit log</p>
            <p className="mt-1 text-[10.5px] text-slate-500">Aksi admin sensitif akan otomatis tercatat di sini.</p>
          </div>
        ) : null}

        {query.data ? (
          <AdminPagination page={query.data.page} totalPages={query.data.totalPages} total={query.data.total} limit={query.data.limit} onPageChange={setPage} />
        ) : null}
      </div>
    </div>
  );
}
