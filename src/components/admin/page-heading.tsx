import { cn } from "@/lib/utils";

export function AdminPageHeading({
  title,
  description,
  actions,
  eyebrow = "Admin Panel",
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end", className)}>
      <div>
        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-blue-600">{eyebrow}</p>
        <h1 className="mt-0.5 text-[22px] font-extrabold tracking-tight text-slate-900">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-[11px] text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
