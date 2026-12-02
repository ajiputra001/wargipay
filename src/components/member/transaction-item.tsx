"use client";

import Link from "next/link";
import {
  ChevronRight,
  CircleDollarSign,
  Gamepad2,
  ReceiptText,
  Smartphone,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react";
import type { TransactionDTO } from "@/types/api";
import { formatIDR, formatDate } from "@/lib/utils";
import { TransactionStatusBadge } from "@/components/status-badge";
import { cn } from "@/lib/utils";

export function productIcon(type: string) {
  switch (type) {
    case "PULSA":
      return Smartphone;
    case "DATA":
    case "INTERNET":
      return Wifi;
    case "PLN_TOKEN":
    case "PLN_PASCABAYAR":
      return Zap;
    case "E_WALLET":
      return Wallet;
    case "GAME":
    case "VOUCHER":
      return Gamepad2;
    case "PDAM":
    case "BPJS":
      return ReceiptText;
    default:
      return CircleDollarSign;
  }
}

const iconStyles: Record<string, string> = {
  PULSA: "bg-[#e7f1fb] text-[#1976d2]",
  DATA: "bg-[#e4f4fb] text-[#0284c7]",
  MASA_AKTIF: "bg-[#eceafb] text-[#4f46e5]",
  PLN_TOKEN: "bg-[#fdf3e2] text-[#b45309]",
  PL_N_PASCABAYAR: "bg-[#fdf3e2] text-[#b45309]",
  PLN_PASCABAYAR: "bg-[#fdf3e2] text-[#b45309]",
  E_WALLET: "bg-[#f1ebfd] text-[#7c3aed]",
  GAME: "bg-[#fce8f2] text-[#be185d]",
  VOUCHER: "bg-[#fce8f2] text-[#be185d]",
  PDAM: "bg-[#e2f7fa] text-[#0e7490]",
  BPJS: "bg-[#e3f7ef] text-[#047857]",
  INTERNET: "bg-[#e4f4fb] text-[#0284c7]",
};

export function TransactionItem({
  transaction,
  href,
  showRef = false,
  className,
}: {
  transaction: TransactionDTO;
  href?: string;
  showRef?: boolean;
  className?: string;
}) {
  const Icon = productIcon(transaction.productType);
  const content = (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[10px] bg-white p-3 shadow-apk transition",
        href && "hover:shadow-apk-lg active:scale-[0.995]",
        className
      )}
    >
      <span
        className={cn(
          "flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[8px]",
          iconStyles[transaction.productType] ?? "bg-slate-100 text-slate-600"
        )}
      >
        <Icon className="h-[19px] w-[19px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-bold text-app-ink">{transaction.productName}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-500">
          <span className="font-medium">{transaction.customerNo}</span>
          <span className="text-slate-300">•</span>
          <span>{formatDate(transaction.createdAt, { short: true })}</span>
          {showRef ? (
            <>
              <span className="text-slate-300">•</span>
              <span className="font-mono text-[9px]">{transaction.refId}</span>
            </>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <p className="tabular text-[12.5px] font-extrabold text-app-dark">
          {formatIDR(transaction.sellPrice)}
        </p>
        <TransactionStatusBadge status={transaction.status} className="px-1.5 py-0.5 text-[9px]" />
      </div>
      {href ? <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" /> : null}
    </div>
  );

  if (href) return <Link href={href}>{content}</Link>;
  return content;
}
