"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  Store,
  Users,
  Wallet,
  X,
  type LucideIcon,
  Megaphone,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { AnalyticsDTO, SessionUserDTO } from "@/types/api";
import { api } from "@/lib/client-api";
import { useUIStore } from "@/store/ui-store";
import { cn, initials } from "@/lib/utils";
import { ADMIN_NAV } from "@/lib/constants";
import { BrandMark } from "@/components/brand-logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

const iconMap: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  users: Users,
  package: Package,
  "arrow-down-to-line": ArrowDownToLine,
  "receipt-text": ReceiptText,
  "shield-check": ShieldCheck,
  settings: Settings,
  image: ImageIcon,
  megaphone: Megaphone,
};

function usePendingCounts() {
  return useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => api.get<AnalyticsDTO>("/api/admin/analytics"),
    staleTime: 60_000,
    refetchInterval: 90_000,
  });
}

export function AdminShell({
  user,
  providerConfigured,
  tripayConfigured,
  children,
}: {
  user: SessionUserDTO;
  providerConfigured: boolean;
  tripayConfigured: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const collapsed = useUIStore((state) => state.adminSidebarCollapsed);
  const toggleSidebar = useUIStore((state) => state.toggleAdminSidebar);
  const mobileOpen = useUIStore((state) => state.mobileSidebarOpen);
  const setMobileOpen = useUIStore((state) => state.setMobileSidebarOpen);
  const analytics = usePendingCounts();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  const logout = useMutation({
    mutationFn: () => api.post("/api/auth/logout"),
    onSuccess: () => {
      queryClient.clear();
      router.push("/login");
      router.refresh();
    },
    onError: () => toast.error("Gagal keluar. Coba lagi."),
  });

  const current = [...ADMIN_NAV]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));

  const pageLabel =
    current?.href === "/admin" ? "Dashboard" : current?.label ?? (pathname.includes("/users/") ? "Detail Pengguna" : "Admin");

  const pendingDeposits = analytics.data?.pendingDeposits ?? 0;
  const pendingTransactions = analytics.data?.pendingTransactions ?? 0;

  function badgeFor(href: string) {
    if (href === "/admin/deposits") return pendingDeposits;
    if (href === "/admin/transactions") return pendingTransactions;
    return 0;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col bg-[#0B1B3F] transition-[width] duration-300 lg:flex",
          collapsed ? "w-[78px]" : "w-[250px]"
        )}
        style={{
          backgroundImage:
            "radial-gradient(circle at 10% 0%, rgba(37,99,235,0.35), transparent 45%), linear-gradient(180deg, #0B1B3F 0%, #08152F 100%)",
        }}
      >
        <SidebarContent
          collapsed={collapsed}
          pathname={pathname}
          pendingDeposits={pendingDeposits}
          pendingTransactions={pendingTransactions}
          user={user}
          providerConfigured={providerConfigured}
          tripayConfigured={tripayConfigured}
          onLogout={() => logout.mutate()}
          onNavigate={() => setMobileOpen(false)}
        />
        <button
          type="button"
          onClick={toggleSidebar}
          className="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-md transition hover:text-blue-600"
          aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
        >
          {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
        </button>
      </aside>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none"
        )}
      >
        <div
          className={cn(
            "absolute inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity",
            mobileOpen ? "opacity-100" : "opacity-0"
          )}
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-[272px] flex-col bg-[#0B1B3F] shadow-2xl transition-transform duration-300",
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          )}
          style={{
            backgroundImage:
              "radial-gradient(circle at 10% 0%, rgba(37,99,235,0.35), transparent 45%), linear-gradient(180deg, #0B1B3F 0%, #08152F 100%)",
          }}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-slate-300"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
          <SidebarContent
            collapsed={false}
            pathname={pathname}
            pendingDeposits={pendingDeposits}
            pendingTransactions={pendingTransactions}
            user={user}
            providerConfigured={providerConfigured}
            tripayConfigured={tripayConfigured}
            onLogout={() => logout.mutate()}
            onNavigate={() => setMobileOpen(false)}
          />
        </aside>
      </div>

      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-300",
          collapsed ? "lg:pl-[78px]" : "lg:pl-[250px]"
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                <span>Admin</span>
                <ChevronRight className="h-2.5 w-2.5" />
                <span className="text-slate-500">Wargipay</span>
              </div>
              <h1 className="text-[15px] font-extrabold leading-tight text-slate-900">{pageLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold sm:flex",
                providerConfigured
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  providerConfigured ? "bg-emerald-500" : "bg-rose-500"
                )}
              />
              H2H {providerConfigured ? "AKTIF" : "BELUM AKTIF"}
            </span>

            <Link
              href="/admin/deposits?status=PENDING"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:text-blue-600"
              aria-label="Notifikasi admin"
            >
              <Bell className="h-4 w-4" />
              {pendingDeposits + pendingTransactions > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-bold text-white ring-2 ring-white">
                  {pendingDeposits + pendingTransactions > 9 ? "9+" : pendingDeposits + pendingTransactions}
                </span>
              ) : null}
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-2 transition hover:border-blue-200">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-slate-800 to-slate-900 text-[9px] font-extrabold text-white">
                    {initials(user.name)}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-[110px] truncate text-[10px] font-bold text-slate-700">
                      {user.name}
                    </span>
                    <span className="block text-[8px] font-medium text-slate-400">
                      {user.role === "SUPERADMIN" ? "Super Admin" : "Admin"}
                    </span>
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="normal-case tracking-normal text-slate-500">
                  <p className="text-[11px] font-bold text-slate-800">{user.name}</p>
                  <p className="text-[9px] font-normal text-slate-400">{user.email ?? user.phone}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard">
                    <Store className="h-3.5 w-3.5" /> Lihat Dashboard Member
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/admin/settings">
                    <Settings className="h-3.5 w-3.5" /> Pengaturan
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => logout.mutate()}
                  className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" /> Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="min-h-[calc(100vh-64px)] flex-1 p-4 sm:p-5 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent({
  collapsed,
  pathname,
  pendingDeposits,
  pendingTransactions,
  user,
  providerConfigured,
  tripayConfigured,
  onLogout,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  pendingDeposits: number;
  pendingTransactions: number;
  user: SessionUserDTO;
  providerConfigured: boolean;
  tripayConfigured: boolean;
  onLogout: () => void;
  onNavigate: () => void;
}) {
  const operational = ADMIN_NAV.slice(0, 5);
  const system = ADMIN_NAV.slice(5);

  function navItem(item: (typeof ADMIN_NAV)[number]) {
    const Icon = iconMap[item.icon] ?? LayoutDashboard;
    const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
    const count =
      item.href === "/admin/deposits"
        ? pendingDeposits
        : item.href === "/admin/transactions"
          ? pendingTransactions
          : 0;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        className={cn(
          "admin-sidebar-link",
          active && "admin-sidebar-link-active",
          collapsed && "justify-center px-2"
        )}
      >
        <Icon className="h-[17px] w-[17px] shrink-0" />
        {!collapsed ? (
          <>
            <span className="flex-1 whitespace-nowrap">{item.label}</span>
            {count > 0 ? (
              <span
                className={cn(
                  "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[9px] font-bold",
                  active ? "bg-blue-50 text-blue-700" : "bg-amber-400/90 text-amber-950"
                )}
              >
                {count}
              </span>
            ) : null}
          </>
        ) : count > 0 ? (
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
        ) : null}
      </Link>
    );
  }

  return (
    <>
      <div className={cn("flex h-16 shrink-0 items-center border-b border-white/10 px-4", collapsed && "justify-center px-0")}>
        <Link href="/admin" className="flex items-center gap-2.5">
          {collapsed ? (
            <BrandMark className="h-8" />
          ) : (
            <div>
              <Image
                src="/logo-wargipay-dark.png"
                alt="Wargipay"
                width={1917}
                height={430}
                priority
                className="h-7 w-auto object-contain"
              />
              <p className="mt-0.5 text-[7px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Admin Panel
              </p>
            </div>
          )}
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        {!collapsed ? (
          <p className="mb-1.5 px-2 text-[8px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Operasional
          </p>
        ) : null}
        <nav className="space-y-1">{operational.map(navItem)}</nav>

        <div className="my-4 border-t border-white/10" />
        {!collapsed ? (
          <p className="mb-1.5 px-2 text-[8px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Sistem
          </p>
        ) : null}
        <nav className="space-y-1">{system.map(navItem)}</nav>

        {!collapsed ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between">
              <p className="text-[9px] font-bold text-slate-300">Status Provider</p>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[7.5px] font-extrabold",
                  providerConfigured && tripayConfigured
                    ? "bg-emerald-400/15 text-emerald-300"
                    : providerConfigured || tripayConfigured
                      ? "bg-amber-400/15 text-amber-300"
                      : "bg-rose-400/15 text-rose-300"
                )}
              >
                {providerConfigured && tripayConfigured
                  ? "AKTIF"
                  : providerConfigured || tripayConfigured
                    ? "PARSIAL"
                    : "BELUM"}
              </span>
            </div>
            <p className="mt-1.5 text-[8.5px] leading-relaxed text-slate-500">
              H2H {providerConfigured ? "terhubung" : "belum dikonfigurasi"} · Tripay{" "}
              {tripayConfigured ? "terhubung" : "belum dikonfigurasi"}.
            </p>
          </div>
        ) : null}
      </div>

      <div className={cn("shrink-0 border-t border-white/10 p-3", collapsed && "px-2")}>
        <div className={cn("flex items-center gap-2.5 rounded-xl bg-white/[0.05] p-2", collapsed && "justify-center bg-transparent p-0")}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-sky-400 text-[9px] font-extrabold text-white">
            {initials(user.name)}
          </span>
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold text-white">{user.name}</p>
              <p className="truncate text-[8px] text-slate-400">
                {user.role === "SUPERADMIN" ? "Super Admin" : "Administrator"}
              </p>
            </div>
          ) : null}
          {!collapsed ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
              aria-label="Keluar"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        {!collapsed ? (
          <Link
            href="/dashboard"
            className="mt-2 flex items-center justify-center gap-1 rounded-lg border border-white/10 py-1.5 text-[8.5px] font-semibold text-slate-400 transition hover:text-white"
          >
            <ExternalLink className="h-2.5 w-2.5" /> Tampilan Member
          </Link>
        ) : null}
      </div>
    </>
  );
}
