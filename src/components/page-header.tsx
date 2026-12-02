"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  right,
  backHref,
  className,
  transparent,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  backHref?: string;
  className?: string;
  transparent?: boolean;
}) {
  const router = useRouter();
  const backClass = "focus-ring grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-100";
  return (
    <header
      className={cn(
        "sticky top-0 z-30",
        transparent
          ? "bg-transparent"
          : "border-b border-slate-200 bg-white/95 backdrop-blur",
        className
      )}
    >
      <div className="member-container flex min-h-[4.25rem] items-center justify-between gap-2 py-2.5 sm:gap-4">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {backHref === "back" ? (
            <button type="button" onClick={() => router.back()} className={backClass} aria-label="Kembali">
              <ArrowLeft className="size-4" aria-hidden="true" />
            </button>
          ) : backHref ? (
            <Link href={backHref} className={backClass} aria-label="Kembali">
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
          <div className="min-w-0">
            <h1 className="break-words text-base font-bold leading-tight text-slate-900 sm:text-lg">{title}</h1>
            {subtitle ? <p className="mt-0.5 break-words text-xs text-slate-600">{subtitle}</p> : null}
          </div>
        </div>
        {right ? <div className="flex min-w-0 max-w-[44%] shrink-0 items-center gap-2">{right}</div> : null}
      </div>
    </header>
  );
}
