"use client";

import Link from "next/link";
import { ChevronRight, Landmark, QrCode, Wallet } from "lucide-react";
import type { DepositDTO } from "@/types/api";
import { DepositStatusBadge } from "@/components/status-badge";
import { DEPOSIT_METHOD_LABELS } from "@/lib/constants";
import { formatIDR, formatDate } from "@/lib/utils";

export function DepositItem({ deposit }: { deposit: DepositDTO }) {
  const isQris = deposit.method === "QRIS";
  const Icon = isQris ? QrCode : deposit.provider === "MANUAL" ? Landmark : Wallet;
  return (
    <Link
      href={`/deposit/${deposit.refId}`}
      className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 transition hover:border-blue-200 hover:shadow-sm active:scale-[0.995]"
    >
      <span
        className={
          isQris
            ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600"
            : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"
        }
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-bold text-slate-800">
          Deposit {DEPOSIT_METHOD_LABELS[deposit.method] ?? deposit.method}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[9.5px] text-slate-500">
          <span className="font-mono">{deposit.refId}</span>
          <span className="text-slate-300">•</span>
          <span>{formatDate(deposit.createdAt, { short: true })}</span>
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <p className="tabular text-[12.5px] font-extrabold text-slate-900">
          {formatIDR(deposit.totalAmount)}
        </p>
        <DepositStatusBadge status={deposit.status} className="px-2 py-0.5 text-[9px]" />
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </Link>
  );
}
