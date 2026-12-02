import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Logo mark Wargipay (transparan). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <Image
      src="/logo-mark.png"
      alt=""
      width={1024}
      height={1024}
      priority
      className={cn("h-8 w-auto shrink-0 object-contain", className)}
    />
  );
}

/**
 * Logo lengkap Wargipay.
 * - variant="dark"  → logo penuh berwarna untuk background terang.
 * - variant="light" → mark + wordmark putih/oranye untuk background gelap.
 */
export function BrandLogo({
  href = "/dashboard",
  variant = "dark",
  className,
}: {
  href?: string;
  variant?: "dark" | "light";
  className?: string;
  showPay?: boolean;
}) {
  if (variant === "light") {
    return (
      <Link href={href} className={cn("inline-flex items-center", className)}>
        <Image
          src="/logo-wargipay-dark.png"
          alt="Wargipay"
          width={1917}
          height={430}
          priority
          className="h-8 w-auto object-contain sm:h-9"
        />
      </Link>
    );
  }

  return (
    <Link href={href} className={cn("inline-flex items-center", className)}>
      <Image
        src="/logo-wargipay.png"
        alt="Wargipay"
        width={1917}
        height={430}
        priority
        className="h-8 w-auto object-contain sm:h-9"
      />
    </Link>
  );
}
