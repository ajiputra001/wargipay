import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { DepositView } from "@/components/member/deposit-view";

export const metadata: Metadata = { title: "Isi Saldo" };

export default async function DepositPage() {
  const user = await requireUser("/deposit");
  return <DepositView initialBalance={Number(user.wallet?.balance ?? 0)} />;
}
