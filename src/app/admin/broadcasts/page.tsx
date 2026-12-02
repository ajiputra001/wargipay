import type { Metadata } from "next";
import { AdminBroadcastsView } from "@/components/admin/broadcasts-view";

export const metadata: Metadata = { title: "Broadcast" };

export default function AdminBroadcastsPage() {
  return <AdminBroadcastsView />;
}
