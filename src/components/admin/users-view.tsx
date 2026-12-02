"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Download,
  FilterX,
  Loader2,
  Phone,
  Search,
  UserRound,
  Users,
} from "lucide-react";
import type { AdminUserListItemDTO, Paginated } from "@/types/api";
import { api } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { AccountStatusBadge, RoleBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatIDR, initials } from "@/lib/utils";

export function AdminUsersView() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["admin-users", page, search, role, status, sort],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "15", sort });
      if (search) params.set("search", search);
      if (role !== "ALL") params.set("role", role);
      if (status !== "ALL") params.set("status", status);
      return api.get<Paginated<AdminUserListItemDTO>>(`/api/admin/users?${params.toString()}`);
    },
    placeholderData: (previous) => previous,
  });

  const items = query.data?.items ?? [];
  const activeFilters = Boolean(search) || role !== "ALL" || status !== "ALL";

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setRole("ALL");
    setStatus("ALL");
    setPage(1);
  }

  function exportCsv() {
    if (!items.length) return;
    const headers = ["ID", "Nama", "Email", "WhatsApp", "Role", "Status", "Saldo", "Transaksi", "Terdaftar"];
    const rows = items.map((user) => [
      user.id,
      user.name,
      user.email ?? "",
      user.phone,
      user.role,
      user.status,
      String(user.balance),
      String(user.transactionCount),
      user.createdAt,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `wargipay-users-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div>
      <AdminPageHeading
        title="Manajemen Pengguna"
        description="Cari, filter, dan kelola seluruh member, agen, VIP, serta admin Wargipay."
        actions={
          <Button variant="outline" size="sm" className="h-9" onClick={exportCsv} disabled={!items.length}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        }
      />

      <div className="surface-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_150px_150px_160px_auto]">
          <Input
            placeholder="Cari nama, email, WhatsApp, atau ID user…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            leadingIcon={<Search className="h-4 w-4" />}
            className="h-10"
          />
          <Select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
            <option value="ALL">Semua Role</option>
            <option value="MEMBER">Member</option>
            <option value="AGEN">Agen</option>
            <option value="VIP">VIP</option>
            <option value="ADMIN">Admin</option>
            <option value="SUPERADMIN">Super Admin</option>
          </Select>
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="SUSPENDED">Diblokir</option>
            <option value="UNVERIFIED">Belum Verifikasi</option>
          </Select>
          <Select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
            <option value="newest">Terbaru</option>
            <option value="name">Nama A-Z</option>
            <option value="lastLogin">Login Terakhir</option>
          </Select>
          <Button variant="ghost" size="sm" className="h-10" onClick={resetFilters} disabled={!activeFilters}>
            <FilterX className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Users className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-extrabold text-slate-800">Daftar Pengguna</p>
              <p className="text-[8.5px] text-slate-400">
                {query.data?.total ?? 0} pengguna ditemukan{activeFilters ? " dengan filter aktif" : ""}
              </p>
            </div>
          </div>
          {query.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> : null}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5">Pengguna</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Saldo</th>
                <th className="px-3 py-2.5 text-center">Transaksi</th>
                <th className="px-3 py-2.5">Login Terakhir</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {query.isLoading
                ? Array.from({ length: 8 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={7} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td>
                    </tr>
                  ))
                : items.map((user) => (
                    <tr key={user.id} className="text-[10.5px] transition hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-100 to-slate-200 text-[9px] font-extrabold text-slate-600">
                            {initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-[180px] truncate text-[10.5px] font-bold text-slate-800">{user.name}</p>
                            <p className="flex items-center gap-1 text-[8.5px] text-slate-400">
                              <Phone className="h-2.5 w-2.5" /> {user.phone}
                              {user.email ? <span className="truncate">· {user.email}</span> : null}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3"><RoleBadge role={user.role} /></td>
                      <td className="px-3 py-3"><AccountStatusBadge status={user.status} /></td>
                      <td className="tabular px-3 py-3 text-right text-[10.5px] font-extrabold text-slate-800">
                        {formatIDR(user.balance)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">
                          {user.transactionCount}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[8.5px] text-slate-500">
                        {user.lastLoginAt ? formatDate(user.lastLoginAt, { short: true }) : "Belum pernah"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild variant="outline" size="sm" className="h-7 px-2 text-[9px]">
                          <Link href={`/admin/users/${user.id}`}>
                            Detail <ArrowRight className="h-3 w-3" />
                          </Link>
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
                <div key={index} className="p-3"><Skeleton className="h-16 w-full" /></div>
              ))
            : items.map((user) => (
                <Link key={user.id} href={`/admin/users/${user.id}`} className="flex items-center gap-3 p-3.5 transition hover:bg-slate-50">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[10px] font-extrabold text-slate-600">
                    {initials(user.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <p className="truncate text-[11.5px] font-bold text-slate-800">{user.name}</p>
                      <RoleBadge role={user.role} />
                    </div>
                    <p className="text-[9px] text-slate-500">{user.phone}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <AccountStatusBadge status={user.status} />
                      <span className="tabular text-[9.5px] font-bold text-slate-600">{formatIDR(user.balance)}</span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </Link>
              ))}
        </div>

        {!query.isLoading && items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <UserRound className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Pengguna tidak ditemukan</p>
            <p className="mt-1 text-[10.5px] text-slate-500">Coba ubah kata kunci atau filter.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={resetFilters}>Reset Filter</Button>
          </div>
        ) : null}

        {query.data ? (
          <AdminPagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            total={query.data.total}
            limit={query.data.limit}
            onPageChange={setPage}
          />
        ) : null}
      </div>
    </div>
  );
}
