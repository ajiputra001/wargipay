"use client";

import { ShoppingBag } from "lucide-react";

import type { ProductDTO } from "@/types/api";
import { formatIDR, plainText } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { OperatorLogo } from "@/components/operator-logo";

/**
 * Detail paket sebelum membeli — deskripsi lengkap, masa aktif, stok, harga.
 * Dipakai semua kategori produk (pulsa, data, game, streaming, PLN, dll).
 */
export function ProductDetailDialog({
  product,
  familyLabel,
  buyHint,
  open,
  onOpenChange,
  onBuy,
}: {
  product: ProductDTO | null;
  familyLabel?: string | null;
  buyHint?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBuy: (product: ProductDTO) => void;
}) {
  if (!product) return null;

  const description = plainText(product.description);
  const fallback = familyLabel
    ? `Paket ${familyLabel}. Nominal dan masa aktif mengikuti ketentuan operator. Pastikan nomor/ID tujuan benar sebelum membeli.`
    : "Tidak ada deskripsi tambahan dari provider. Pastikan nomor/ID tujuan benar sebelum membeli.";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <OperatorLogo operator={product.operator} size="md" />
            <div className="min-w-0 flex-1">
              <DialogTitle className="break-words text-base leading-snug">{product.name}</DialogTitle>
              <DialogDescription className="mt-0.5 break-words text-sm">
                {product.categoryName}
                {product.validity ? ` · ${product.validity}` : ""}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-1.5">
          {familyLabel ? (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">
              {familyLabel}
            </span>
          ) : null}
          <span
            className={
              product.inStock
                ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700"
                : "rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold text-rose-600"
            }
          >
            {product.inStock ? "Tersedia" : "Stok habis"}
          </span>
          {product.provider === "VIPAYMENT" ? (
            <span className="rounded-full bg-pink-50 px-2 py-0.5 text-[9px] font-bold text-pink-600">
              VIP
            </span>
          ) : product.provider === "DIGIFLAZZ" ? (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">
              H2H
            </span>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-600">Harga</p>
              <p className="tabular text-[24px] font-extrabold leading-none text-blue-700">
                {formatIDR(product.price)}
              </p>
            </div>
            {product.adminFee > 0 ? (
              <p className="text-[9.5px] text-slate-500">
                termasuk biaya layanan {formatIDR(product.adminFee)}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <p className="text-sm font-bold text-slate-900">Deskripsi</p>
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-slate-600">
            {description || fallback}
          </p>
        </div>

        {buyHint ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">{buyHint}</p> : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Kembali
          </Button>
          <Button
            type="button"
            disabled={!product.inStock || Boolean(buyHint)}
            onClick={() => onBuy(product)}
          >
            <ShoppingBag className="h-4 w-4" /> Beli Sekarang
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
