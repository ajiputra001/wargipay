"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  EyeOff,
  Loader2,
  Megaphone,
  Send,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

type BroadcastDTO = {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  audience: string;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
};

const audiences = [
  ["ALL", "Semua pengguna"],
  ["MEMBER", "Member"],
  ["AGEN", "Agen"],
  ["VIP", "VIP"],
] as const;

export function AdminBroadcastsView() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [audience, setAudience] = useState<string>("ALL");
  const [uploading, setUploading] = useState(false);

  const query = useQuery({
    queryKey: ["admin-broadcasts"],
    queryFn: () => api.get<BroadcastDTO[]>("/api/admin/broadcasts"),
  });

  const send = useMutation({
    mutationFn: (publish: boolean) =>
      api.post("/api/admin/broadcasts", {
        title,
        body,
        imageUrl: imageUrl || "",
        linkUrl: linkUrl || "",
        audience,
        publish,
      }),
    onSuccess: (_data, publish) => {
      toast.success(publish ? "Broadcast dikirim ke aplikasi." : "Draft disimpan.");
      setTitle("");
      setBody("");
      setImageUrl("");
      setLinkUrl("");
      queryClient.invalidateQueries({ queryKey: ["admin-broadcasts"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const toggle = useMutation({
    mutationFn: (item: BroadcastDTO) =>
      api.patch(`/api/admin/broadcasts/${item.id}`, { publish: !item.isPublished }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-broadcasts"] }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/broadcasts/${id}`),
    onSuccess: () => {
      toast.success("Broadcast dihapus.");
      queryClient.invalidateQueries({ queryKey: ["admin-broadcasts"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/uploads", { method: "POST", body: form });
      const json = (await res.json()) as
        | { success: true; data: { url: string } }
        | { success: false; error?: { message?: string } };
      if (!res.ok || !json.success) {
        throw new Error(json.success === false ? json.error?.message : "Gagal mengunggah gambar.");
      }
      setImageUrl(json.data.url);
      toast.success("Gambar diunggah.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
    }
  }

  const items = query.data ?? [];
  const canSend = title.trim().length >= 3 && body.trim().length >= 3;

  return (
    <div>
      <AdminPageHeading
        title="Broadcast In-App"
        description="Kirim pengumuman/promo ke aplikasi mobile. Pengguna melihatnya sebagai notifikasi dan di kotak masuk aplikasi saat membuka Wargipay."
      />

      <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-[12px] font-extrabold text-slate-900">
            <Megaphone className="h-4 w-4 text-blue-600" /> Tulis pesan
          </div>

          <div className="space-y-3">
            <div>
              <Label htmlFor="bc-title">Judul</Label>
              <Input
                id="bc-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Promo akhir bulan"
              />
            </div>
            <div>
              <Label htmlFor="bc-body">Isi pesan</Label>
              <Textarea
                id="bc-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Cashback 10% untuk semua top-up e-wallet hari ini."
                className="min-h-[110px]"
              />
              <p className="mt-1 text-right text-[10px] text-slate-400">{body.length}/600</p>
            </div>

            <div>
              <Label>Gambar (opsional)</Label>
              {imageUrl ? (
                <div className="relative mt-1.5 overflow-hidden rounded-xl border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl} alt="Lampiran" className="h-28 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                    aria-label="Hapus gambar"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-1.5 w-full"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  {uploading ? "Mengunggah…" : "Unggah gambar"}
                </Button>
              )}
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
            </div>

            <div>
              <Label htmlFor="bc-link">Tautan (opsional)</Label>
              <Input
                id="bc-link"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>

            <div>
              <Label htmlFor="bc-audience">Audiens</Label>
              <select
                id="bc-audience"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {audiences.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                className="flex-1"
                disabled={!canSend || send.isPending}
                onClick={() => send.mutate(true)}
              >
                {send.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Kirim sekarang
              </Button>
              <Button
                variant="outline"
                disabled={!canSend || send.isPending}
                onClick={() => send.mutate(false)}
              >
                Draft
              </Button>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              Pesan terkirim muncul di kotak masuk aplikasi dan sebagai notifikasi lokal saat
              pengguna membuka aplikasi. Tidak butuh Firebase.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {query.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-2xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Megaphone className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">Belum ada broadcast</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Tulis pesan di kiri, lalu kirim. Riwayat tampil di sini.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-extrabold text-slate-900">{item.title}</p>
                      {item.isPublished ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-2.5 w-2.5" /> TERKIRIM
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                          <EyeOff className="h-2.5 w-2.5" /> DRAFT
                        </span>
                      )}
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">
                        {item.audience}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-[11.5px] leading-relaxed text-slate-600">
                      {item.body}
                    </p>
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="mt-2 h-24 w-full rounded-xl object-cover"
                      />
                    ) : null}
                    <p className="mt-2 text-[10px] text-slate-400">
                      {item.publishedAt
                        ? `Dikirim ${new Date(item.publishedAt).toLocaleString("id-ID")}`
                        : `Dibuat ${new Date(item.createdAt).toLocaleString("id-ID")}`}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Button variant="outline" size="sm" onClick={() => toggle.mutate(item)}>
                      {item.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700"
                      onClick={() => {
                        if (confirm(`Hapus broadcast "${item.title}"?`)) remove.mutate(item.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
