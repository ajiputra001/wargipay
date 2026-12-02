import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { serializeSessionUser } from "@/lib/serializers";
import { DashboardView } from "@/components/member/dashboard-view";

export const metadata: Metadata = { title: "Beranda" };

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  return <DashboardView initialUser={serializeSessionUser(user)} />;
}
