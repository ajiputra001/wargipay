import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { TransactionDetailView } from "@/components/member/transaction-detail-view";

export const metadata: Metadata = { title: "Detail Transaksi" };

export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ refId: string }>;
}) {
  const { refId } = await params;
  const user = await requireUser(`/riwayat/${refId}`);
  return <TransactionDetailView refId={refId} agentName={user.name} />;
}
