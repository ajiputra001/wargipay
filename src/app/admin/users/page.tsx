import type { Metadata } from "next";
import { AdminUsersView } from "@/components/admin/users-view";

export const metadata: Metadata = { title: "Manajemen Pengguna" };

export default function AdminUsersPage() {
  return <AdminUsersView />;
}
