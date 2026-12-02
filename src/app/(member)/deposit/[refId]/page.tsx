import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { DepositDetailView } from "@/components/member/deposit-detail-view";

export const metadata: Metadata = { title: "Detail Deposit" };

export default async function DepositDetailPage({
  params,
}: {
  params: Promise<{ refId: string }>;
}) {
  const { refId } = await params;
  await requireUser(`/deposit/${refId}`);
  return <DepositDetailView refId={refId} />;
}
