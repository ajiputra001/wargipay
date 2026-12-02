import type { Metadata } from "next";
import { AdminDepositsView } from "@/components/admin/deposits-view";

export const metadata: Metadata = { title: "Validasi Deposit" };

export default function AdminDepositsPage() {
  return <AdminDepositsView />;
}
