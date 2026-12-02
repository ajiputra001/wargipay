import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { DirectPaymentView } from "@/components/member/direct-payment-view";

export const metadata: Metadata = { title: "Pembayaran" };

export default async function DirectPaymentPage({
  params,
}: {
  params: Promise<{ refId: string }>;
}) {
  const { refId } = await params;
  await requireUser(`/bayar/${refId}`);
  return <DirectPaymentView refId={refId} />;
}
