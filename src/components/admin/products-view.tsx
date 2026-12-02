"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Gamepad2,
  Loader2,
  Package,
  PackagePlus,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type { Paginated, ProductCategoryDTO, ProductDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { ProductFormDialog } from "@/components/admin/product-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatIDR } from "@/lib/utils";
import { cn } from "@/lib/utils";

type ProductsResponse = Paginated<ProductDTO> & {
  summary: { total: number; active: number; outOfStock: number; inactive: number };
};

export function AdminProductsView() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDTO | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const categories = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => api.get<ProductCategoryDTO[]>("/api/admin/categories"),
    staleTime: 5 * 60 * 1000,
  });

  const appSettings = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () =>
      api.get<{
        settings: { defaultMarkupMember: number; defaultMarkupAgen: number; defaultMarkupVip: number };
      }>("/api/admin/settings"),
    staleTime: 5 * 60 * 1000,
  });

  const products = useQuery({
    queryKey: ["admin-products", page, search, categoryId, status],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) params.set("search", search);
      if (categoryId !== "ALL") params.set("categoryId", categoryId);
      if (status !== "ALL") params.set("status", status);
      return api.get<ProductsResponse>(`/api/admin/products?${params.toString()}`);
    },
    placeholderData: (previous) => previous,
  });

  const sync = useMutation({
    mutationFn: () => api.post<{ message: string; synced: number }>("/api/admin/products/sync"),
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const syncGame = useMutation({
    mutationFn: () =>
      api.post<{ message: string }>("/api/admin/products/sync?provider=vipayment"),
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch<ProductDTO>(`/api/admin/products/${id}`, { isActive }),
    onSuccess: (product) => {
      toast.success(`Produk ${product.isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const items = products.data?.items ?? [];
  const activeFilters = search || categoryId !== "ALL" || status !== "ALL";
  const defaultMarkupValues = useMemo(
    () =>
      appSettings.data
        ? {
            member: appSettings.data.settings.defaultMarkupMember,
            agen: appSettings.data.settings.defaultMarkupAgen,
            vip: appSettings.data.settings.defaultMarkupVip,
          }
        : undefined,
    [appSettings.data]
  );

  return (
    <div>
      <AdminPageHeading
        title="Produk & Dynamic Markup"
        description="Kelola katalog, harga modal, dan margin keuntungan berbeda untuk Member, Agen, dan VIP."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => sync.mutate()}
              loading={sync.isPending}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sinkron H2H
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => syncGame.mutate()}
              loading={syncGame.isPending}
            >
              <Gamepad2 className="h-3.5 w-3.5" /> Sinkron Game
            </Button>
            <Button
              variant="brand"
              size="sm"
              className="h-9"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <PackagePlus className="h-3.5 w-3.5" /> Tambah Produk
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Total Produk", value: products.data?.summary.total ?? 0, icon: Package },
          {
            label: "Kategori",
            value: categories.data?.length ?? 0,
            icon: SlidersHorizontal,
          },
          {
            label: "Produk Aktif",
            value: products.data?.summary.active ?? 0,
            icon: Sparkles,
          },
          {
            label: "Stok Kosong",
            value: products.data?.summary.outOfStock ?? 0,
            icon: AlertCircle,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="surface-card flex items-center gap-2.5 p-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-[8.5px] text-slate-400">{item.label}</p>
                <p className="text-[13px] font-extrabold text-slate-900">{item.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {products.isSuccess && (products.data?.summary.total ?? 0) === 0 ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="text-[11px] font-bold text-amber-900">Katalog masih kosong</p>
            <p className="mt-0.5 text-[9.5px] leading-relaxed text-amber-700">
              Klik <b>Sinkron H2H</b> untuk menarik produk dari provider. Jika muncul pesan
              &quot;IP ... is not permitted&quot;, whitelist dulu IP server di dashboard VIP Reseller
              (lihat <b>Pengaturan → Tes Koneksi Provider</b>).
            </p>
          </div>
        </div>
      ) : null}

      <div className="surface-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_190px_150px_auto]">
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Cari nama produk atau SKU…"
            leadingIcon={<Search className="h-4 w-4" />}
            className="h-10"
          />
          <Select
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua Kategori</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            className="h-10"
            onClick={() => {
              setSearchInput("");
              setSearch("");
              setCategoryId("ALL");
              setStatus("ALL");
              setPage(1);
            }}
            disabled={!activeFilters}
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-[11px] font-extrabold text-slate-800">Katalog Produk</h2>
            <p className="text-[8.5px] text-slate-400">
              {products.data?.total ?? 0} produk · harga otomatis mengikuti markup
            </p>
          </div>
          {products.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> : null}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[900px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-[8.5px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5">Produk</th>
                <th className="px-3 py-2.5">Kategori</th>
                <th className="px-3 py-2.5 text-right">Modal</th>
                <th className="px-3 py-2.5">Harga Jual per Level</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {products.isLoading
                ? Array.from({ length: 8 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={6} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td>
                    </tr>
                  ))
                : items.map((product) => {
                    const prices = product.prices;
                    return (
                      <tr key={product.id} className="text-[10px] transition hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <p className="max-w-[220px] truncate text-[10.5px] font-bold text-slate-800">{product.name}</p>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-[8px] text-slate-400">{product.sku}</span>
                            <Badge variant="secondary" className="px-1.5 py-0 text-[7.5px]">{product.type.replace(/_/g, " ")}</Badge>
                            {!product.inStock ? <span className="text-[7.5px] font-bold text-rose-500">HABIS</span> : null}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[9px] text-slate-500">{product.categoryName}</td>
                        <td className="tabular px-3 py-2.5 text-right text-[9.5px] font-semibold text-slate-700">
                          {formatIDR(product.basePrice ?? 0)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {(["MEMBER", "AGEN", "VIP"] as const).map((role) => (
                              <span
                                key={role}
                                className={cn(
                                  "rounded-md px-1.5 py-0.5 text-[8px] font-bold",
                                  role === "MEMBER" && "bg-blue-50 text-blue-600",
                                  role === "AGEN" && "bg-emerald-50 text-emerald-600",
                                  role === "VIP" && "bg-violet-50 text-violet-600"
                                )}
                              >
                                {role[0]}: {prices ? formatIDR(prices[role].price) : "-"}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <Switch
                            checked={product.isActive}
                            disabled={toggle.isPending}
                            onCheckedChange={(checked) => toggle.mutate({ id: product.id, isActive: checked })}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[9px]"
                            onClick={() => {
                              setEditing(product);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-slate-100 md:hidden">
          {products.isLoading
            ? Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="p-3"><Skeleton className="h-20 w-full" /></div>
              ))
            : items.map((product) => (
                <div key={product.id} className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-bold text-slate-800">{product.name}</p>
                      <p className="font-mono text-[8px] text-slate-400">{product.sku} · {product.categoryName}</p>
                    </div>
                    <Switch
                      checked={product.isActive}
                      onCheckedChange={(checked) => toggle.mutate({ id: product.id, isActive: checked })}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {(["MEMBER", "AGEN", "VIP"] as const).map((role) => (
                        <span key={role} className="rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-bold text-slate-600">
                          {role[0]}: {product.prices ? formatIDR(product.prices[role].price) : "-"}
                        </span>
                      ))}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[9px]"
                      onClick={() => {
                        setEditing(product);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </Button>
                  </div>
                </div>
              ))}
        </div>

        {!products.isLoading && items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Package className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[12px] font-bold text-slate-700">Produk tidak ditemukan</p>
            <p className="mt-1 text-[10.5px] text-slate-500">Ubah filter atau tambahkan produk baru.</p>
          </div>
        ) : null}

        {products.data ? (
          <AdminPagination
            page={products.data.page}
            totalPages={products.data.totalPages}
            total={products.data.total}
            limit={products.data.limit}
            onPageChange={setPage}
          />
        ) : null}
      </div>

      <ProductFormDialog
        product={editing}
        categories={categories.data}
        defaultMarkupValues={defaultMarkupValues}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["admin-products"] });
          queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
        }}
      />
    </div>
  );
}
