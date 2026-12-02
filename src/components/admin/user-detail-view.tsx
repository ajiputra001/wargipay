"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Ban,
  Banknote,
  CalendarDays,
  ChevronDown,
  Copy,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  PlusCircle,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Wallet,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";
import type { AdminUserDetailDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AccountStatusBadge, DepositStatusBadge, RoleBadge, TransactionStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AdjustBalanceDialog,
  EditUserDialog,
  PinSecurityNote,
  ResetCredentialDialog,
  SuspendUserDialog,
} from "@/components/admin/user-dialogs";
import { copyToClipboard, formatDate, formatIDR, initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

type DialogKind = "edit" | "balance" | "pin" | "password" | "status" | null;

export function AdminUserDetailView({ userId, adminRole }: { userId: string; adminRole: string }) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<DialogKind>(null);

  const query = useQuery({
    queryKey: ["admin-user", userId],
    queryFn: () => api.get<AdminUserDetailDTO>(`/api/admin/users/${userId}`),
  });

  const user = query.data;

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin-user", userId] });
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
  }

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-40 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (query.isError || !user) {
    return (
      <div className="surface-card p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-500">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <p className="mt-3 text-[13px] font-bold text-slate-800">Pengguna tidak ditemukan</p>
        <p className="mt-1 text-[11px] text-slate-500">
          {query.isError ? getErrorMessage(query.error) : "ID pengguna tidak valid."}
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/admin/users"><ArrowLeft className="h-4 w-4" /> Kembali</Link>
        </Button>
      </div>
    );
  }

  const pinLocked = user.pinLockedUntil ? new Date(user.pinLockedUntil).getTime() > Date.now() : false;

  return (
    <div>
      <div className="mb-4 flex items-center gap-2 text-[10px] text-slate-400">
        <Link href="/admin/users" className="flex items-center gap-1 hover:text-blue-600">
          <ArrowLeft className="h-3 w-3" /> Pengguna
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-600">{user.name}</span>
      </div>

      <AdminPageHeading
        eyebrow="Profil Pengguna"
        title="Detail & Kontrol Akun"
        description={`ID: ${user.id}`}
        actions={
          <>
            <Button variant="outline" size="sm" className="h-9" onClick={() => setDialog("edit")}>
              <UserCog className="h-3.5 w-3.5" /> Edit Profil
            </Button>
            <Button variant="brand" size="sm" className="h-9" onClick={() => setDialog("balance")}>
              <WalletCards className="h-3.5 w-3.5" /> Adjust Saldo
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9">
                  Keamanan <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Aksi Keamanan</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setDialog("pin")}>
                  <LockKeyhole className="h-3.5 w-3.5" /> Reset PIN Transaksi
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDialog("password")}>
                  <KeyRound className="h-3.5 w-3.5" /> Reset Password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => setDialog("status")}
                  className={user.status === "SUSPENDED" ? "text-emerald-600 focus:text-emerald-700" : "text-rose-600 focus:bg-rose-50 focus:text-rose-700"}
                >
                  {user.status === "SUSPENDED" ? (
                    <><ShieldCheck className="h-3.5 w-3.5" /> Aktifkan Akun</>
                  ) : (
                    <><Ban className="h-3.5 w-3.5" /> Blokir Akun</>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {user.status === "SUSPENDED" ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[10.5px] text-rose-700">
          <Ban className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Akun sedang diblokir</p>
            <p className="mt-0.5 text-rose-600">{user.suspendedReason ?? "Tidak ada alasan tercatat."}</p>
          </div>
        </div>
      ) : null}

      <section className="surface-card mb-4 overflow-hidden">
        <div className="relative flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-r from-blue-50/70 via-white to-sky-50/50 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-[20px] font-extrabold text-white shadow-lg shadow-blue-600/20">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-[18px] font-extrabold tracking-tight text-slate-900">{user.name}</h2>
                <RoleBadge role={user.role} />
                <AccountStatusBadge status={user.status} />
                <PinSecurityNote locked={pinLocked} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
                <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {user.phone}</span>
                <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {user.email ?? "Email belum diatur"}</span>
                <button
                  type="button"
                  onClick={() => void copyToClipboard(user.id).then(() => toast.success("ID user disalin."))}
                  className="flex items-center gap-1 font-mono text-[9px] text-slate-400 hover:text-blue-600"
                >
                  <Copy className="h-2.5 w-2.5" /> {user.id.slice(0, 14)}…
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-[9px] text-slate-400">
                <span className="flex items-center gap-1"><CalendarDays className="h-2.5 w-2.5" /> Terdaftar {formatDate(user.createdAt, { withTime: false })}</span>
                <span className="flex items-center gap-1"><Activity className="h-2.5 w-2.5" /> Login terakhir {formatDate(user.lastLoginAt)}</span>
                <span className={cn("flex items-center gap-1 font-semibold", user.pinSet ? "text-emerald-600" : "text-amber-600")}>
                  <LockKeyhole className="h-2.5 w-2.5" /> {user.pinSet ? "PIN aktif" : "PIN belum dibuat"}
                </span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-blue-100 bg-white px-4 py-3 shadow-sm md:min-w-[190px]">
            <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-400">Saldo Wargipay</p>
            <p className="tabular mt-1 text-[20px] font-extrabold text-blue-700">{formatIDR(user.balance)}</p>
            <button
              type="button"
              onClick={() => setDialog("balance")}
              className="mt-1.5 flex items-center gap-1 text-[9.5px] font-bold text-blue-600 hover:underline"
            >
              <PlusCircle className="h-3 w-3" /> Inject / potong saldo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-slate-100 md:grid-cols-4">
          {[
            { label: "Transaksi Sukses", value: user.transactionCount.toLocaleString("id-ID"), icon: ReceiptText },
            { label: "Total Deposit", value: formatIDR(user.totalDeposit), icon: ArrowDownToLine },
            { label: "Total Omzet", value: formatIDR(user.totalOmzet), icon: Banknote },
            { label: "Mutasi Saldo", value: user.mutations.length.toLocaleString("id-ID"), icon: Wallet },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-2.5 px-4 py-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[8.5px] text-slate-400">{item.label}</p>
                  <p className="tabular truncate text-[11.5px] font-extrabold text-slate-800">{item.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="surface-card overflow-hidden">
        <Tabs defaultValue="transactions">
          <div className="border-b border-slate-100 px-4 pt-3">
            <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0">
              {[
                ["transactions", "Transaksi", user.transactions.length],
                ["deposits", "Deposit", user.deposits.length],
                ["mutations", "Mutasi Saldo", user.mutations.length],
                ["audit", "Audit Admin", user.auditLogs.length],
              ].map(([value, label, count]) => (
                <TabsTrigger
                  key={String(value)}
                  value={String(value)}
                  className="rounded-none border-b-2 border-transparent px-3 py-2.5 text-[10px] data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  {label} <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[8px] text-slate-500">{count}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="transactions" className="mt-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Ref / Produk</th>
                    <th className="px-3 py-2.5">Tujuan</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5 text-right">Profit</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {user.transactions.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-[10.5px] text-slate-400">Belum ada transaksi.</td></tr>
                  ) : user.transactions.map((tx) => (
                    <tr key={tx.id} className="text-[10px] transition hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <p className="max-w-[200px] truncate font-bold text-slate-800">{tx.productName}</p>
                        <p className="font-mono text-[8px] text-slate-400">{tx.refId}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[9px] text-slate-500">{tx.customerNo}</td>
                      <td className="tabular px-3 py-2.5 text-right font-bold text-slate-800">{formatIDR(tx.sellPrice)}</td>
                      <td className="tabular px-3 py-2.5 text-right text-[9.5px] font-semibold text-emerald-600">{tx.profit !== undefined ? formatIDR(tx.profit) : "-"}</td>
                      <td className="px-3 py-2.5"><TransactionStatusBadge status={tx.status} className="px-2 py-0.5 text-[8px]" /></td>
                      <td className="px-4 py-2.5 text-right text-[8.5px] text-slate-400">{formatDate(tx.createdAt, { short: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="deposits" className="mt-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Ref</th>
                    <th className="px-3 py-2.5">Metode</th>
                    <th className="px-3 py-2.5 text-right">Nominal</th>
                    <th className="px-3 py-2.5 text-right">Kode Unik</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {user.deposits.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-[10.5px] text-slate-400">Belum ada deposit.</td></tr>
                  ) : user.deposits.map((deposit) => (
                    <tr key={deposit.id} className="text-[10px] transition hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 font-mono text-[9px] text-slate-500">{deposit.refId}</td>
                      <td className="px-3 py-2.5 text-[9px] font-semibold text-slate-700">{deposit.method.replace(/_/g, " ")}</td>
                      <td className="tabular px-3 py-2.5 text-right font-bold text-slate-800">{formatIDR(deposit.amount)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-[9px] text-slate-500">{deposit.uniqueCode || "-"}</td>
                      <td className="px-3 py-2.5"><DepositStatusBadge status={deposit.status} className="px-2 py-0.5 text-[8px]" /></td>
                      <td className="px-4 py-2.5 text-right text-[8.5px] text-slate-400">{formatDate(deposit.createdAt, { short: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="mutations" className="mt-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Tipe</th>
                    <th className="px-3 py-2.5">Keterangan</th>
                    <th className="px-3 py-2.5 text-right">Nominal</th>
                    <th className="px-3 py-2.5 text-right">Saldo Sebelum</th>
                    <th className="px-3 py-2.5 text-right">Saldo Sesudah</th>
                    <th className="px-4 py-2.5 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {user.mutations.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-[10.5px] text-slate-400">Belum ada mutasi saldo.</td></tr>
                  ) : user.mutations.map((mutation) => {
                    const positive = mutation.amount >= 0;
                    return (
                      <tr key={mutation.id} className="text-[10px] transition hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <span className={cn(
                            "rounded-full px-2 py-0.5 text-[8px] font-bold",
                            mutation.type === "DEPOSIT" && "bg-emerald-50 text-emerald-600",
                            mutation.type === "REFUND" && "bg-sky-50 text-sky-600",
                            mutation.type === "PURCHASE" && "bg-slate-100 text-slate-500",
                            mutation.type === "ADMIN_ADJUSTMENT" && "bg-violet-50 text-violet-600"
                          )}>
                            {mutation.type}
                          </span>
                        </td>
                        <td className="max-w-[240px] px-3 py-2.5">
                          <p className="truncate text-[9.5px] text-slate-600">{mutation.description}</p>
                          {mutation.referenceId ? <p className="font-mono text-[8px] text-slate-400">{mutation.referenceId}</p> : null}
                        </td>
                        <td className={cn("tabular px-3 py-2.5 text-right font-bold", positive ? "text-emerald-600" : "text-rose-600")}>
                          {positive ? "+" : ""}{formatIDR(mutation.amount)}
                        </td>
                        <td className="tabular px-3 py-2.5 text-right text-[9.5px] text-slate-500">{formatIDR(mutation.balanceBefore)}</td>
                        <td className="tabular px-3 py-2.5 text-right text-[9.5px] font-semibold text-slate-700">{formatIDR(mutation.balanceAfter)}</td>
                        <td className="px-4 py-2.5 text-right text-[8.5px] text-slate-400">{formatDate(mutation.createdAt, { short: true })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="audit" className="mt-0">
            <div className="divide-y divide-slate-100">
              {user.auditLogs.length === 0 ? (
                <p className="px-4 py-10 text-center text-[10.5px] text-slate-400">Belum ada aksi admin pada akun ini.</p>
              ) : user.auditLogs.map((log) => (
                <div key={log.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                        <ShieldCheck className="h-3 w-3" />
                      </span>
                      <div>
                        <p className="text-[10px] font-bold text-slate-800">{log.action.replace(/_/g, " ")}</p>
                        <p className="text-[8.5px] text-slate-400">oleh {log.adminName} · {formatDate(log.createdAt)}</p>
                      </div>
                    </div>
                    <span className="text-[8px] text-slate-400">{log.ipAddress}</span>
                  </div>
                  {log.reason ? <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px] text-slate-500">{log.reason}</p> : null}
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-[8.5px] font-semibold text-blue-600">Lihat perubahan data</summary>
                    <div className="mt-1 grid gap-1.5 sm:grid-cols-2">
                      <pre className="overflow-x-auto rounded-lg bg-slate-50 p-2 text-[8px] text-slate-500">{JSON.stringify(log.oldValue, null, 2)}</pre>
                      <pre className="overflow-x-auto rounded-lg bg-emerald-50/60 p-2 text-[8px] text-emerald-700">{JSON.stringify(log.newValue, null, 2)}</pre>
                    </div>
                  </details>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-400">
        <span>Semua aksi sensitif di halaman ini tercatat otomatis ke AdminAuditLog.</span>
        <Link href="/admin/audit" className="flex items-center gap-0.5 font-bold text-blue-600">
          Lihat audit log global <ArrowRight className="h-2.5 w-2.5" />
        </Link>
      </div>

      <EditUserDialog user={user} adminRole={adminRole} open={dialog === "edit"} onOpenChange={(open) => setDialog(open ? "edit" : null)} onSuccess={refresh} />
      <AdjustBalanceDialog user={user} open={dialog === "balance"} onOpenChange={(open) => setDialog(open ? "balance" : null)} onSuccess={refresh} />
      <ResetCredentialDialog user={user} kind="pin" open={dialog === "pin"} onOpenChange={(open) => setDialog(open ? "pin" : null)} onSuccess={refresh} />
      <ResetCredentialDialog user={user} kind="password" open={dialog === "password"} onOpenChange={(open) => setDialog(open ? "password" : null)} onSuccess={refresh} />
      <SuspendUserDialog user={user} open={dialog === "status"} onOpenChange={(open) => setDialog(open ? "status" : null)} onSuccess={refresh} />
    </div>
  );
}
