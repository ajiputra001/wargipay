"use client";

import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, Calculator, PackagePlus, Save } from "lucide-react";
import { toast } from "sonner";
import type { ProductCategoryDTO, ProductDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { formatIDR } from "@/lib/utils";

const productTypes = [
  ["PULSA", "Pulsa"],
  ["DATA", "Paket Data"],
  ["MASA_AKTIF", "Masa Aktif"],
  ["PLN_TOKEN", "Token PLN"],
  ["E_WALLET", "Top-Up E-Wallet"],
  ["GAME", "Voucher Game"],
  ["VOUCHER", "Voucher"],
  ["PLN_PASCABAYAR", "PLN Pascabayar"],
  ["PDAM", "PDAM"],
  ["BPJS", "BPJS Kesehatan"],
  ["INTERNET", "Internet"],
  ["TV", "TV Kabel"],
] as const;

const operators = [
  "TELKOMSEL",
  "INDOSAT",
  "XL",
  "AXIS",
  "TRI",
  "SMARTFREN",
  "DANA",
  "GOPAY",
  "OVO",
  "SHOPEEPAY",
  "LINKAJA",
  "PLN",
  "PDAM",
  "BPJS",
  "INTERNET",
  "GAME",
  "OTHER",
] as const;

type MarkupForm = {
  MEMBER: { type: "FIXED" | "PERCENT"; value: string };
  AGEN: { type: "FIXED" | "PERCENT"; value: string };
  VIP: { type: "FIXED" | "PERCENT"; value: string };
};

function defaultMarkups(defaults?: { member: number; agen: number; vip: number }): MarkupForm {
  return {
    MEMBER: { type: "PERCENT", value: String(defaults?.member ?? 5) },
    AGEN: { type: "PERCENT", value: String(defaults?.agen ?? 3) },
    VIP: { type: "PERCENT", value: String(defaults?.vip ?? 1.5) },
  };
}

export function ProductFormDialog({
  product,
  categories,
  defaultMarkupValues,
  open,
  onOpenChange,
  onSuccess,
}: {
  product: ProductDTO | null;
  categories: ProductCategoryDTO[] | undefined;
  defaultMarkupValues?: { member: number; agen: number; vip: number };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    sku: "",
    providerSku: "",
    provider: "VIPAYMENT" as ProductDTO["provider"],
    categoryId: "",
    type: "PULSA",
    operator: "TELKOMSEL",
    costPrice: "",
    adminFee: "0",
    validity: "",
    description: "",
    isActive: true,
    inStock: true,
    requiresZone: false,
    requiresInquiry: false,
  });
  const [markups, setMarkups] = useState<MarkupForm>(defaultMarkups());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (product) {
      setForm({
        name: product.name,
        sku: product.sku,
        providerSku: product.providerSku ?? "",
        provider: product.provider,
        categoryId: product.categoryId,
        type: product.type,
        operator: product.operator,
        costPrice: String(product.basePrice ?? ""),
        adminFee: String(product.adminFee ?? 0),
        validity: product.validity ?? "",
        description: product.description ?? "",
        isActive: product.isActive,
        inStock: product.inStock,
        requiresZone: product.requiresZone,
        requiresInquiry: product.requiresInquiry,
      });
      const next = defaultMarkups(defaultMarkupValues);
      product.markups?.forEach((markup) => {
        if (markup.role === "MEMBER" || markup.role === "AGEN" || markup.role === "VIP") {
          next[markup.role] = { type: markup.type, value: String(markup.value) };
        }
      });
      setMarkups(next);
    } else {
      setForm({
        name: "",
        sku: "",
        providerSku: "",
        provider: "VIPAYMENT" as ProductDTO["provider"],
        categoryId: categories?.[0]?.id ?? "",
        type: "PULSA",
        operator: "TELKOMSEL",
        costPrice: "",
        adminFee: "0",
        validity: "",
        description: "",
        isActive: true,
        inStock: true,
        requiresZone: false,
        requiresInquiry: false,
      });
      setMarkups(defaultMarkups(defaultMarkupValues));
    }
  }, [open, product, categories, defaultMarkupValues]);

  const base = Number(form.costPrice || 0);
  const fee = Number(form.adminFee || 0);

  function computedPrice(role: keyof MarkupForm) {
    const rule = markups[role];
    const markup =
      rule.type === "PERCENT"
        ? (base * Number(rule.value || 0)) / 100
        : Number(rule.value || 0);
    return Math.round(base + fee + markup);
  }

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name,
        sku: form.sku,
        providerSku: form.providerSku || undefined,
        provider: form.provider,
        categoryId: form.categoryId,
        type: form.type,
        operator: form.operator,
        costPrice: Number(form.costPrice || 0),
        adminFee: Number(form.adminFee || 0),
        validity: form.validity || undefined,
        description: form.description || undefined,
        isActive: form.isActive,
        inStock: form.inStock,
        requiresZone: form.requiresZone,
        requiresInquiry: form.requiresInquiry,
        markups: (["MEMBER", "AGEN", "VIP"] as const).map((role) => ({
          role,
          type: markups[role].type,
          value: Number(markups[role].value || 0),
        })),
      };
      return product
        ? api.patch<ProductDTO>(`/api/admin/products/${product.id}`, payload)
        : api.post<ProductDTO>("/api/admin/products", payload);
    },
    onSuccess: () => {
      toast.success(product ? "Produk berhasil diperbarui." : "Produk baru berhasil dibuat.");
      onSuccess();
      onOpenChange(false);
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{product ? "Edit Produk & Markup" : "Tambah Produk Baru"}</DialogTitle>
          <DialogDescription>
            Harga jual dihitung otomatis dari harga modal + biaya admin + markup per level akun.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            if (!form.name.trim() || !form.sku.trim()) {
              setError("Nama dan SKU wajib diisi.");
              return;
            }
            if (!form.categoryId) {
              setError("Pilih kategori produk.");
              return;
            }
            if (!/^\d+$/.test(form.costPrice || "0")) {
              setError("Harga modal harus berupa angka.");
              return;
            }
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nama produk</Label>
              <Input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Contoh: Telkomsel 20.000"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select
                value={form.categoryId}
                onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
                className="h-11"
              >
                {categories?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>SKU internal</Label>
              <Input
                value={form.sku}
                onChange={(event) => setForm({ ...form, sku: event.target.value.toUpperCase() })}
                placeholder="TSEL-20"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Provider H2H</Label>
              <Select
                value={form.provider}
                onChange={(event) =>
                  setForm({ ...form, provider: event.target.value as ProductDTO["provider"] })
                }
                className="h-11"
              >
                <option value="VIPAYMENT">VIP Reseller</option>
                <option value="DIGIFLAZZ">Digiflazz</option>
                <option value="MANUAL">Manual (tanpa API)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Kode layanan provider</Label>
              <Input
                value={form.providerSku}
                onChange={(event) => setForm({ ...form, providerSku: event.target.value })}
                placeholder="tsel20 / XLDHR3"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tipe produk</Label>
              <Select
                value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value })}
                className="h-11"
              >
                {productTypes.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Operator</Label>
              <Select
                value={form.operator}
                onChange={(event) => setForm({ ...form, operator: event.target.value })}
                className="h-11"
              >
                {operators.map((operator) => (
                  <option key={operator} value={operator}>{operator}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Harga modal (Rp)</Label>
              <Input
                inputMode="numeric"
                value={form.costPrice}
                onChange={(event) => setForm({ ...form, costPrice: event.target.value.replace(/\D/g, "") })}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Biaya admin (Rp)</Label>
              <Input
                inputMode="numeric"
                value={form.adminFee}
                onChange={(event) => setForm({ ...form, adminFee: event.target.value.replace(/\D/g, "") })}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Masa berlaku / validitas</Label>
              <Input
                value={form.validity}
                onChange={(event) => setForm({ ...form, validity: event.target.value })}
                placeholder="30 hari"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Deskripsi</Label>
              <Textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Keterangan singkat produk…"
                className="min-h-[64px]"
              />
            </div>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
            <div className="mb-2.5 flex items-center gap-1.5">
              <Calculator className="h-3.5 w-3.5 text-blue-600" />
              <p className="text-[10.5px] font-extrabold text-slate-800">Markup per Level Akun</p>
            </div>
            <div className="space-y-2">
              {(["MEMBER", "AGEN", "VIP"] as const).map((role) => (
                <div key={role} className="grid grid-cols-[64px_82px_1fr_100px] items-center gap-1.5">
                  <span className="text-[9.5px] font-bold text-slate-600">{role}</span>
                  <Select
                    value={markups[role].type}
                    onChange={(event) =>
                      setMarkups({
                        ...markups,
                        [role]: { ...markups[role], type: event.target.value as "FIXED" | "PERCENT" },
                      })
                    }
                    className="h-8 text-[9.5px]"
                  >
                    <option value="PERCENT">Persen %</option>
                    <option value="FIXED">Nominal Rp</option>
                  </Select>
                  <Input
                    inputMode="decimal"
                    value={markups[role].value}
                    onChange={(event) =>
                      setMarkups({
                        ...markups,
                        [role]: {
                          ...markups[role],
                          value: event.target.value.replace(/[^\d.]/g, ""),
                        },
                      })
                    }
                    className="h-8 text-[10px]"
                    placeholder="0"
                  />
                  <span className="tabular text-right text-[10px] font-extrabold text-blue-700">
                    {formatIDR(computedPrice(role))}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[8.5px] leading-relaxed text-slate-400">
              Harga jual = modal + biaya admin + markup. Persen dihitung dari harga modal.
            </p>
          </div>

          <div className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
            {[
              { key: "isActive" as const, label: "Produk aktif dijual", desc: "Tampil di katalog member" },
              { key: "inStock" as const, label: "Stok tersedia", desc: "Nonaktifkan saat gangguan provider" },
              { key: "requiresZone" as const, label: "Butuh Zone ID", desc: "Khusus voucher game tertentu" },
              { key: "requiresInquiry" as const, label: "Butuh cek tagihan", desc: "Layanan pascabayar" },
            ].map((toggle) => (
              <label key={toggle.key} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                <span>
                  <span className="block text-[9.5px] font-bold text-slate-700">{toggle.label}</span>
                  <span className="block text-[8px] text-slate-400">{toggle.desc}</span>
                </span>
                <Switch
                  checked={form[toggle.key]}
                  onCheckedChange={(checked) => setForm({ ...form, [toggle.key]: checked })}
                />
              </label>
            ))}
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[10.5px] text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" variant="brand" loading={mutation.isPending}>
              {product ? <Save className="h-4 w-4" /> : <PackagePlus className="h-4 w-4" />}
              {product ? "Simpan Perubahan" : "Buat Produk"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
