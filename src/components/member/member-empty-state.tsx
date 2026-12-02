import Link from "next/link";
import { CircleAlert, PackageOpen, RefreshCw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MemberEmptyState({
  title,
  description,
  icon: CustomIcon,
  retry,
  busy,
  link,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  retry?: () => void;
  busy?: boolean;
  link?: { href: string; label: string };
}) {
  const Icon = CustomIcon ?? (retry ? CircleAlert : PackageOpen);
  return (
    <div
      role={retry ? "status" : undefined}
      className={cn("rounded-2xl border border-dashed bg-white px-4 py-8 text-center sm:px-6", retry && "border-rose-200")}
    >
      <span className={cn("mx-auto grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700", retry && "bg-rose-50 text-rose-700")}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-bold text-slate-900">{title}</p>
      <p className="mx-auto mt-1 max-w-md break-words text-sm leading-relaxed text-slate-600">{description}</p>
      {retry ? (
        <Button type="button" variant="outline" className="mt-4" onClick={retry} disabled={busy}>
          <RefreshCw className={cn("size-4", busy && "animate-spin")} aria-hidden="true" />
          Coba lagi
        </Button>
      ) : link ? (
        <Button asChild variant="outline" className="mt-4"><Link href={link.href}>{link.label}</Link></Button>
      ) : null}
    </div>
  );
}
