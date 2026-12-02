import type { Metadata } from "next";
import { AdminProductsView } from "@/components/admin/products-view";

export const metadata: Metadata = { title: "Produk & Markup" };

export default function AdminProductsPage() {
  return <AdminProductsView />;
}
