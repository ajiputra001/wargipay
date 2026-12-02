import type { Metadata } from "next";
import { requireAdminUser } from "@/lib/auth/session";
import { serializeSessionUser } from "@/lib/serializers";
import { isDigiflazzConfigured } from "@/lib/providers/digiflazz";
import { isVipaymentConfigured } from "@/lib/providers/vipayment";
import { isTripayConfigured } from "@/lib/providers/tripay";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "Admin Panel", template: "%s · Wargipay Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminUser("/admin");
  return (
    <AdminShell
      user={serializeSessionUser(user)}
      providerConfigured={isDigiflazzConfigured() || isVipaymentConfigured()}
      tripayConfigured={isTripayConfigured()}
    >
      {children}
    </AdminShell>
  );
}
