import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { RiwayatView } from "@/components/member/riwayat-view";

export const metadata: Metadata = { title: "Riwayat Transaksi" };

export default async function RiwayatPage() {
  await requireUser("/riwayat");
  return <RiwayatView />;
}
