"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { api, getErrorMessage } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type BannerDTO = {
  id: string;
  title: string;
  subtitle: string | null;
  badge: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
};

type FormState = {
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  linkUrl: string;
  sortOrder: number;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
};

const emptyForm: FormState = {
  title: "",
  subtitle: "",
  badge: "",
  imageUrl: "",
  linkUrl: "",
  sortOrder: 0,
  isActive: true,
  startsAt: "",
  endsAt: "",
};

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatPeriod(banner: BannerDTO) {
  if (!banner.startsAt && !banner.endsAt) return "Tayang terus";
  const fmt = (value: string | null) =>
    value
      ? new Date(value).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
      : "…";
  return `${fmt(banner.startsAt)} → ${fmt(banner.endsAt)}`;
}

export function AdminBannersView() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BannerDTO | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const query = useQuery({
    queryKey: ["admin-banners"],
    queryFn: () => api.get<BannerDTO[]>("/api/admin/banners"),
  });

  const banners = query.data ?? [];

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setForm({
        title: editing.title,
        subtitle: editing.subtitle ?? "",
        badge: editing.badge ?? "",
        imageUrl: editing.imageUrl ?? "",
        linkUrl: editing.linkUrl ?? "",
        sortOrder: editing.sortOrder,
        isActive: editing.isActive,
        startsAt: toLocalInput(editing.startsAt),
        endsAt: toLocalInput(editing.endsAt),
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        imageUrl: form.imageUrl || "",
        linkUrl: form.linkUrl || "",
        subtitle: form.subtitle || "",
        badge: form.badge || "",
      };
      return editing
        ? api.patch(`/api/admin/banners/${editing.id}`, payload)
        : api.post("/api/admin/banners", payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Banner diperbarui." : "Banner ditambahkan.");
      setOpen(false);
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
      queryClient.invalidateQueries({ queryKey: ["banners-app"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const toggle = useMutation({
    mutationFn: (banner: BannerDTO) =>
      api.patch(`/api/admin/banners/${banner.id}`, { isActive: !banner.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-banners"] }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/banners/${id}`),
    onSuccess: () => {
      toast.success("Banner dihapus.");
      queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/uploads", { method: "POST", body });
      const json = (await res.json()) as
        | { success: true; data: { url: string } }
        | { success: false; error?: { message?: string } };
      if (!res.ok || !json.success) {
        throw new Error(json.success === false ? json.error?.message : "Gagal mengunggah gambar.");
      }
      setForm((prev) => ({ ...prev, imageUrl: json.data.url }));
      toast.success("Gambar diunggah.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <AdminPageHeading
        title="Banner Promo"
        description="Gambar promo yang tampil di carousel beranda aplikasi. Urutan kecil tampil lebih dulu."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Tambah Banner
          </Button>
        }
      />

      {query.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ImageIcon className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">Belum ada banner</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Unggah gambar promo (maks. 5 MB), atur jadwal tayang, lalu aktifkan.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="relative h-36 w-full bg-gradient-to-br from-blue-600 to-sky-500">
                {banner.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={banner.imageUrl}
                    alt={banner.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-white/80">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
                {banner.badge ? (
                  <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                    {banner.badge}
                  </span>
                ) : null}
                {!banner.isActive ? (
                  <span className="absolute right-3 top-3 rounded-full bg-slate-900/70 px-2 py-0.5 text-[9px] font-bold text-white">
                    NONAKTIF
                  </span>
                ) : null}
              </div>
              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-slate-900">{banner.title}</p>
                    {banner.subtitle ? (
                      <p className="line-clamp-2 text-[11px] text-slate-500">{banner.subtitle}</p>
                    ) : null}
                  </div>
                  <Switch
                    checked={banner.isActive}
                    onCheckedChange={() => toggle.mutate(banner)}
                    aria-label="Aktifkan banner"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <CalendarClock className="h-3 w-3" /> {formatPeriod(banner)}
                  <span className="ml-auto">urutan {banner.sortOrder}</span>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setEditing(banner);
                      setOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-600 hover:text-red-700"
                    onClick={() => {
                      if (confirm(`Hapus banner "${banner.title}"?`)) remove.mutate(banner.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Banner" : "Tambah Banner"}</DialogTitle>
            <DialogDescription>
              Rasio gambar yang disarankan 16:7 (mis. 1200×525 px) agar tidak terpotong.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label>Gambar banner</Label>
              <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {form.imageUrl ? (
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={form.imageUrl} alt="Preview" className="h-40 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, imageUrl: "" }))}
                      className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                      aria-label="Hapus gambar"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-40 w-full flex-col items-center justify-center gap-2 text-slate-400"
                  >
                    {uploading ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Upload className="h-6 w-6" />
                    )}
                    <span className="text-[11px] font-semibold">
                      {uploading ? "Mengunggah…" : "Pilih gambar (PNG/JPG/WEBP, maks 5 MB)"}
                    </span>
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) uploadImage(file);
                }}
              />
              {form.imageUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" /> Ganti gambar
                </Button>
              ) : null}
            </div>

            <div>
              <Label htmlFor="banner-title">Judul</Label>
              <Input
                id="banner-title"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Promo cashback 10%"
              />
            </div>

            <div>
              <Label htmlFor="banner-subtitle">Deskripsi singkat</Label>
              <Textarea
                id="banner-subtitle"
                value={form.subtitle}
                onChange={(e) => setForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="Isi saldo minimal Rp50.000, cashback otomatis."
                className="min-h-[64px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="banner-badge">Label kecil</Label>
                <Input
                  id="banner-badge"
                  value={form.badge}
                  onChange={(e) => setForm((prev) => ({ ...prev, badge: e.target.value }))}
                  placeholder="PROMO"
                />
              </div>
              <div>
                <Label htmlFor="banner-order">Urutan</Label>
                <Input
                  id="banner-order"
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))
                  }
                />
              </div>
            </div>

            <div>
              <Label htmlFor="banner-link">Tautan saat diklik (opsional)</Label>
              <Input
                id="banner-link"
                value={form.linkUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, linkUrl: e.target.value }))}
                placeholder="https://… atau /chat admin"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="banner-start">Mulai tayang</Label>
                <Input
                  id="banner-start"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(e) => setForm((prev) => ({ ...prev, startsAt: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="banner-end">Berakhir</Label>
                <Input
                  id="banner-end"
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(e) => setForm((prev) => ({ ...prev, endsAt: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
              <div>
                <p className="text-[12px] font-semibold text-slate-800">Aktifkan sekarang</p>
                <p className="text-[10px] text-slate-500">Nonaktif = tidak tampil di aplikasi.</p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(value) => setForm((prev) => ({ ...prev, isActive: value }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending || uploading}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
