import type { Metadata } from "next";
import { AdminSettingsView } from "@/components/admin/settings-view";

export const metadata: Metadata = { title: "Pengaturan" };

export default function AdminSettingsPage() {
  return <AdminSettingsView />;
}
