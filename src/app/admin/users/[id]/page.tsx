import type { Metadata } from "next";
import { requireAdminUser } from "@/lib/auth/session";
import { AdminUserDetailView } from "@/components/admin/user-detail-view";

export const metadata: Metadata = { title: "Detail Pengguna" };

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = await requireAdminUser(`/admin/users/${id}`);
  return <AdminUserDetailView userId={id} adminRole={admin.role} />;
}
