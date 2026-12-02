import type { Metadata } from "next";
import { ServiceCatalogView } from "@/components/member/service-catalog-view";

export const metadata: Metadata = { title: "Jelajah Layanan" };

export default function ServiceCatalogPage() {
  return <ServiceCatalogView />;
}
