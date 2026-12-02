"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, ReceiptText, UserRound, Wallet, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Beranda", icon: Home, match: ["/dashboard"] },
  { href: "/layanan", label: "Jelajah", icon: LayoutGrid, match: ["/layanan", "/pascabayar"] },
  { href: "/riwayat", label: "Transaksi", icon: ReceiptText, match: ["/riwayat", "/bayar"] },
  { href: "/deposit", label: "Isi Saldo", icon: Wallet, match: ["/deposit", "/mutasi"] },
  { href: "/akun", label: "Akun", icon: UserRound, match: ["/akun"] },
];

export function MemberNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 px-2 pt-1 backdrop-blur lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-t-0 lg:bg-white lg:p-4">
      <Link href="/dashboard" className="focus-ring mb-8 hidden items-center gap-3 rounded-xl px-2 py-2 lg:flex">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-700 text-white">
          <Zap className="size-5" aria-hidden="true" />
        </span>
        <span className="text-lg font-extrabold tracking-tight">Wargipay</span>
      </Link>
      <div className="bottom-nav-safe mx-auto grid max-w-xl grid-cols-5 gap-1 lg:max-w-none lg:grid-cols-1 lg:gap-2">
        {items.map(({ href, label, icon: Icon, match }) => {
          const active = match.some((path) => pathname === path || pathname.startsWith(`${path}/`));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? (pathname === href ? "page" : "location") : undefined}
              className={cn(
                "focus-ring flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 text-[11px] font-semibold leading-tight transition-colors lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm",
                active ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
