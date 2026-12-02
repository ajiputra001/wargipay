import { TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getAppSettings } from "@/lib/settings";
import { MemberNavigation } from "@/components/member/member-navigation";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/dashboard");
  const settings = await getAppSettings();
  return (
    <div className="mx-auto grid min-h-dvh max-w-[1440px] bg-app-bg lg:grid-cols-[14rem_minmax(0,1fr)]">
      <MemberNavigation />
      <div className="min-w-0 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-8">
        {settings.maintenanceMode ? (
          <div role="status" className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-xs font-medium text-amber-900">
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Wargipay sedang dalam pemeliharaan. Beberapa transaksi mungkin tertunda.</span>
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
