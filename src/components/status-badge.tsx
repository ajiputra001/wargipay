import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, TRANSACTION_STATUS_STYLE, ACCOUNT_STATUS_STYLE, DEPOSIT_STATUS_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function TransactionStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset",
        TRANSACTION_STATUS_STYLE[status] ?? "bg-slate-100 text-slate-600 ring-slate-200",
        className
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function AccountStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset",
        ACCOUNT_STATUS_STYLE[status] ?? "bg-slate-100 text-slate-600 ring-slate-200",
        className
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function DepositStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset",
        DEPOSIT_STATUS_STYLE[status] ?? "bg-slate-100 text-slate-600 ring-slate-200",
        className
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const variant =
    role === "VIP"
      ? "purple"
      : role === "AGEN"
        ? "default"
        : role === "ADMIN" || role === "SUPERADMIN"
          ? "navy"
          : "secondary";
  const label =
    role === "MEMBER" ? "Member" : role === "AGEN" ? "Agen" : role === "VIP" ? "VIP" : role === "SUPERADMIN" ? "Super Admin" : "Admin";
  return (
    <Badge variant={variant as "default" | "purple" | "navy" | "secondary"}>
      {label}
    </Badge>
  );
}
