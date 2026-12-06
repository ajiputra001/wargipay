"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Flame,
  Gamepad2,
  PlayCircle,
  ReceiptText,
  Signal,
  Sparkles,
  Smartphone,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ProductCategoryDTO } from "@/types/api";
import { Skeleton } from "@/components/ui/skeleton";
import { getMemberService, getMemberServiceHref } from "@/lib/member-catalog";
import { cn } from "@/lib/utils";

const iconMap: Record<string, LucideIcon> = {
  Smartphone,
  Wifi,
  Clock,
  Zap,
  Wallet,
  Gamepad2,
  PlayCircle,
  ReceiptText,
  Sparkles,
  Signal,
  Flame,
};

export function ServiceGrid({
  categories = [],
  loading,
}: {
  categories?: ProductCategoryDTO[];
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="status">
        <span className="sr-only">Memuat layanan</span>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="min-h-36 rounded-2xl border bg-white p-3 sm:p-4">
            <Skeleton className="size-10 rounded-xl" />
            <Skeleton className="mt-3 h-4 w-4/5" />
            <Skeleton className="mt-2 h-3 w-3/5" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {categories.map((category) => {
        const service = getMemberService(category);
        const Icon = Object.hasOwn(iconMap, service.icon) ? iconMap[service.icon] : ReceiptText;
        return (
          <Link
            key={category.id}
            href={getMemberServiceHref(category)}
            className="focus-ring group flex min-w-0 flex-col rounded-2xl border bg-white p-3 shadow-sm transition hover:border-blue-300 hover:shadow-md sm:p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl sm:size-11", service.tone)}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-slate-400 group-hover:text-blue-700" aria-hidden="true" />
            </div>
            <p className="mt-3 break-words text-sm font-bold leading-snug text-slate-900 sm:text-base">{category.name}</p>
            <p className="mt-1 line-clamp-2 break-words text-xs text-slate-600 sm:text-sm">{service.description}</p>
            <p className="mt-auto pt-3 text-xs font-semibold text-blue-800">{category.productCount} produk tersedia</p>
          </Link>
        );
      })}
    </div>
  );
}
