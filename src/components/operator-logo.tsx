import { cn } from "@/lib/utils";
import { getOperatorInfo } from "@/lib/operators";

export function OperatorLogo({
  operator,
  size = "md",
  withName = false,
  className,
}: {
  operator: string;
  size?: "sm" | "md" | "lg";
  withName?: boolean;
  className?: string;
}) {
  const info = getOperatorInfo(operator);
  const sizes = {
    sm: "h-7 w-7 rounded-lg text-[8px]",
    md: "h-10 w-10 rounded-xl text-[10px]",
    lg: "h-12 w-12 rounded-2xl text-xs",
  };

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center font-extrabold tracking-tight text-white shadow-sm",
          sizes[size]
        )}
        style={{ background: `linear-gradient(135deg, ${info.color}, ${info.color}cc)` }}
      >
        {info.short}
      </span>
      {withName ? (
        <span className="text-[13px] font-semibold text-slate-800">{info.name}</span>
      ) : null}
    </span>
  );
}

export function ServiceLogo({
  children,
  color,
  className,
}: {
  children: React.ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm",
        className
      )}
      style={color ? { backgroundColor: color } : undefined}
    >
      {children}
    </span>
  );
}
