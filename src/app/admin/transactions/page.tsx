import type { Metadata } from "next";
import { AdminTransactionsView } from "@/components/admin/transactions-view";

export const metadata: Metadata = { title: "Transaksi H2H" };

export default function AdminTransactionsPage() {
  return <AdminTransactionsView />;
}
