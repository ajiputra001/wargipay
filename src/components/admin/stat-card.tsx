import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function AdminStatCard({
  label,
  value,
  hint,
  icon: Icon,
  iconClass,
  trend,
  trendLabel,
  highlight,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  iconClass?: string;
  trend?: number;
  trendLabel?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 shadow-sm",
        highlight
          ? "border-blue-700/20 bg-gradient-to-br from-[#0B1B3F] via-[#102A5A] to-blue-800 text-white"
          : "border-slate-200/80 bg-white text-slate-900"
      )}
    >
      {highlight ? (
        <>
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-blue-500/20 blur-2xl" />
          <div className="pointer-events-none absolute bottom-0 right-8 h-16 w-16 rounded-full bg-sky-400/10 blur-xl" />
        </>
      ) : null}
      <div className="relative flex items-start justify-between">
        <div>
          <p className={cn("text-[9.5px] font-semibold uppercase tracking-[0.1em]", highlight ? "text-blue-200" : "text-slate-400")}>
            {label}
          </p>
          <p className="tabular mt-2 text-[21px] font-extrabold leading-none tracking-tight">{value}</p>
          {hint ? (
            <p className={cn("mt-1.5 text-[9px]", highlight ? "text-blue-200/80" : "text-slate-400")}>{hint}</p>
          ) : null}
        </div>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            highlight ? "bg-white/10 text-white" : iconClass ?? "bg-blue-50 text-blue-600"
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      {trend !== undefined ? (
        <div className="relative mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[9px]">
          <span
            className={cn(
              "flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold",
              trend >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
            )}
          >
            {trend >= 0 ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
            {Math.abs(trend).toFixed(1)}%
          </span>
          <span className="text-slate-400">{trendLabel ?? "vs periode lalu"}</span>
        </div>
      ) : null}
    </div>
  );
}
