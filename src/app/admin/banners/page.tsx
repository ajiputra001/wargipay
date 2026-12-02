import type { Metadata } from "next";
import { AdminBannersView } from "@/components/admin/banners-view";

export const metadata: Metadata = { title: "Banner Promo" };

export default function AdminBannersPage() {
  return <AdminBannersView />;
}
